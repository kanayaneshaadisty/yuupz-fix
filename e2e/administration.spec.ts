import { randomUUID } from "node:crypto";

import { expect, test } from "@playwright/test";

import { BASE_URL, signInAsRole, uniqueE2eLabel } from "./helpers";

test("school administrators provision a student account through the directory", async ({
  browser,
}) => {
  const context = await browser.newContext({ baseURL: BASE_URL });
  const page = await context.newPage();
  const identifier = `e2e_${randomUUID().replaceAll("-", "").slice(0, 14)}`;
  const fullName = uniqueE2eLabel("E2E learner");
  const temporaryPassword = `E2e-${randomUUID()}`;

  try {
    await signInAsRole(page, "admin");
    await page.goto("/users");
    await expect(page.getByRole("heading", { name: "Pengguna" })).toBeVisible();
    const trigger = page.getByRole("button", { name: "Tambah pengguna" });
    await trigger.click();

    const dialog = page.getByRole("dialog");
    await expect(dialog.getByRole("heading", { name: "Tambah pengguna" })).toBeVisible();
    const desktopBox = await dialog.boundingBox();
    expect(desktopBox).not.toBeNull();
    expect(desktopBox!.x).toBeGreaterThanOrEqual(0);
    expect(desktopBox!.x + desktopBox!.width).toBeLessThanOrEqual(1440);
    await page.keyboard.press("Tab");
    expect(await dialog.evaluate((element) => element.contains(document.activeElement))).toBe(
      true,
    );
    await page.keyboard.press("Escape");
    await expect(dialog).not.toBeVisible();
    await expect(trigger).toBeFocused();

    await page.setViewportSize({ width: 390, height: 600 });
    await trigger.click();
    await expect(dialog).toBeVisible();
    const mobileMetrics = await page.evaluate(() => {
      const element = document.querySelector<HTMLElement>("[role=dialog]");
      const submit = element?.querySelector<HTMLButtonElement>('button[type="submit"]');
      const dialogRect = element?.getBoundingClientRect();
      const submitRect = submit?.getBoundingClientRect();
      return {
        clientWidth: document.documentElement.clientWidth,
        scrollWidth: document.documentElement.scrollWidth,
        dialogLeft: dialogRect?.left ?? -1,
        dialogRight: dialogRect?.right ?? Number.POSITIVE_INFINITY,
        submitBottom: submitRect?.bottom ?? Number.POSITIVE_INFINITY,
        viewportHeight: window.innerHeight,
      };
    });
    expect(mobileMetrics.scrollWidth).toBeLessThanOrEqual(mobileMetrics.clientWidth);
    expect(mobileMetrics.dialogLeft).toBeGreaterThanOrEqual(0);
    expect(mobileMetrics.dialogRight).toBeLessThanOrEqual(mobileMetrics.clientWidth);
    expect(mobileMetrics.submitBottom).toBeLessThanOrEqual(mobileMetrics.viewportHeight);
    await page.keyboard.press("Escape");
    await expect(dialog).not.toBeVisible();
    await expect(trigger).toBeFocused();

    await trigger.click();
    await expect(dialog.getByRole("heading", { name: "Tambah pengguna" })).toBeVisible();
    await dialog.getByLabel("NIS, NIP, atau username").fill(identifier);
    await dialog.getByLabel("Nama lengkap").fill(fullName);
    await dialog.getByRole("combobox", { name: "Peran" }).click();
    await page.getByRole("option", { name: "Siswa" }).click();
    await dialog.getByLabel("Kata sandi sementara").fill(temporaryPassword);
    await dialog.getByRole("button", { name: "Buat akun" }).click();
    await expect(dialog).not.toBeVisible();

    await page.getByRole("searchbox", { name: "Cari nama atau identitas" }).fill(identifier);
    const row = page.getByRole("row").filter({ hasText: identifier });
    await expect(row).toContainText(fullName);
    await expect(row).toContainText("Siswa");

    const directoryResponse = await context.request.get(
      `/api/users?search=${encodeURIComponent(identifier)}&per_page=10`,
    );
    expect(directoryResponse.status()).toBe(200);
    const directory = await directoryResponse.json();
    expect(directory.data).toContainEqual(
      expect.objectContaining({ identifier, full_name: fullName, role: "student" }),
    );
    expect(JSON.stringify(directory.data)).not.toContain(temporaryPassword);
  } finally {
    await context.close();
  }
});

