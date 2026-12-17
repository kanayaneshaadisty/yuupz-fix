import { hashPassword } from "better-auth/crypto";
import { ObjectId, type ClientSession, type Db, type Document } from "mongodb";

import { DEMO_PASSWORD, DEMO_USERS } from "@/server/seed/seed-fixtures";
import { seedId } from "@/server/seed/seed-ids";
import type { DemoDataset, DemoStudent, DemoUser } from "@/server/seed/seed-types";

function demoEmail(identifier: string): string {
  return `${identifier}@accounts.yuupz.invalid`;
}

function toObjectId(value: unknown): ObjectId {
  if (value instanceof ObjectId) return value;
  if (typeof value === "string" && ObjectId.isValid(value)) return new ObjectId(value);
  throw new Error("A seeded account has an invalid MongoDB identifier.");
}

export async function seedDemoUsers(
  database: Db,
  now: Date,
  session: ClientSession,
): Promise<DemoDataset> {
  const users = database.collection<Document>("user");
  const accounts = database.collection<Document>("account");
  const passwordHash = await hashPassword(DEMO_PASSWORD);
  const identities = new Map<number, DemoUser>();

  for (const definition of DEMO_USERS) {
    const id = seedId(definition.suffix);
    const email = demoEmail(definition.identifier);
    let user = await users.findOne({ _id: id }, { session });
    if (!user) {
      user = {
        _id: id,
        name: definition.fullName,
        email,
        emailVerified: false,
        createdAt: now,
        updatedAt: now,
        username: definition.identifier,
        role: definition.role,
        status: "active",
        mustChangePassword: false,
      };
      await users.insertOne(user, { session });
    }

    const userId = toObjectId(user._id);
    const credentialAccount = await accounts.findOne(
      { userId, providerId: "credential" },
      { session },
    );
    if (!credentialAccount) {
      await accounts.insertOne(
        {
          _id: seedId(100_000 + definition.suffix),
          accountId: userId.toHexString(),
          providerId: "credential",
          userId,
          password: passwordHash,
          createdAt: now,
          updatedAt: now,
        },
        { session },
      );
    }

    identities.set(definition.suffix, {
      _id: userId,
      identifier: typeof user.username === "string" ? user.username : definition.identifier,
      fullName: typeof user.name === "string" ? user.name : definition.fullName,
      role: definition.role,
    });
  }

  const getUser = (suffix: number): DemoUser => {
    const user = identities.get(suffix);
    if (!user) throw new Error(`Seeded account ${suffix} was not available.`);
    return user;
  };
  const teachers = DEMO_USERS.filter((definition) => definition.role === "teacher").map(
    (definition) => getUser(definition.suffix),
  );
  const students = DEMO_USERS.filter((definition) => definition.role === "student").map(
    (definition): DemoStudent => {
      if (
        typeof definition.classIndex !== "number" ||
        typeof definition.classNumber !== "number"
      ) {
        throw new Error(`Seeded student ${definition.identifier} has no class assignment.`);
      }
      return {
        ...getUser(definition.suffix),
        classIndex: definition.classIndex,
        classNumber: definition.classNumber,
      };
    },
  );
  if (!teachers.length || !students.length) {
    throw new Error("The local demo seed needs at least one teacher and student.");
  }
  return {
    admin: getUser(1),
    users: [...identities.values()],
    teachers,
    students,
    academicYear: { _id: seedId(100), name: "", startsOn: now, endsOn: now },
    classes: [],
    subjects: [],
    courses: [],
  };
}

export async function ensureDemoUserIndexes(database: Db): Promise<void> {
  const users = database.collection<Document>("user");
  await users.createIndex(
    { username: 1 },
    {
      unique: true,
      name: "user_username_uidx",
      partialFilterExpression: { username: { $gte: "" } },
    },
  );
  await users.createIndex({ email: 1 }, { unique: true, name: "user_email_uidx" });
}
