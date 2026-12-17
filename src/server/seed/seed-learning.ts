import type { ClientSession, Db, Document } from "mongodb";

import { addDays, seedId } from "@/server/seed/seed-ids";

function submissionId(courseIndex: number, assignmentKind: number, studentPosition: number) {
  return seedId(12_000 + courseIndex * 100 + assignmentKind * 10 + studentPosition);
}
import { replaceSeedRecords } from "@/server/seed/seed-persistence";
import type { DemoCourse, DemoMaterial } from "@/server/seed/seed-types";

const GRADED_FEEDBACK =
  "Contoh dan alasan sudah tersusun baik. Periksa kembali ketelitian langkah sebelum mengumpulkan tugas berikutnya.";

export async function seedDemoLearning(
  database: Db,
  courses: DemoCourse[],
  now: Date,
  session: ClientSession,
): Promise<void> {
  const materialRecords: Document[] = [];
  const progressRecords: Document[] = [];
  const assignmentRecords: Document[] = [];
  const submissionRecords: Document[] = [];

  for (const course of courses) {
    const materialDefinitions = demoMaterials(course.subject.name);
    course.materials = materialDefinitions.map((definition, index) => {
      const suffix = 1_000 + course.index * 10 + index;
      const publishedAt =
        definition.status === "published" ? addDays(now, -(16 - index * 2)) : null;
      const material: DemoMaterial = { _id: seedId(suffix), status: definition.status };
      materialRecords.push({
        _id: material._id,
        courseId: course._id,
        authorId: course.teachers[0]._id,
        title: definition.title,
        description: definition.description,
        content: definition.content,
        position: index + 1,
        status: definition.status,
        publishedAt,
        createdAt: now,
        updatedAt: now,
      });

      if (material.status === "published") {
        course.students.forEach((student) => {
          if (!materialCompleted(course.index, student.classNumber, index)) return;
          const daysAgo = 1 + ((course.index + student.classNumber * 2 + index * 3) % 13);
          const sequence =
            (course.index * materialDefinitions.length + index) * 5 + student.classNumber;
          progressRecords.push({
            _id: seedId(30_000 + sequence),
            materialId: material._id,
            studentId: student._id,
            completedAt: addDays(now, -daysAgo),
          });
        });
      }

      return material;
    });

    const assignments = demoAssignments(course, now);
    course.assignments = assignments.map((assignment, index) => {
      const id = seedId(1_100 + course.index * 10 + index);
      assignmentRecords.push({
        _id: id,
        courseId: course._id,
        authorId: course.teachers[0]._id,
        title: assignment.title,
        instructions: assignment.instructions,
        dueAt: assignment.dueAt,
        maxScore: 100,
        status: assignment.status,
        publishedAt: assignment.publishedAt,
        createdAt: now,
        updatedAt: now,
      });

      if (index !== 3) {
        course.students.forEach((student) => {
          const status = submissionStatus(index, student.classNumber);
          if (!status) return;

          const submittedAt = submissionTime(course.index, index, student.classNumber, now);
          const score =
            course.index === 0 && index === 1 && student.classNumber === 0
              ? 0
              : 58 + ((student.classNumber * 7 + course.index * 11 + index * 5) % 41);
          const graded = status === "graded" || status === "returned";
          const gradedAt = graded ? addHours(submittedAt, 2 + (student.classNumber % 5)) : null;
          submissionRecords.push({
            _id: submissionId(course.index, index, student.classNumber),
            assignmentId: id,
            studentId: student._id,
            content: submissionContent(course.subject.name, index, student.fullName),
            attachmentUrl: "",
            status,
            score: graded ? score : null,
            feedback: graded ? GRADED_FEEDBACK : "",
            submittedAt,
            gradedAt,
            gradedBy: graded ? course.teachers[0]._id : null,
            createdAt: now,
            updatedAt: now,
          });
        });
      }

      return { _id: id };
    });
  }

  await replaceSeedRecords(database, "courseMaterials", materialRecords, session);
  await replaceSeedRecords(database, "materialProgress", progressRecords, session);
  await replaceSeedRecords(database, "assignments", assignmentRecords, session);
  await replaceSeedRecords(database, "assignmentSubmissions", submissionRecords, session);
}

