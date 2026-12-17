import type { ClientSession, Db } from "mongodb";

import { practiceQuestionsForSubject } from "@/server/seed/seed-fixtures";
import { seedId, utcDate } from "@/server/seed/seed-ids";
import { replaceSeedRecords } from "@/server/seed/seed-persistence";
import type { DemoCourse, DemoDataset } from "@/server/seed/seed-types";

export async function seedDemoAcademics(
  database: Db,
  dataset: DemoDataset,
  now: Date,
  session: ClientSession,
): Promise<void> {
  const schoolNow = new Date(now.getTime() + 7 * 60 * 60 * 1000);
  const startYear =
    schoolNow.getUTCMonth() < 6 ? schoolNow.getUTCFullYear() - 1 : schoolNow.getUTCFullYear();
  dataset.academicYear = {
    _id: seedId(100),
    name: `${startYear}/${startYear + 1}`,
    startsOn: utcDate(startYear, 6, 1),
    endsOn: utcDate(startYear + 1, 5, 30),
  };
  await replaceSeedRecords(
    database,
    "academicYears",
    [
      {
        ...dataset.academicYear,
        status: "active",
        createdAt: now,
        updatedAt: now,
      },
    ],
    session,
  );

  dataset.classes = [
    { _id: seedId(101), name: "XII RPL 1", gradeLevel: 12 },
    { _id: seedId(102), name: "XII RPL 2", gradeLevel: 12 },
    { _id: seedId(103), name: "XII TKJ 1", gradeLevel: 12 },
    { _id: seedId(104), name: "XI RPL 1", gradeLevel: 11 },
    { _id: seedId(105), name: "XI TKJ 1", gradeLevel: 11 },
  ];
  await replaceSeedRecords(
    database,
    "classGroups",
    dataset.classes.map((classGroup) => ({
      ...classGroup,
      academicYearId: dataset.academicYear._id,
      createdAt: now,
      updatedAt: now,
    })),
    session,
  );

  dataset.subjects = [
    { _id: seedId(110), code: "PWEB", name: "Pemrograman Web" },
    { _id: seedId(111), code: "MTK", name: "Matematika" },
    { _id: seedId(112), code: "BIN", name: "Bahasa Indonesia" },
    { _id: seedId(113), code: "BD", name: "Basis Data" },
    { _id: seedId(114), code: "BING", name: "Bahasa Inggris" },
  ];
  await replaceSeedRecords(
    database,
    "subjects",
    dataset.subjects.map((subject) => ({
      ...subject,
      createdAt: now,
      updatedAt: now,
    })),
    session,
  );

  const courses: DemoCourse[] = [];
  for (let classIndex = 0; classIndex < dataset.classes.length; classIndex += 1) {
    const classGroup = dataset.classes[classIndex];
    if (!classGroup) continue;
    const students = dataset.students.filter((student) => student.classIndex === classIndex);
    if (students.length < 5) {
      throw new Error(`The local demo seed needs five students in ${classGroup.name}.`);
    }

    for (let subjectOffset = 0; subjectOffset < 2; subjectOffset += 1) {
      const subjectIndex = (classIndex + subjectOffset) % dataset.subjects.length;
      const subject = dataset.subjects[subjectIndex];
      const teacher = dataset.teachers[(classIndex + subjectOffset) % dataset.teachers.length];
      if (!subject || !teacher) {
        throw new Error("The local demo seed is missing a subject or teacher.");
      }
      const index = courses.length;
      const id = seedId(120 + index);
      const name = `${subject.name} - ${classGroup.name}`;
      courses.push({
        index,
        _id: id,
        name,
        classGroup,
        subject,
        teachers: [teacher],
        students,
        questions: practiceQuestionsForSubject(subject.code),
        materials: [],
        assignments: [],
      });
    }
  }
  dataset.courses = courses;
  await replaceSeedRecords(
    database,
    "courses",
    courses.map((course) => ({
      _id: course._id,
      academicYearId: dataset.academicYear._id,
      classGroupId: course.classGroup._id,
      subjectId: course.subject._id,
      name: course.name,
      status: "active",
      createdAt: now,
      updatedAt: now,
    })),
    session,
  );
  await replaceSeedRecords(
    database,
    "courseTeachers",
    courses.flatMap((course) =>
      course.teachers.map((teacher, teacherIndex) => ({
        _id: seedId(5_000 + course.index * 10 + teacherIndex),
        courseId: course._id,
        teacherId: teacher._id,
        assignedAt: now,
      })),
    ),
    session,
  );
  await replaceSeedRecords(
    database,
    "courseStudents",
    courses.flatMap((course) =>
      course.students.map((student) => ({
        _id: seedId(6_000 + course.index * 10 + student.classNumber),
        courseId: course._id,
        studentId: student._id,
        enrolledAt: now,
      })),
    ),
    session,
  );
}
