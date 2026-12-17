import { Buffer } from "node:buffer";
import { randomUUID } from "node:crypto";

import { expect, test, type BrowserContext, type Page } from "@playwright/test";

import { BASE_URL, sharedCourseId, signInAsRole, uniqueE2eLabel } from "./helpers";

const PDF_BYTES = Buffer.from("%PDF-1.7\nYuupz synthetic assignment attachment\n", "utf8");

type CreatedAccount = { id: string; identifier: string; temporaryPassword: string };

async function createManagedAccount(
  context: BrowserContext,
  role: "teacher" | "student",
): Promise<CreatedAccount> {
  const identifier = `e2e_${role}_${randomUUID().replaceAll("-", "").slice(0, 12)}`;
  const temporaryPassword = `Tmp-${randomUUID()}`;
  const response = await context.request.post("/api/users", {
    headers: { Origin: BASE_URL },
    data: {
      identifier,
      full_name: uniqueE2eLabel(`E2E ${role}`),
      role,
      temporary_password: temporaryPassword,
    },
  });
  expect(response.status()).toBe(201);
  const body = await response.json();
  return { id: body.data.id as string, identifier, temporaryPassword };
}

async function signInAndChangePassword(
  page: Page,
  account: Pick<CreatedAccount, "identifier" | "temporaryPassword">,
): Promise<void> {
  const newPassword = `New-${randomUUID()}`;
  await page.goto("/login");
  await page.getByLabel("NIS, NIP, atau username").fill(account.identifier);
  await page.getByLabel("Kata sandi", { exact: true }).fill(account.temporaryPassword);
  await page.getByRole("button", { name: "Masuk ke Yuupz" }).click();
  await page.waitForURL("**/change-password");
  await page.getByLabel("Kata sandi saat ini").fill(account.temporaryPassword);
  await page.getByLabel("Kata sandi baru", { exact: true }).fill(newPassword);
  await page.getByLabel("Ulangi kata sandi baru", { exact: true }).fill(newPassword);
  await page.getByRole("button", { name: "Simpan kata sandi baru" }).click();
  await page.waitForURL("**/dashboard");
  await page.goto("/login");
  await page.getByLabel("NIS, NIP, atau username").fill(account.identifier);
  await page.getByLabel("Kata sandi", { exact: true }).fill(newPassword);
  await page.getByRole("button", { name: "Masuk ke Yuupz" }).click();
  await page.waitForURL("**/dashboard");
}

