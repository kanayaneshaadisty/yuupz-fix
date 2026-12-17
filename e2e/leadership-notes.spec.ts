import { expect, test, type BrowserContext, type Page } from "@playwright/test";

import { BASE_URL, signInAsRole } from "./helpers";

const originHeaders = { Origin: BASE_URL };

test("Kurikulum and Kepala Sekolah manage private notes with role and owner boundaries", async ({
  browser,
}) => {
  const contexts: BrowserContext[] = [];
  const contextsByRole = new Map<string, BrowserContext>();
  const pages = new Map<string, Page>();
  try {
    for (const role of [
      "admin",
      "teacher",
      "student",
      "headmaster",
      "curriculum_coordinator",
    ]) {
      const context = await browser.newContext({ baseURL: BASE_URL });
      contexts.push(context);
      contextsByRole.set(role, context);
      pages.set(role, await context.newPage());
      await signInAsRole(pages.get(role)!, role as Parameters<typeof signInAsRole>[1]);
    }

    const curriculumPage = pages.get("curriculum_coordinator")!;
    await curriculumPage.goto("/curriculum/follow-ups");
    await expect(curriculumPage.getByRole("heading", { name: "Tindak Lanjut" })).toBeVisible();
    await curriculumPage.getByRole("button", { name: "Tambah catatan" }).click();
    await curriculumPage.getByLabel("Judul").fill("Tindak lanjut sintetis");
    await curriculumPage.getByLabel("Keterangan").fill("Catatan khusus untuk fixture E2E.");
    await curriculumPage.getByRole("button", { name: "Simpan catatan" }).click();
    const curriculumNote = curriculumPage
      .getByRole("article")
      .filter({ hasText: "Tindak lanjut sintetis" });
    await expect(curriculumNote).toContainText("Catatan khusus untuk fixture E2E.");

    const curriculumContext = contextsByRole.get("curriculum_coordinator")!;
    const curriculumList = await curriculumContext.request.get("/api/leadership/notes");
    expect(curriculumList.status()).toBe(200);
    const noteId = ((await curriculumList.json()).data as { id: string }[])[0]?.id;
    expect(noteId).toBeTruthy();

    for (const role of ["admin", "teacher", "student"]) {
      const response = await contextsByRole.get(role)!.request.get("/api/leadership/notes");
      expect(response.status()).toBe(403);
    }

    const headmasterContext = contextsByRole.get("headmaster")!;
    const headmasterList = await headmasterContext.request.get("/api/leadership/notes");
    expect(headmasterList.status()).toBe(200);
    expect((await headmasterList.json()).data).toEqual([]);
    expect(
      (
        await headmasterContext.request.patch(`/api/leadership/notes/${noteId}`, {
          headers: originHeaders,
          data: {
            title: "Tidak boleh diubah",
            description: "",
            status: "done",
          },
        })
      ).status(),
    ).toBe(404);
    expect(
      (
        await headmasterContext.request.delete(`/api/leadership/notes/${noteId}`, {
          headers: originHeaders,
        })
      ).status(),
    ).toBe(404);

    await curriculumNote
      .getByRole("button", { name: "Ubah catatan Tindak lanjut sintetis" })
      .click();
    await curriculumPage.getByLabel("Keterangan").fill("Catatan diperbarui secara sintetis.");
    await curriculumPage.getByRole("button", { name: "Simpan perubahan" }).click();
    await expect(curriculumNote).toContainText("Catatan diperbarui secara sintetis.");
    await curriculumNote
      .getByRole("button", { name: "Hapus catatan Tindak lanjut sintetis" })
      .click();
    await curriculumPage.getByRole("button", { name: "Hapus catatan", exact: true }).click();
    await expect(curriculumPage.getByRole("article")).toHaveCount(0);

    const headmasterPage = pages.get("headmaster")!;
    await headmasterPage.goto("/headmaster/evaluations");
    await expect(
      headmasterPage.getByRole("heading", { name: "Catatan Evaluasi" }),
    ).toBeVisible();
    await headmasterPage.getByRole("button", { name: "Tambah catatan" }).click();
    await headmasterPage.getByLabel("Judul").fill("Evaluasi sintetis");
    await headmasterPage.getByLabel("Keterangan").fill("Hanya terlihat oleh pembuatnya.");
    await headmasterPage.getByRole("button", { name: "Simpan catatan" }).click();
    await expect(headmasterPage.getByRole("article")).toContainText("Evaluasi sintetis");
    const curriculumAfter = await curriculumContext.request.get("/api/leadership/notes");
    expect((await curriculumAfter.json()).data).toEqual([]);
  } finally {
    await Promise.all(contexts.map((context) => context.close()));
  }
});
