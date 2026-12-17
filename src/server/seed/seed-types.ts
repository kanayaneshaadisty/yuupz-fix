import type { ObjectId } from "mongodb";

import type { Role } from "@/domain/identity/roles";
import type { DemoQuestionDefinition } from "@/server/seed/seed-fixtures";

export interface DemoUser {
  _id: ObjectId;
  identifier: string;
  fullName: string;
  role: Role;
}

export interface DemoStudent extends DemoUser {
  classIndex: number;
  classNumber: number;
}

export interface DemoClass {
  _id: ObjectId;
  name: string;
  gradeLevel: number;
}

export interface DemoSubject {
  _id: ObjectId;
  code: string;
  name: string;
}

export interface DemoMaterial {
  _id: ObjectId;
  status: "draft" | "published";
}

export interface DemoAssignment {
  _id: ObjectId;
}

export interface DemoCourse {
  index: number;
  _id: ObjectId;
  name: string;
  classGroup: DemoClass;
  subject: DemoSubject;
  teachers: DemoUser[];
  students: DemoStudent[];
  questions: DemoQuestionDefinition[];
  materials: DemoMaterial[];
  assignments: DemoAssignment[];
}

export interface DemoDataset {
  admin: DemoUser;
  users: DemoUser[];
  teachers: DemoUser[];
  students: DemoStudent[];
  academicYear: { _id: ObjectId; name: string; startsOn: Date; endsOn: Date };
  classes: DemoClass[];
  subjects: DemoSubject[];
  courses: DemoCourse[];
}