test("assignment files stay private to the owner and assigned teacher", async ({ browser }) => {
  const adminContext = await browser.newContext({ baseURL: BASE_URL });
  const adminPage = await adminContext.newPage();
  const teacherContext = await browser.newContext({ baseURL: BASE_URL });
  const teacherPage = await teacherContext.newPage();
  const studentContext = await browser.newContext({ baseURL: BASE_URL });
  const studentPage = await studentContext.newPage();
  const otherStudentContext = await browser.newContext({ baseURL: BASE_URL });
  const otherStudentPage = await otherStudentContext.newPage();
  const unassignedTeacherContext = await browser.newContext({ baseURL: BASE_URL });
  const unassignedTeacherPage = await unassignedTeacherContext.newPage();
  const headmasterContext = await browser.newContext({ baseURL: BASE_URL });
  const headmasterPage = await headmasterContext.newPage();
  const curriculumContext = await browser.newContext({ baseURL: BASE_URL });
  const curriculumPage = await curriculumContext.newPage();

  let courseId = "";
  let originalStudentIds: string[] | null = null;
  try {
    await signInAsRole(adminPage, "admin");
    await signInAsRole(teacherPage, "teacher");
    await signInAsRole(studentPage, "student");
    await signInAsRole(headmasterPage, "headmaster");
    await signInAsRole(curriculumPage, "curriculum_coordinator");
    courseId = await sharedCourseId(teacherContext, studentContext);

    const otherStudent = await createManagedAccount(adminContext, "student");
    const unassignedTeacher = await createManagedAccount(adminContext, "teacher");
    const membersResponse = await adminContext.request.get(`/api/courses/${courseId}/members`);
    expect(membersResponse.status()).toBe(200);
    const members = (await membersResponse.json()).data as {
      students: { id: string }[];
    };
    originalStudentIds = members.students.map((student) => student.id);
    const addStudentResponse = await adminContext.request.put(
      `/api/courses/${courseId}/students`,
      {
        headers: { Origin: BASE_URL },
        data: { user_ids: [...new Set([...originalStudentIds, otherStudent.id])] },
      },
    );
    expect(addStudentResponse.status()).toBe(200);

    await signInAndChangePassword(otherStudentPage, otherStudent);
    await signInAndChangePassword(unassignedTeacherPage, unassignedTeacher);

    const assignmentTitle = uniqueE2eLabel("E2E file tugas");
    const createResponse = await teacherContext.request.post("/api/assignments", {
      headers: { Origin: BASE_URL },
      data: {
        course_id: courseId,
        title: assignmentTitle,
        instructions: "Kumpulkan satu file latihan sintetis.",
        due_at: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString(),
        max_score: 100,
        rubric: [],
      },
    });
    expect(createResponse.status()).toBe(201);
    const assignmentId = (await createResponse.json()).data.id as string;
    const publishResponse = await teacherContext.request.post(
      `/api/assignments/${assignmentId}/publish`,
      { headers: { Origin: BASE_URL } },
    );
    expect(publishResponse.status()).toBe(200);

    const invalidFileResponse = await studentContext.request.post(
      `/api/assignments/${assignmentId}/submit`,
      {
        headers: { Origin: BASE_URL },
        multipart: {
          content: "",
          attachment_url: "",
          file: {
            name: "not-allowed.exe",
            mimeType: "application/octet-stream",
            buffer: Buffer.from("synthetic invalid file"),
          },
        },
      },
    );
    expect(invalidFileResponse.status()).toBe(415);
    expect((await invalidFileResponse.json()).code).toBe("ATTACHMENT_TYPE_INVALID");

    const oversizedFileResponse = await studentContext.request.post(
      `/api/assignments/${assignmentId}/submit`,
      {
        headers: { Origin: BASE_URL },
        multipart: {
          content: "",
          attachment_url: "",
          file: {
            name: "too-large.pdf",
            mimeType: "application/pdf",
            buffer: Buffer.alloc(8 * 1024 * 1024 + 1, 0x61),
          },
        },
      },
    );
    expect(oversizedFileResponse.status()).toBe(413);

    await studentPage.goto("/student/assignments");
    await studentPage.getByRole("searchbox", { name: "Cari tugas" }).fill(assignmentTitle);
    const studentAssignment = studentPage
      .locator("article")
      .filter({ hasText: assignmentTitle })
      .first();
    await expect(
      studentAssignment.getByRole("button", { name: "Tulis jawaban" }),
    ).toBeVisible();
    await studentAssignment.getByRole("button", { name: "Tulis jawaban" }).click();
    await studentAssignment.locator('input[type="file"]').setInputFiles({
      name: "jawaban-sintetis.pdf",
      mimeType: "application/pdf",
      buffer: PDF_BYTES,
    });
    await expect(
      studentAssignment.getByRole("button", { name: "Kumpulkan tugas" }),
    ).toBeEnabled();
    await studentAssignment.getByRole("button", { name: "Kumpulkan tugas" }).click();
    await expect(studentAssignment).toContainText("Menunggu penilaian");
    await expect(studentAssignment.getByRole("link", { name: /Unduh file:/ })).toBeVisible();

    const studentAssignmentsResponse = await studentContext.request.get(
      `/api/assignments?search=${encodeURIComponent(assignmentTitle)}&per_page=100`,
    );
    expect(studentAssignmentsResponse.status()).toBe(200);
    const studentAssignments = await studentAssignmentsResponse.json();
    const studentAssignmentRecord = studentAssignments.data.find(
      (item: { title: string }) => item.title === assignmentTitle,
    );
    const submissionId = studentAssignmentRecord.submission.id as string;
    const downloadUrl = studentAssignmentRecord.submission.file_attachment
      .download_url as string;
    expect(studentAssignmentRecord.submission.file_attachment).toMatchObject({
      file_name: "jawaban-sintetis.pdf",
      content_type: "application/pdf",
      size_bytes: PDF_BYTES.byteLength,
    });
    expect(JSON.stringify(studentAssignments)).not.toContain("checksumSha256");
    expect(JSON.stringify(studentAssignments)).not.toContain("fileData");

    const teacherSubmissionsResponse = await teacherContext.request.get(
      `/api/assignments/${assignmentId}/submissions?per_page=20`,
    );
    expect(teacherSubmissionsResponse.status()).toBe(200);
    const teacherSubmissions = await teacherSubmissionsResponse.json();
    expect(JSON.stringify(teacherSubmissions)).not.toContain(PDF_BYTES.toString("utf8"));
    expect(JSON.stringify(teacherSubmissions)).not.toContain("fileData");

    for (const context of [studentContext, teacherContext]) {
      const download = await context.request.get(downloadUrl);
      expect(download.status()).toBe(200);
      expect(download.headers()["cache-control"]).toContain("private");
      expect(download.headers()["cache-control"]).toContain("no-store");
      expect(download.headers()["content-disposition"]).toContain("attachment");
      expect(Buffer.from(await download.body())).toEqual(PDF_BYTES);
    }

    expect((await otherStudentContext.request.get(downloadUrl)).status()).toBe(404);
    expect((await unassignedTeacherContext.request.get(downloadUrl)).status()).toBe(403);
    expect((await adminContext.request.get(downloadUrl)).status()).toBe(403);
    expect((await headmasterContext.request.get(downloadUrl)).status()).toBe(403);
    expect((await curriculumContext.request.get(downloadUrl)).status()).toBe(403);

    const returnResponse = await teacherContext.request.post(
      `/api/assignments/submissions/${submissionId}/return`,
      {
        headers: { Origin: BASE_URL },
        data: { feedback: "Tambahkan penjelasan singkat." },
      },
    );
    expect(returnResponse.status()).toBe(200);
    await studentPage.reload();
    const returnedAssignment = studentPage
      .locator("article")
      .filter({ hasText: assignmentTitle })
      .first();
    await expect(returnedAssignment).toContainText("Perlu direvisi");
    await returnedAssignment
      .getByRole("button", { name: "Perbaiki dan kumpulkan ulang" })
      .click();
    await returnedAssignment
      .getByRole("textbox", { name: "Jawaban revisi" })
      .fill("Revisi teks");
    await returnedAssignment.getByRole("button", { name: "Kirim revisi" }).click();
    await expect(returnedAssignment).toContainText("Menunggu penilaian");
    const preservedFile = await studentContext.request.get(downloadUrl);
    expect(preservedFile.status()).toBe(200);
    expect(Buffer.from(await preservedFile.body())).toEqual(PDF_BYTES);
  } finally {
    if (courseId && originalStudentIds) {
      await adminContext.request.put(`/api/courses/${courseId}/students`, {
        headers: { Origin: BASE_URL },
        data: { user_ids: originalStudentIds },
      });
    }
    await Promise.all([
      adminContext.close(),
      teacherContext.close(),
      studentContext.close(),
      otherStudentContext.close(),
      unassignedTeacherContext.close(),
      headmasterContext.close(),
      curriculumContext.close(),
    ]);
  }
});
