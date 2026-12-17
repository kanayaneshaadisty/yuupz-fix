import { randomUUID } from "node:crypto";

import { expect, test } from "@playwright/test";

import {
  BASE_URL,
  demoFullNameFor,
  demoIdentifierFor,
  sharedCourseId,
  signInAsRole,
  uniqueE2eLabel,
} from "./helpers";

const originHeaders = { Origin: BASE_URL };

test("role reports keep course scope, distinguish grade states, and stay read-only", async ({
  browser,
}) => {
  const adminContext = await browser.newContext({ baseURL: BASE_URL });
  const teacherContext = await browser.newContext({ baseURL: BASE_URL });
  const studentContext = await browser.newContext({ baseURL: BASE_URL });
  const curriculumContext = await browser.newContext({ baseURL: BASE_URL });
  const headmasterContext = await browser.newContext({ baseURL: BASE_URL });
  const adminPage = await adminContext.newPage();
  const teacherPage = await teacherContext.newPage();
  const studentPage = await studentContext.newPage();
  const curriculumPage = await curriculumContext.newPage();
  const headmasterPage = await headmasterContext.newPage();

  try {
    await signInAsRole(adminPage, "admin");
    await signInAsRole(teacherPage, "teacher");
    await signInAsRole(studentPage, "student");
    await signInAsRole(curriculumPage, "curriculum_coordinator");
    await signInAsRole(headmasterPage, "headmaster");

    const courseId = await sharedCourseId(teacherContext, studentContext);
    const stamp = randomUUID().replaceAll("-", "").slice(0, 10);
    const assignmentTitles = {
      eightyFive: `E2E nilai 85 ${stamp}`,
      zero: `E2E nilai nol ${stamp}`,
      awaiting: `E2E belum dinilai ${stamp}`,
      notSubmitted: `E2E belum kumpul ${stamp}`,
      draft: `E2E draft tersembunyi ${stamp}`,
    };

    async function createAssignment(title: string, publish: boolean) {
      const created = await teacherContext.request.post("/api/assignments", {
        headers: originHeaders,
        data: {
          course_id: courseId,
          title,
          instructions: "Penilaian sintetis untuk pemeriksaan rekap.",
          due_at: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString(),
          max_score: 100,
          rubric: [],
        },
      });
      expect(created.status()).toBe(201);
      const assignmentId = (await created.json()).data.id as string;
      if (publish) {
        const published = await teacherContext.request.post(
          `/api/assignments/${assignmentId}/publish`,
          { headers: originHeaders },
        );
        expect(published.status()).toBe(200);
      }
      return assignmentId;
    }

    const assignmentIds = {
      eightyFive: await createAssignment(assignmentTitles.eightyFive, true),
      zero: await createAssignment(assignmentTitles.zero, true),
      awaiting: await createAssignment(assignmentTitles.awaiting, true),
      notSubmitted: await createAssignment(assignmentTitles.notSubmitted, true),
      draft: await createAssignment(assignmentTitles.draft, false),
    };

    async function submit(assignmentId: string) {
      const response = await studentContext.request.post(
        `/api/assignments/${assignmentId}/submit`,
        {
          headers: originHeaders,
          data: { content: "Jawaban sintetis.", attachment_url: "" },
        },
      );
      expect(response.status()).toBe(200);
    }

    await submit(assignmentIds.eightyFive);
    await submit(assignmentIds.zero);
    await submit(assignmentIds.awaiting);

    async function grade(assignmentId: string, score: number) {
      const response = await teacherContext.request.get(
        `/api/assignments/${assignmentId}/submissions?per_page=20`,
      );
      expect(response.status()).toBe(200);
      const submission = (await response.json()).data.find(
        (item: { identifier: string }) => item.identifier === demoIdentifierFor("student"),
      );
      expect(submission?.id).toBeTruthy();
      const write = await teacherContext.request.post(
        `/api/assignments/submissions/${submission.id}/grade`,
        { headers: originHeaders, data: { score, feedback: "Umpan balik sintetis." } },
      );
      expect(write.status()).toBe(200);
      return submission.id as string;
    }

    const submission85Id = await grade(assignmentIds.eightyFive, 85);
    await grade(assignmentIds.zero, 0);

    const academicYears = await adminContext.request.get("/api/academic-years");
    const subjects = await adminContext.request.get("/api/subjects");
    expect(academicYears.status()).toBe(200);
    expect(subjects.status()).toBe(200);
    const yearId = (await academicYears.json()).data[0]?.id as string | undefined;
    const subjectId = (await subjects.json()).data[0]?.id as string | undefined;
    expect(yearId).toBeTruthy();
    expect(subjectId).toBeTruthy();
    const isolatedClass = await adminContext.request.post("/api/class-groups", {
      headers: originHeaders,
      data: {
        academic_year_id: yearId,
        name: uniqueE2eLabel("Kelas terisolasi"),
        grade_level: 11,
      },
    });
    expect(isolatedClass.status()).toBe(201);
    const isolatedClassId = (await isolatedClass.json()).data.id as string;
    const isolatedCourse = await adminContext.request.post("/api/courses", {
      headers: originHeaders,
      data: {
        academic_year_id: yearId,
        class_group_id: isolatedClassId,
        subject_id: subjectId,
        name: uniqueE2eLabel("Course tidak ditugaskan"),
      },
    });
    expect(isolatedCourse.status()).toBe(201);
    const isolatedCourseId = (await isolatedCourse.json()).data.id as string;

    const teacherReportBefore = await teacherContext.request.get(
      `/api/analytics/grade-report?course_id=${courseId}`,
    );
    expect(teacherReportBefore.status()).toBe(200);
    const teacherReportData = (await teacherReportBefore.json()).data;
    expect(teacherReportData.role).toBe("teacher");
    expect(
      teacherReportData.courses.some(
        (course: { course_id: string }) => course.course_id === isolatedCourseId,
      ),
    ).toBe(false);
    expect(
      (
        await teacherContext.request.get(
          `/api/analytics/grade-report?course_id=${isolatedCourseId}`,
        )
      ).status(),
    ).toBe(403);
    const teacherAssignments = await teacherContext.request.get(
      `/api/assignments?course_id=${courseId}`,
    );
    expect(teacherAssignments.status()).toBe(200);
    const listedTeacherAssignments = (await teacherAssignments.json()).data as {
      course_id: string;
      title: string;
    }[];
    expect(listedTeacherAssignments.length).toBeGreaterThan(0);
    expect(
      listedTeacherAssignments.every((assignment) => assignment.course_id === courseId),
    ).toBe(true);
    expect(
      listedTeacherAssignments.some(
        (assignment) => assignment.title === assignmentTitles.draft,
      ),
    ).toBe(true);
    expect(
      (
        await teacherContext.request.get(`/api/assignments?course_id=${isolatedCourseId}`)
      ).status(),
    ).toBe(403);

    const teacherCourse = teacherReportData.selected_course as {
      course_id: string;
      course_name: string;
      class_name: string;
      subject_name: string;
      assessments: { id: string; title: string }[];
      students: {
        id: string;
        full_name: string;
        identifier: string;
        results: {
          assessment_id: string;
          status: string;
          score: number | null;
          submission_id?: string;
        }[];
      }[];
    };
    expect(teacherCourse.course_id).toBe(courseId);
    const demoStudent = teacherCourse.students.find(
      (student) => student.identifier === demoIdentifierFor("student"),
    );
    expect(demoStudent).toMatchObject({ full_name: demoFullNameFor("student") });
    const assessmentIdByTitle = new Map(
      teacherCourse.assessments.map((assessment) => [assessment.title, assessment.id]),
    );
    expect(assessmentIdByTitle.has(assignmentTitles.draft)).toBe(false);
    const resultByAssessment = new Map(
      demoStudent!.results.map((result) => [result.assessment_id, result]),
    );
    expect(
      resultByAssessment.get(assessmentIdByTitle.get(assignmentTitles.eightyFive)!),
    ).toMatchObject({
      status: "graded",
      score: 85,
    });
    expect(
      resultByAssessment.get(assessmentIdByTitle.get(assignmentTitles.zero)!),
    ).toMatchObject({
      status: "graded",
      score: 0,
    });
    const awaitingResult = resultByAssessment.get(
      assessmentIdByTitle.get(assignmentTitles.awaiting)!,
    );
    expect(awaitingResult).toMatchObject({
      status: "awaiting_grading",
      score: null,
    });
    expect(awaitingResult?.submission_id).toEqual(expect.any(String));
    const exactSubmissionFilter = await teacherContext.request.get(
      `/api/assignments/${assignmentIds.awaiting}/submissions?submission_id=${awaitingResult?.submission_id}`,
    );
    expect(exactSubmissionFilter.status()).toBe(200);
    expect((await exactSubmissionFilter.json()).data).toHaveLength(1);
    const crossAssignmentSubmissionFilter = await teacherContext.request.get(
      `/api/assignments/${assignmentIds.zero}/submissions?submission_id=${awaitingResult?.submission_id}`,
    );
    expect((await crossAssignmentSubmissionFilter.json()).data).toHaveLength(0);
    expect(
      resultByAssessment.get(assessmentIdByTitle.get(assignmentTitles.notSubmitted)!),
    ).toMatchObject({
      status: "not_submitted",
      score: null,
    });

    const beforeRead = await teacherContext.request.get(
      `/api/assignments/${assignmentIds.eightyFive}/submissions?per_page=20`,
    );
    const beforeValue = (await beforeRead.json()).data.find(
      (submission: { id: string }) => submission.id === submission85Id,
    );

    const curriculumReport = await curriculumContext.request.get(
      `/api/analytics/grade-report?course_id=${courseId}`,
    );
    expect(curriculumReport.status()).toBe(200);
    const curriculumData = (await curriculumReport.json()).data;
    expect(curriculumData.role).toBe("curriculum_coordinator");
    expect(JSON.stringify(curriculumData)).not.toContain("submission_id");
    expect(curriculumData.teachers).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ full_name: demoFullNameFor("teacher") }),
      ]),
    );
    expect(JSON.stringify(curriculumData.teachers)).not.toContain(demoIdentifierFor("teacher"));
    expect(
      curriculumData.teachers.every(
        (teacher: Record<string, unknown>) => !("identifier" in teacher) && !("id" in teacher),
      ),
    ).toBe(true);
    expect(curriculumData.selected_course.students).toContainEqual(
      expect.objectContaining({
        full_name: demoFullNameFor("student"),
        identifier: demoIdentifierFor("student"),
      }),
    );

    const curriculumWrite = await curriculumContext.request.post(
      `/api/assignments/submissions/${submission85Id}/grade`,
      {
        headers: originHeaders,
        data: { score: 100, feedback: "Tidak boleh ditulis Kurikulum." },
      },
    );
    expect(curriculumWrite.status()).toBe(403);
    const afterRead = await teacherContext.request.get(
      `/api/assignments/${assignmentIds.eightyFive}/submissions?per_page=20`,
    );
    const afterValue = (await afterRead.json()).data.find(
      (submission: { id: string }) => submission.id === submission85Id,
    );
    expect(afterValue).toEqual(beforeValue);

    const headmasterResponse = await headmasterContext.request.get(
      "/api/analytics/grade-report",
    );
    expect(headmasterResponse.status()).toBe(200);
    const headmasterData = (await headmasterResponse.json()).data;
    const headmasterPayload = JSON.stringify(headmasterData);
    expect(headmasterData.role).toBe("headmaster");
    expect(headmasterPayload).not.toContain(demoFullNameFor("student"));
    expect(headmasterPayload).not.toContain(demoIdentifierFor("student"));
    expect(headmasterPayload).not.toMatch(/student_(?:id|name)|identifier/);
    expect(
      (
        await headmasterContext.request.get(`/api/analytics/grade-report?course_id=${courseId}`)
      ).status(),
    ).toBe(400);
    expect(
      (await headmasterContext.request.get(`/api/courses/${courseId}/members`)).status(),
    ).toBe(403);
    expect(
      (
        await adminContext.request.get(`/api/analytics/grade-report?course_id=${courseId}`)
      ).status(),
    ).toBe(403);
    expect(
      (
        await studentContext.request.get(`/api/analytics/grade-report?course_id=${courseId}`)
      ).status(),
    ).toBe(403);

    await teacherPage.goto("/gradebook");
    await expect(teacherPage.getByRole("heading", { name: "Kelas Saya" })).toBeVisible();
    const teacherCourseSelect = teacherPage.getByRole("combobox", { name: "Filter kelas" });
    await expect(teacherCourseSelect).toContainText("Semua kelas");
    await teacherCourseSelect.click();
    await teacherPage
      .getByRole("option")
      .filter({ hasText: `${teacherCourse.class_name} · ${teacherCourse.subject_name}` })
      .click();
    await expect(
      teacherPage.getByRole("button", { name: "Siswa", exact: true }),
    ).toHaveAttribute("aria-pressed", "true");
    await expect(
      teacherPage.getByText(demoFullNameFor("student"), { exact: true }),
    ).toBeVisible();
    await expect(
      teacherPage.getByText(demoIdentifierFor("student"), { exact: true }),
    ).toHaveCount(0);
    const demoStudentRow = teacherPage
      .getByRole("listitem")
      .filter({ hasText: demoFullNameFor("student") });
    await demoStudentRow.getByRole("button", { name: "Lihat progres" }).click();
    await expect(
      teacherPage.getByText(`Progres siswa: ${demoFullNameFor("student")}`),
    ).toBeVisible();
    await teacherPage.getByRole("button", { name: "Lihat semua siswa" }).click();
    await teacherPage.getByRole("button", { name: "Tugas", exact: true }).click();
    await expect(teacherPage.getByText(assignmentTitles.notSubmitted)).toBeVisible();
    await expect(teacherPage.getByText(assignmentTitles.draft)).toBeVisible();
    const awaitingTaskRow = teacherPage
      .getByRole("listitem")
      .filter({ hasText: assignmentTitles.awaiting });
    await awaitingTaskRow.getByRole("button", { name: "Lihat pengumpulan" }).click();
    await expect(teacherPage.getByText("Pengumpulan tugas", { exact: true })).toBeVisible();
    await expect(
      teacherPage.getByRole("heading", { name: assignmentTitles.awaiting, level: 2 }),
    ).toBeVisible();
    await expect(teacherPage.getByText("Jawaban sintetis.")).toBeVisible();
    await teacherPage.getByRole("button", { name: "Tutup daftar pengumpulan" }).click();
    await teacherPage
      .getByRole("group", { name: "Tampilan course" })
      .getByRole("button", { name: "Nilai", exact: true })
      .click();
    const teacherTable = teacherPage.getByRole("table").filter({
      hasText: assignmentTitles.eightyFive,
    });
    await expect(teacherTable).toContainText("85 / 100");
    await expect(teacherTable).toContainText("0 / 100");
    await expect(teacherTable).toContainText("Belum dinilai");
    await expect(teacherTable).toContainText("Belum mengumpulkan");
    await expect(teacherTable.getByRole("columnheader", { name: "Aksi" })).toBeVisible();
    await expect(teacherPage.getByText(assignmentTitles.draft)).toHaveCount(0);
    await expect(
      teacherPage.getByLabel(`Buku nilai ${teacherCourse.course_name}`),
    ).toHaveAttribute("tabindex", "0");
    await teacherTable
      .getByRole("button", { name: `Tindakan untuk ${demoFullNameFor("student")}` })
      .click();
    await teacherPage
      .getByRole("menuitem", { name: `Nilai ${assignmentTitles.awaiting}` })
      .click();
    const reviewDialog = teacherPage.getByRole("dialog");
    await expect(reviewDialog).toBeVisible();
    await expect(reviewDialog).toContainText(assignmentTitles.awaiting);
    await expect(reviewDialog).toContainText(demoFullNameFor("student"));
    await reviewDialog
      .getByRole("spinbutton", { name: `Nilai untuk ${demoFullNameFor("student")}` })
      .fill("72");
    await reviewDialog.getByRole("button", { name: "Simpan nilai", exact: true }).click();
    await expect(
      reviewDialog.getByRole("button", { name: "Simpan nilai baru", exact: true }),
    ).toBeVisible();
    await reviewDialog.getByRole("button", { name: "Tutup daftar pengumpulan" }).click();
    await expect(teacherTable).toContainText("72 / 100");

    const curriculumCourse = curriculumData.selected_course as { course_name: string };
    await curriculumPage.goto("/curriculum/teachers");
    await expect(curriculumPage.getByRole("heading", { name: "Daftar Guru" })).toBeVisible();
    await expect(curriculumPage.getByText(demoFullNameFor("teacher"))).toBeVisible();
    await expect(
      curriculumPage.getByText(demoIdentifierFor("teacher"), { exact: true }),
    ).toHaveCount(0);
    await curriculumPage.goto("/curriculum/grade-report");
    await expect(curriculumPage.getByRole("heading", { name: "Rekap Akademik" })).toBeVisible();
    const curriculumCourseSelect = curriculumPage.getByRole("combobox", {
      name: "Pilih course",
    });
    await curriculumCourseSelect.click();
    await curriculumPage
      .getByRole("option")
      .filter({ hasText: curriculumCourse.course_name })
      .click();
    const curriculumTable = curriculumPage
      .getByRole("table")
      .filter({ hasText: assignmentTitles.eightyFive });
    await expect(curriculumTable).toContainText(curriculumCourse.course_name);
    await expect(curriculumTable.getByText(demoFullNameFor("student"))).toBeVisible();

    await headmasterPage.goto("/headmaster/summary");
    await expect(
      headmasterPage.getByRole("heading", { name: "Ringkasan Nilai Tugas" }),
    ).toBeVisible();
    const headmasterTable = headmasterPage.getByRole("table");
    await expect(headmasterTable).not.toContainText(demoFullNameFor("student"));
    await expect(headmasterTable).not.toContainText(demoIdentifierFor("student"));

    for (const width of [320, 390, 768, 1280]) {
      for (const page of [teacherPage, curriculumPage, headmasterPage]) {
        await page.setViewportSize({ width, height: 850 });
        const viewport = await page.evaluate(() => ({
          clientWidth: document.documentElement.clientWidth,
          scrollWidth: document.documentElement.scrollWidth,
        }));
        expect(viewport.scrollWidth, `role page width ${width}`).toBeLessThanOrEqual(
          viewport.clientWidth,
        );
      }
      if (width === 390) {
        const mobileAssessment = teacherPage.getByRole("combobox", {
          name: `Pilih penilaian untuk ${teacherCourse.course_name}`,
        });
        await expect(mobileAssessment).toBeVisible();
        await mobileAssessment.click();
        await teacherPage
          .getByRole("option")
          .filter({ hasText: assignmentTitles.awaiting })
          .click();
        await expect(teacherPage.getByText("72 / 100").filter({ visible: true })).toBeVisible();
        await teacherPage
          .getByRole("button", {
            name: `Koreksi nilai ${demoFullNameFor("student")} untuk ${assignmentTitles.awaiting}`,
          })
          .click();
        await expect(teacherPage.getByRole("dialog")).toBeVisible();
        await teacherPage.getByRole("button", { name: "Tutup daftar pengumpulan" }).click();
      }
    }
  } finally {
    await Promise.all([
      adminContext.close(),
      teacherContext.close(),
      studentContext.close(),
      curriculumContext.close(),
      headmasterContext.close(),
    ]);
  }
});