test("academic workspace switches between courses, structure, and members", async ({
  browser,
}) => {
  const context = await browser.newContext({ baseURL: BASE_URL });
  const page = await context.newPage();
  try {
    await signInAsRole(page, "admin");
    await page.goto("/academics");
    await expect(page.getByRole("heading", { name: "Akademik" })).toBeVisible();

    for (const section of ["Course", "Kelola struktur", "Anggota"]) {
      const tab = page.getByRole("button", { name: section, exact: true });
      await tab.click();
      await expect(tab).toHaveAttribute("aria-current", "page");
    }

    for (const path of [
      "/api/academic-years",
      "/api/class-groups",
      "/api/subjects",
      "/api/courses",
    ]) {
      const response = await context.request.get(path);
      expect(response.status(), `admin access to ${path}`).toBe(200);
    }
  } finally {
    await context.close();
  }
});

test("administrator provisions the two new school roles without role reassignment", async ({
  browser,
}) => {
  const context = await browser.newContext({ baseURL: BASE_URL });
  const page = await context.newPage();
  const roles = [
    { role: "headmaster", label: "Kepala Sekolah" },
    { role: "curriculum_coordinator", label: "Kurikulum" },
  ] as const;

  try {
    await signInAsRole(page, "admin");
    await page.goto("/users");

    for (const item of roles) {
      const identifier =
        "e2e_" + item.role + "_" + randomUUID().replaceAll("-", "").slice(0, 8);
      const fullName = uniqueE2eLabel(item.label);
      const temporaryPassword = "Demo-" + randomUUID();

      await page.getByRole("button", { name: "Tambah pengguna" }).click();
      const dialog = page.getByRole("dialog");
      await dialog.getByLabel("NIS, NIP, atau username").fill(identifier);
      await dialog.getByLabel("Nama lengkap").fill(fullName);
      await dialog.getByRole("combobox", { name: "Peran" }).click();
      await page.getByRole("option", { name: item.label, exact: true }).click();
      await dialog.getByLabel("Kata sandi sementara").fill(temporaryPassword);
      await dialog.getByRole("button", { name: "Buat akun" }).click();
      await expect(dialog).not.toBeVisible();

      await page.getByRole("searchbox", { name: "Cari nama atau identitas" }).fill(identifier);
      const directoryResponse = await context.request.get(
        "/api/users?search=" + encodeURIComponent(identifier) + "&per_page=10",
      );
      expect(directoryResponse.status()).toBe(200);
      const directory = await directoryResponse.json();
      const account = directory.data.find(
        (user: { identifier: string }) => user.identifier === identifier,
      );
      expect(account).toMatchObject({
        identifier,
        full_name: fullName,
        role: item.role,
        status: "active",
        must_change_password: true,
      });
      expect(JSON.stringify(directory.data)).not.toContain(temporaryPassword);

      const roleChangeStatus = await page.evaluate(async (userId) => {
        const response = await fetch("/api/users/" + userId, {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ role: "admin" }),
        });
        return response.status;
      }, account.id);
      expect(roleChangeStatus).toBe(400);

      const verifyResponse = await context.request.get(
        "/api/users?search=" + encodeURIComponent(identifier) + "&per_page=10",
      );
      const verifiedDirectory = await verifyResponse.json();
      expect(verifiedDirectory.data).toContainEqual(
        expect.objectContaining({ identifier, role: item.role }),
      );
    }
  } finally {
    await context.close();
  }
});
