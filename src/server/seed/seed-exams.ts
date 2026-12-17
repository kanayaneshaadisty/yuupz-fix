import type { ClientSession, Db, Document } from "mongodb";

import { practiceQuestionsForSubject } from "@/server/seed/seed-fixtures";
import { addDays, seedId } from "@/server/seed/seed-ids";
import { replaceSeedRecords } from "@/server/seed/seed-persistence";
import type { DemoCourse } from "@/server/seed/seed-types";

export async function seedDemoExams(
  database: Db,
  courses: DemoCourse[],
  now: Date,
  session: ClientSession,
): Promise<void> {
  const examRecords: Document[] = [];
  const questionRecords: Document[] = [];
  const optionRecords: Document[] = [];
  const attemptRecords: Document[] = [];
  const answerRecords: Document[] = [];

  for (const course of courses) {
    const teacher = course.teachers[0];
    const questions = practiceQuestionsForSubject(course.subject.code);
    if (!teacher || questions.length === 0 || course.students.length < 5) {
      throw new Error(`Seeded exam content is missing for ${course.name}.`);
    }

    const scenario = course.index % 5;
    const openAt =
      scenario === 0 || scenario === 4
        ? addDays(now, -1)
        : scenario === 1
          ? addDays(now, -10)
          : addDays(now, scenario === 2 ? 2 : 7);
    const closeAt =
      scenario === 0 || scenario === 4
        ? addDays(now, scenario === 0 ? 2 : 1)
        : scenario === 1
          ? addDays(now, -8)
          : addDays(now, scenario === 2 ? 4 : 9);
    const published = scenario !== 3;
    const resultsPublishedAt = scenario === 1 ? addDays(now, -7) : null;
    const examId = seedId(3_000_000 + course.index);
    examRecords.push({
      _id: examId,
      courseId: course._id,
      materialId: null,
      authorId: teacher._id,
      title: `Ujian ${course.subject.name} - ${course.classGroup.name}`,
      instructions:
        "Baca setiap soal dengan teliti. Satu percobaan tersedia selama jadwal ujian berlangsung.",
      position: 1,
      maxAttempts: 1,
      status: published ? "published" : "draft",
      publishedAt: published ? addDays(now, -(scenario === 1 ? 11 : 1)) : null,
      kind: "exam",
      openAt,
      closeAt,
      durationMinutes: 45,
      resultsPublishedAt,
      createdAt: addDays(now, -12),
      updatedAt: resultsPublishedAt ?? now,
    });

    const questionIds = questions.map((question, questionIndex) => {
      const questionId = seedId(3_100_000 + course.index * 100 + questionIndex);
      questionRecords.push({
        _id: questionId,
        quizId: examId,
        courseId: course._id,
        prompt: question.stem,
        explanation: `Pembahasan mengacu pada konsep ${course.subject.name.toLowerCase()} yang dipelajari pada course ini.`,
        points: 20,
        position: questionIndex + 1,
        createdAt: now,
      });
      question.options.forEach((content, optionIndex) => {
        optionRecords.push({
          _id: seedId(3_200_000 + course.index * 1_000 + questionIndex * 10 + optionIndex),
          questionId,
          content,
          isCorrect: optionIndex === question.correct,
          position: optionIndex + 1,
        });
      });
      return questionId;
    });

    const attemptStudents =
      scenario === 0 || scenario === 4
        ? course.students.slice(0, 2)
        : scenario === 1
          ? course.students.slice(0, 3)
          : [];
    attemptStudents.forEach((student, attemptIndex) => {
      const inProgress = scenario !== 1 && attemptIndex === 0;
      const attemptId = seedId(3_300_000 + course.index * 100 + student.classNumber);
      const startedAt = inProgress
        ? new Date(now.getTime() - 10 * 60_000)
        : scenario === 1
          ? addDays(now, -9)
          : new Date(now.getTime() - 60 * 60_000);
      const submittedAt = inProgress ? null : new Date(startedAt.getTime() + 35 * 60_000);
      const correctCount = (course.index + student.classNumber + 2) % (questions.length + 1);
      attemptRecords.push({
        _id: attemptId,
        quizId: examId,
        courseId: course._id,
        studentId: student._id,
        attemptNumber: 1,
        status: inProgress ? "in_progress" : "submitted",
        score: inProgress ? null : correctCount * 20,
        maxScore: questions.length * 20,
        startedAt,
        submittedAt,
        createdAt: startedAt,
        updatedAt: submittedAt ?? startedAt,
      });

      if (inProgress) return;
      questions.forEach((question, questionIndex) => {
        const questionId = questionIds[questionIndex];
        if (!questionId) return;
        const correct = questionIndex < correctCount;
        const selectedIndex = correct
          ? question.correct
          : (question.correct + 1) % question.options.length;
        answerRecords.push({
          _id: seedId(
            3_400_000 + course.index * 1_000 + student.classNumber * 10 + questionIndex,
          ),
          attemptId,
          questionId,
          selectedOptionId: seedId(
            3_200_000 + course.index * 1_000 + questionIndex * 10 + selectedIndex,
          ),
          isCorrect: correct,
          pointsEarned: correct ? 20 : 0,
          createdAt: submittedAt ?? now,
        });
      });
    });
  }

  await replaceSeedRecords(database, "practiceQuizzes", examRecords, session);
  await replaceSeedRecords(database, "practiceQuizQuestions", questionRecords, session);
  await replaceSeedRecords(database, "practiceQuizOptions", optionRecords, session);
  await replaceSeedRecords(database, "practiceQuizAttempts", attemptRecords, session);
  await replaceSeedRecords(database, "practiceQuizAnswers", answerRecords, session);
}