function demoMaterials(subject: string) {
  return [
    {
      title: `Konsep Dasar ${subject}`,
      description: "Tujuan pembelajaran, istilah kunci, dan gambaran materi.",
      content: `Materi ini memperkenalkan konsep inti ${subject}. Mulailah dengan memahami istilah penting, hubungan antar konsep, lalu catat contoh yang paling dekat dengan kegiatan sehari-hari.`,
      status: "published" as const,
    },
    {
      title: `Contoh dan Pembahasan ${subject}`,
      description: "Contoh langkah demi langkah untuk menerapkan konsep.",
      content: `Gunakan contoh pada bagian ini untuk melihat bagaimana konsep ${subject} diterapkan. Periksa setiap langkah, alasan pemilihannya, dan cara memeriksa kembali hasil akhir.`,
      status: "published" as const,
    },
    {
      title: `Latihan Mandiri ${subject}`,
      description: "Pertanyaan refleksi dan latihan sebelum asesmen.",
      content: `Coba kerjakan latihan ${subject} secara mandiri. Jelaskan alasan di balik jawabanmu, tandai bagian yang belum dipahami, kemudian bandingkan dengan catatan pembelajaran.`,
      status: "published" as const,
    },
    {
      title: `Rangkuman ${subject}`,
      description: "Poin penting untuk meninjau kembali pembelajaran.",
      content: `Gunakan rangkuman ${subject} ini untuk meninjau istilah, langkah, dan contoh penting sebelum melanjutkan ke materi berikutnya.`,
      status: "published" as const,
    },
    {
      title: `Studi Kasus ${subject}`,
      description: "Bahan pengayaan berbasis situasi yang dekat dengan praktik.",
      content: `Amati situasi pada studi kasus ${subject} ini. Tentukan konsep yang relevan, jelaskan pilihanmu, dan catat pertanyaan yang masih perlu dibahas di kelas.`,
      status: "published" as const,
    },
    {
      title: `Pengayaan ${subject}`,
      description: "Draf materi lanjutan yang sedang disiapkan pengajar.",
      content: `Catatan pengayaan ${subject} ini masih disiapkan oleh pengajar dan belum tersedia untuk siswa.`,
      status: "draft" as const,
    },
    {
      title: `Panduan Praktik ${subject}`,
      description: "Draf panduan praktik yang belum dipublikasikan.",
      content: `Panduan praktik ${subject} ini masih disiapkan oleh pengajar dan belum tersedia untuk siswa.`,
      status: "draft" as const,
    },
    {
      title: `Referensi Lanjutan ${subject}`,
      description: "Draf referensi tambahan untuk sesi berikutnya.",
      content: `Referensi lanjutan ${subject} masih ditinjau oleh pengajar sebelum dibagikan.`,
      status: "draft" as const,
    },
  ];
}

function materialCompleted(
  courseIndex: number,
  studentPosition: number,
  materialIndex: number,
): boolean {
  return (courseIndex + studentPosition + materialIndex) % 4 !== 0;
}

function demoAssignments(course: DemoCourse, now: Date) {
  const subject = course.subject.name;
  return [
    {
      title: `Proyek Penerapan ${subject}`,
      instructions: `Susun sebuah hasil kerja singkat yang menerapkan konsep ${subject}. Sertakan tujuan, langkah yang dilakukan, dan alasan pemilihan pendekatan.`,
      status: "published",
      dueAt: addDays(now, 7),
      publishedAt: addDays(now, -14),
    },
    {
      title: `Refleksi Pembelajaran ${subject}`,
      instructions: `Tuliskan rangkuman konsep ${subject} yang sudah dikuasai dan satu hal yang ingin kamu pelajari lebih lanjut.`,
      status: "closed",
      dueAt: addDays(now, -7),
      publishedAt: addDays(now, -20),
    },
    {
      title: `Tugas Penguatan ${subject}`,
      instructions: `Jawab pertanyaan penguatan ${subject} dengan menyertakan proses berpikir dan contoh pendukung.`,
      status: "published",
      dueAt: addDays(now, -3),
      publishedAt: addDays(now, -12),
    },
    {
      title: `Rencana Presentasi ${subject}`,
      instructions: `Draf arahan presentasi untuk membagikan temuan belajar terkait ${subject}.`,
      status: "draft",
      dueAt: addDays(now, 14),
      publishedAt: null,
    },
    {
      title: `Latihan Terapan ${subject}`,
      instructions: `Terapkan satu konsep ${subject} pada contoh sederhana. Tuliskan hasil dan pemeriksaan yang kamu lakukan sebelum mengumpulkan.`,
      status: "published",
      dueAt: addDays(now, 1),
      publishedAt: addDays(now, -2),
    },
  ];
}

function submissionStatus(kind: number, studentPosition: number): string {
  const statuses = [
    ["submitted", "graded", "returned", "submitted", ""],
    ["graded", "graded", "returned", "", "graded"],
    ["submitted", "", "graded", "returned", "submitted"],
    ["", "submitted", "", "graded", "returned"],
    ["", "", "submitted", "graded", "returned"],
  ];
  const row = statuses[kind];
  return row?.[studentPosition % row.length] ?? "";
}

function submissionTime(
  courseIndex: number,
  kind: number,
  studentPosition: number,
  now: Date,
): Date {
  let daysAgo = 1 + ((courseIndex + studentPosition * 2) % 12);
  if (kind === 1) daysAgo = 8 + ((courseIndex + studentPosition) % 8);
  if (kind === 2) daysAgo = 4 + ((courseIndex + studentPosition) % 8);
  return addHours(addDays(now, -daysAgo), (studentPosition + courseIndex) % 8);
}

function submissionContent(subject: string, kind: number, studentName: string): string {
  const work = [
    `Saya menyusun contoh penerapan ${subject}, menjelaskan tujuan tiap langkah, lalu memeriksa kembali hasilnya dengan kriteria yang diberikan.`,
    `Bagian ${subject} yang paling saya pahami adalah hubungan antara konsep dan contoh. Saya akan berlatih lagi pada langkah yang masih perlu ketelitian.`,
    `Saya membandingkan dua cara menyelesaikan latihan ${subject} dan menuliskan alasan mengapa cara yang dipilih lebih sesuai.`,
    `Saya merangkum materi ${subject}, menuliskan contoh yang mendukung, dan mencatat bagian yang ingin saya tanyakan saat diskusi.`,
    `Saya menerapkan ${subject} pada latihan singkat, memeriksa kembali hasilnya, lalu menyertakan alasan untuk langkah yang saya pilih.`,
  ];
  return `Catatan belajar ${studentName}: ${work[kind] ?? ""}`;
}

function addHours(date: Date, hours: number): Date {
  return new Date(date.getTime() + hours * 60 * 60 * 1_000);
}
