import type { ObjectId } from "mongodb";

export type CourseDocument = { _id: ObjectId; name: string; status: string };
