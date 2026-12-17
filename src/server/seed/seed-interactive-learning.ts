import type { ClientSession, Db, Document } from "mongodb";

import { addDays, seedId } from "@/server/seed/seed-ids";
import { replaceSeedRecords } from "@/server/seed/seed-persistence";
import type { DemoCourse } from "@/server/seed/seed-types";

export async function seedDemoInteractiveLearning(
  database: Db,
  courses: DemoCourse[],
  now: Date,
  session: ClientSession,
): Promise<void> {
  const quizRecords: Document[] = [];
  const quizQuestionRecords: Document[] = [];
  const quizOptionRecords: Document[] = [];
  const practiceAttemptRecords: Document[] = [];
  const practiceAnswerRecords: Document[] = [];
  const announcementRecords: Document[] = [];

  for (const course of courses) {
    const teacher = course.teachers[0];
    if (!teacher || course.questions.length === 0) {
      throw new Error(`Seeded learning content is missing for ${course.name}.`);
    }
    const quizTitles = [
      `Kuis konsep ${course.subject.name}`,
      `Kuis pemahaman ${course.subject.name}`,
      `Latihan penerapan ${course.subject.name}`,
      `Kuis tinjauan ${course.subject.name}`,
      `Pengayaan ${course.subject.name}`,
    ];
    const publishedMaterials = course.materials.filter(
      (material) => material.status === "published",
    );

    quizTitles.forEach((title, quizIndex) => {
      const quizId = seedId(1_000_000 + course.index * 100 + quizIndex * 10);
      const published = quizIndex < 4;
      const publishedAt = published ? addDays(now, -(5 + quizIndex)) : null;
      quizRecords.push({
        _id: quizId,
        courseId: course._id,
        materialId: publishedMaterials[quizIndex % publishedMaterials.length]?._id ?? null,
        authorId: teacher._id,
        title,
        instructions:
          "Pilih jawaban terbaik. Kerjakan sesuai pemahamanmu dan tinjau pembahasan setelah dikirim.",
        position: quizIndex + 1,
        maxAttempts: 3,
        status: published ? "published" : "draft",
        publishedAt,
        createdAt: addDays(now, -(6 + quizIndex)),
        updatedAt: publishedAt ?? now,
      });

      const questionIds = course.questions.map((question, questionIndex) => {
        const questionId = seedId(
          1_001_000 + course.index * 1_000 + quizIndex * 100 + questionIndex,
        );
        quizQuestionRecords.push({
          _id: questionId,
          quizId,
          courseId: course._id,
          prompt: question.stem,
          explanation: `Pembahasan mengacu pada konsep ${course.subject.name.toLowerCase()} yang dipelajari pada course ini.`,
          points: 20,
          position: questionIndex + 1,
          createdAt: now,
        });
        question.options.forEach((content, optionIndex) => {
          quizOptionRecords.push({
            _id: seedId(
              1_010_000 +
                course.index * 10_000 +
                quizIndex * 1_000 +
                questionIndex * 10 +
                optionIndex,
            ),
            questionId,
            content,
            isCorrect: optionIndex === question.correct,
            position: optionIndex + 1,
          });
        });
        return questionId;
      });

      if (!published) return;
      course.students.forEach((student) => {
        const participation = (student.classNumber + course.index + quizIndex) % 5;
        if (participation === 4) return;
        const inProgress = participation === 0;
        const attemptId = seedId(
          1_200_000 + course.index * 1_000 + quizIndex * 100 + student.classNumber,
        );
        const startedAt = addDays(
          now,
          -(1 + ((course.index + quizIndex + student.classNumber) % 6)),
        );
        const submittedAt = inProgress ? null : new Date(startedAt.getTime() + 20 * 60_000);
        const correctCount = (course.index + quizIndex + student.classNumber) % 6;
        const maxScore = questionIds.length * 20;
        practiceAttemptRecords.push({
          _id: attemptId,
          quizId,
          courseId: course._id,
          studentId: student._id,
          attemptNumber: 1,
          status: inProgress ? "in_progress" : "submitted",
          score: inProgress ? null : correctCount * 20,
          maxScore,
          startedAt,
          submittedAt,
          createdAt: startedAt,
          updatedAt: submittedAt ?? startedAt,
        });

        if (inProgress) return;
        course.questions.forEach((question, questionIndex) => {
          const questionId = questionIds[questionIndex];
          if (!questionId) return;
          const correct = questionIndex < correctCount;
          const selectedIndex = correct
            ? question.correct
            : (question.correct + 1) % question.options.length;
          const selectedOptionId = seedId(
            1_010_000 +
              course.index * 10_000 +
              quizIndex * 1_000 +
              questionIndex * 10 +
              selectedIndex,
          );
          practiceAnswerRecords.push({
            _id: seedId(
              1_300_000 +
                course.index * 100_000 +
                quizIndex * 10_000 +
                student.classNumber * 100 +
                questionIndex,
            ),
            attemptId,
            questionId,
            selectedOptionId,
            isCorrect: correct,
            pointsEarned: correct ? 20 : 0,
            createdAt: submittedAt ?? now,
          });
        });
      });
    });

    const announcementId = 1_100_000 + course.index * 10;
    const announcements = [
      {
        title: `Info pembelajaran ${course.subject.name}`,
        body: `Materi dan latihan ${course.subject.name} untuk course ${course.name} sudah tersedia. Silakan lanjutkan sesuai alur belajar pekan ini.`,
        priority: "normal",
        status: "published",
        scheduledAt: null,
        publishedAt: addDays(now, -2),
      },
      {
        title: `Sesi diskusi ${course.subject.name}`,
        body: "Sesi diskusi terjadwal akan membahas pertanyaan yang muncul selama belajar mandiri.",
        priority: "important",
        status: "published",
        scheduledAt: addDays(now, 2),
        publishedAt: now,
      },
      {
        title: `Catatan pengajar ${course.subject.name}`,
        body: "Draft catatan pengajar untuk demonstrasi penyuntingan sebelum publikasi.",
        priority: "normal",
        status: "draft",
        scheduledAt: null,
        publishedAt: null,
      },
      {
        title: `Pengingat tugas ${course.subject.name}`,
        body: "Periksa tenggat tugas course dan kirim pekerjaan sebelum batas pengumpulan.",
        priority: "important",
        status: "published",
        scheduledAt: null,
        publishedAt: addDays(now, -1),
      },
      {
        title: `Bahan diskusi ${course.subject.name}`,
        body: `Siapkan satu pertanyaan tentang ${course.subject.name} untuk dibahas pada sesi belajar berikutnya.`,
        priority: "normal",
        status: "published",
        scheduledAt: null,
        publishedAt: addDays(now, -4),
      },
    ];
    announcements.forEach((announcement, index) => {
      const createdAt = announcement.publishedAt ?? now;
      announcementRecords.push({
        _id: seedId(announcementId + index),
        courseId: course._id,
        authorId: teacher._id,
        ...announcement,
        createdAt,
        updatedAt: createdAt,
      });
    });
  }

  await replaceSeedRecords(database, "practiceQuizzes", quizRecords, session);
  await replaceSeedRecords(database, "practiceQuizQuestions", quizQuestionRecords, session);
  await replaceSeedRecords(database, "practiceQuizOptions", quizOptionRecords, session);
  await replaceSeedRecords(database, "practiceQuizAttempts", practiceAttemptRecords, session);
  await replaceSeedRecords(database, "practiceQuizAnswers", practiceAnswerRecords, session);
  await replaceSeedRecords(database, "courseAnnouncements", announcementRecords, session);
}
