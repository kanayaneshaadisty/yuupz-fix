import { expect, test } from "@playwright/test";

import {
  BASE_URL,
  demoIdentifierFor,
  signInAsRole,
  sharedCourseId,
  uniqueE2eLabel,
} from "./helpers";

const originHeaders = { Origin: BASE_URL };

test("online exams enforce a single scheduled attempt and release grades only after close", async ({
  browser,
}) => {
  test.setTimeout(150_000);
  const teacherContext = await browser.newContext({ baseURL: BASE_URL });
  const studentContext = await browser.newContext({ baseURL: BASE_URL });
  const adminContext = await browser.newContext({ baseURL: BASE_URL });
  const curriculumContext = await browser.newContext({ baseURL: BASE_URL });
  const teacherPage = await teacherContext.newPage();
  const studentPage = await studentContext.newPage();
  const adminPage = await adminContext.newPage();
  const curriculumPage = await curriculumContext.newPage();

  try {
    await signInAsRole(teacherPage, "teacher");
    await signInAsRole(studentPage, "student");
    await signInAsRole(adminPage, "admin");
    await signInAsRole(curriculumPage, "curriculum_coordinator");
    const courseId = await sharedCourseId(teacherContext, studentContext);
    const examTitle = uniqueE2eLabel("E2E ujian terjadwal");
    const questionPrompt = uniqueE2eLabel("E2E hitung skor nol");
    const closeAt = new Date(Date.now() + 60_000);
    const examPayload = {
      course_id: courseId,
      title: examTitle,
      instructions: "Pilih satu jawaban. Hasil dibuka setelah waktu ujian berakhir.",
      open_at: new Date(Date.now() - 60_000).toISOString(),
      close_at: closeAt.toISOString(),
      duration_minutes: 60,
      questions: [
        {
          prompt: questionPrompt,
          explanation: "Pembahasan dibuka bersama hasil.",
          points: 100,
          options: [
            { content: "Jawaban salah", is_correct: false },
            { content: "Jawaban benar", is_correct: true },
          ],
        },
      ],
    };

    const draftResponse = await teacherContext.request.post("/api/online-exams", {
      headers: originHeaders,
      data: examPayload,
    });
    expect(draftResponse.status()).toBe(201);
    const draft = (await draftResponse.json()).data as { id: string; status: string };
    expect(draft.status).toBe("draft");

    const hiddenFromStudent = await studentContext.request.get("/api/online-exams");
    expect(hiddenFromStudent.status()).toBe(200);
    expect(JSON.stringify((await hiddenFromStudent.json()).data)).not.toContain(draft.id);

    const published = await teacherContext.request.post(
      `/api/online-exams/${draft.id}/publish`,
      { headers: originHeaders },
    );
    expect(published.status()).toBe(200);

    const studentExamsBefore = await studentContext.request.get("/api/online-exams");
    const studentExamRows = (await studentExamsBefore.json()).data as { id: string }[];
    expect(studentExamRows.some((exam) => exam.id === draft.id)).toBe(true);
    const practiceRows = await studentContext.request.get("/api/practice-quizzes");
    expect(JSON.stringify((await practiceRows.json()).data)).not.toContain(draft.id);

    const tooEarly = await teacherContext.request.post(
      `/api/online-exams/${draft.id}/results/publish`,
      { headers: originHeaders },
    );
    expect(tooEarly.status()).toBe(409);

    await studentPage.goto("/student/online-exams");
    await studentPage.setViewportSize({ width: 390, height: 844 });
    const examCard = studentPage.locator("li").filter({ hasText: examTitle });
    await expect(examCard).toBeVisible();
    await examCard.getByRole("button", { name: "Mulai ujian" }).click();
    await expect(studentPage).toHaveURL(/\/student\/online-exams\/attempts\//);
    await expect(studentPage.getByRole("heading", { name: examTitle })).toBeVisible();
    const attemptId = studentPage.url().split("/").at(-1)!;
    for (const width of [320, 390]) {
      await studentPage.setViewportSize({ width, height: 844 });
      const hasHorizontalOverflow = await studentPage.evaluate(
        () => document.documentElement.scrollWidth > document.documentElement.clientWidth,
      );
      expect(hasHorizontalOverflow, `exam page at ${width}px`).toBe(false);
      await expect(
        studentPage.getByRole("button", { name: "Kumpulkan jawaban" }),
      ).toBeVisible();
    }

    const startedResponse = await studentContext.request.get(
      `/api/online-exams/attempts/${attemptId}`,
    );
    expect(startedResponse.status()).toBe(200);
    const started = (await startedResponse.json()).data as {
      id: string;
      status: string;
      deadline_at: string;
      score: number | null;
      questions: {
        prompt: string;
        explanation?: string;
        options: { content: string; is_correct?: boolean }[];
      }[];
    };
    expect(started.status).toBe("in_progress");
    expect(started.score).toBeNull();
    expect(started.deadline_at).toBe(closeAt.toISOString());
    expect(started.questions[0]?.explanation).toBeUndefined();
    expect(
      started.questions[0]?.options.every((option) => option.is_correct === undefined),
    ).toBe(true);

    const wrongAnswer = studentPage.getByLabel("Jawaban salah");
    await wrongAnswer.focus();
    await expect(wrongAnswer).toBeFocused();
    await wrongAnswer.press("Space");
    await expect(wrongAnswer).toBeChecked();
    await studentPage.reload();
    await expect(studentPage).toHaveURL(
      new RegExp(`/student/online-exams/attempts/${attemptId}$`),
    );
    await expect(studentPage.getByLabel("Jawaban salah")).toBeChecked();
    const resumedResponse = await studentContext.request.get(
      `/api/online-exams/attempts/${attemptId}`,
    );
    expect((await resumedResponse.json()).data.deadline_at).toBe(started.deadline_at);
    const repeatedStart = await studentContext.request.post(
      `/api/online-exams/${draft.id}/attempts`,
      { headers: originHeaders },
    );
    expect(repeatedStart.status()).toBe(200);
    expect((await repeatedStart.json()).data.id).toBe(attemptId);

    await studentPage.getByRole("button", { name: "Kumpulkan jawaban" }).click();
    await expect(studentPage.getByText("Jawaban sudah dikumpulkan")).toBeVisible();
    const submittedResponse = await studentContext.request.get(
      `/api/online-exams/attempts/${attemptId}`,
    );
    expect(submittedResponse.status()).toBe(200);
    const submitted = (await submittedResponse.json()).data as {
      status: string;
      score: number | null;
      answers?: unknown[];
      questions?: unknown[];
    };
    expect(submitted).toMatchObject({ status: "submitted", score: null });
    expect(submitted.answers).toBeUndefined();
    expect(submitted.questions).toBeUndefined();
    const secondAttempt = await studentContext.request.post(
      `/api/online-exams/${draft.id}/attempts`,
      { headers: originHeaders },
    );
    expect(secondAttempt.status()).toBe(200);
    expect((await secondAttempt.json()).data.id).toBe(attemptId);

    const teacherExamCard = teacherPage.locator("article").filter({ hasText: examTitle });
    await teacherPage.goto("/online-exams");
    await teacherExamCard.getByRole("button", { name: "Lihat percobaan" }).click();
    await expect(teacherPage.getByText("Terkumpul", { exact: true })).toBeVisible();
    await expect(teacherPage.getByText("0 / 100")).toBeVisible();
    const deniedByWrongRole = await studentContext.request.post(
      `/api/online-exams/${draft.id}/results/publish`,
      { headers: originHeaders },
    );
    expect(deniedByWrongRole.status()).toBe(403);

    const waitUntilClose = Math.max(0, closeAt.getTime() - Date.now() + 150);
    if (waitUntilClose) await studentPage.waitForTimeout(waitUntilClose);
    const resultButton = teacherPage.getByRole("button", { name: "Buka hasil untuk siswa" });
    await expect(resultButton).toBeEnabled({ timeout: 10_000 });
    await resultButton.click();
    await expect(teacherPage.getByText("Hasil sudah dibuka")).toBeVisible();

    await studentPage.getByRole("button", { name: "Periksa hasil" }).click();
    await expect(studentPage.getByText("Nilai 0 / 100")).toBeVisible();
    await expect(studentPage.getByText("Pembahasan: ")).toBeVisible();
    const finalAttemptResponse = await studentContext.request.get(
      `/api/online-exams/attempts/${attemptId}`,
    );
    expect(finalAttemptResponse.status()).toBe(200);
    const finalAttempt = (await finalAttemptResponse.json()).data as {
      score: number | null;
      results_published_at: string | null;
      answers: { correct_option_id: string; is_correct: boolean }[];
    };
    expect(finalAttempt.score).toBe(0);
    expect(finalAttempt.results_published_at).toBeTruthy();
    expect(finalAttempt.answers[0]?.is_correct).toBe(false);

    const teacherReport = await teacherContext.request.get(
      `/api/analytics/grade-report?course_id=${courseId}`,
    );
    expect(teacherReport.status()).toBe(200);
    const teacherCourse = (await teacherReport.json()).data.selected_course as {
      assessments: { id: string; source_type: string; title: string; max_score: number }[];
      students: {
        identifier: string;
        results: { assessment_id: string; status: string; score: number | null }[];
      }[];
    };
    const examAssessment = teacherCourse.assessments.find(
      (assessment) => assessment.id === draft.id,
    );
    expect(examAssessment).toMatchObject({
      source_type: "online_exam",
      title: examTitle,
      max_score: 100,
    });
    const studentGrade = teacherCourse.students
      .find((item) => item.identifier === demoIdentifierFor("student"))
      ?.results.find((item) => item.assessment_id === draft.id);
    expect(studentGrade).toMatchObject({ status: "graded", score: 0 });
    const curriculumReport = await curriculumContext.request.get(
      `/api/analytics/grade-report?course_id=${courseId}`,
    );
    expect(curriculumReport.status()).toBe(200);
    const curriculumCourse = (await curriculumReport.json()).data.selected_course as {
      assessments: { id: string; source_type: string }[];
      students: {
        identifier: string;
        results: { assessment_id: string; status: string; score: number | null }[];
      }[];
    };
    expect(curriculumCourse.assessments).toContainEqual(
      expect.objectContaining({ id: draft.id, source_type: "online_exam" }),
    );
    expect(
      curriculumCourse.students
        .find((item) => item.identifier === demoIdentifierFor("student"))
        ?.results.find((item) => item.assessment_id === draft.id),
    ).toMatchObject({ status: "graded", score: 0 });

    const adminYears = await adminContext.request.get("/api/academic-years");
    const adminSubjects = await adminContext.request.get("/api/subjects");
    const adminTeachers = await adminContext.request.get(
      `/api/users?role=teacher&search=${encodeURIComponent(demoIdentifierFor("teacher"))}`,
    );
    const year = ((await adminYears.json()).data as { id: string; status: string }[]).find(
      (item) => item.status === "active",
    );
    const subject = ((await adminSubjects.json()).data as { id: string }[])[0];
    const teacherUser = (
      (await adminTeachers.json()).data as { id: string; identifier: string }[]
    ).find((user) => user.identifier === demoIdentifierFor("teacher"));
    expect(year).toBeTruthy();
    expect(subject).toBeTruthy();
    expect(teacherUser).toBeTruthy();
    const isolatedClass = await adminContext.request.post("/api/class-groups", {
      headers: originHeaders,
      data: {
        academic_year_id: year!.id,
        name: uniqueE2eLabel("Ujian terisolasi"),
        grade_level: 12,
      },
    });
    expect(isolatedClass.status()).toBe(201);
    const isolatedCourse = await adminContext.request.post("/api/courses", {
      headers: originHeaders,
      data: {
        academic_year_id: year!.id,
        class_group_id: (await isolatedClass.json()).data.id,
        subject_id: subject!.id,
        name: uniqueE2eLabel("Course ujian tanpa siswa"),
      },
    });
    expect(isolatedCourse.status()).toBe(201);
    const isolatedCourseId = (await isolatedCourse.json()).data.id as string;
    const assignTeacher = await adminContext.request.put(
      `/api/courses/${isolatedCourseId}/teachers`,
      { headers: originHeaders, data: { user_ids: [teacherUser!.id] } },
    );
    expect(assignTeacher.status()).toBe(200);
    const otherCourseExam = await teacherContext.request.post("/api/online-exams", {
      headers: originHeaders,
      data: {
        ...examPayload,
        course_id: isolatedCourseId,
        title: uniqueE2eLabel("E2E ujian course lain"),
        open_at: new Date(Date.now() - 60_000).toISOString(),
        close_at: new Date(Date.now() + 60 * 60_000).toISOString(),
      },
    });
    const otherExamBody = await otherCourseExam.json();
    expect(otherCourseExam.status(), JSON.stringify(otherExamBody)).toBe(201);
    const otherExamId = otherExamBody.data.id as string;
    const publishOtherExam = await teacherContext.request.post(
      `/api/online-exams/${otherExamId}/publish`,
      { headers: originHeaders },
    );
    expect(publishOtherExam.status()).toBe(200);
    const crossCourseStart = await studentContext.request.post(
      `/api/online-exams/${otherExamId}/attempts`,
      { headers: originHeaders },
    );
    expect(crossCourseStart.status()).toBe(403);

    const futureExam = await teacherContext.request.post("/api/online-exams", {
      headers: originHeaders,
      data: {
        ...examPayload,
        title: uniqueE2eLabel("E2E ujian belum buka"),
        open_at: new Date(Date.now() + 5 * 60_000).toISOString(),
        close_at: new Date(Date.now() + 6 * 60_000).toISOString(),
      },
    });
    expect(futureExam.status()).toBe(201);
    const futureExamId = (await futureExam.json()).data.id as string;
    expect(
      (
        await teacherContext.request.post(`/api/online-exams/${futureExamId}/publish`, {
          headers: originHeaders,
        })
      ).status(),
    ).toBe(200);
    const beforeOpen = await studentContext.request.post(
      `/api/online-exams/${futureExamId}/attempts`,
      { headers: originHeaders },
    );
    expect(beforeOpen.status()).toBe(409);
    expect((await beforeOpen.json()).code).toBe("ONLINE_EXAM_NOT_OPEN");
  } finally {
    await Promise.all([
      teacherContext.close(),
      studentContext.close(),
      adminContext.close(),
      curriculumContext.close(),
    ]);
  }
});
