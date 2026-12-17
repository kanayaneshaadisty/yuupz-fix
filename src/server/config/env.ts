import "server-only";

import { z } from "zod";

const mongoEnvSchema = z.object({
  MONGODB_URI: z
    .string()
    .trim()
    .min(1)
    .refine(
      (value) => value.startsWith("mongodb://") || value.startsWith("mongodb+srv://"),
      "must be a MongoDB connection string",
    ),
  MONGODB_DB: z.string().trim().min(1),
});

const authEnvSchema = z.object({
  BETTER_AUTH_SECRET: z
    .string()
    .min(32)
    .refine(
      (value) => !value.startsWith("replace-this-"),
      "must be replaced with a private secret",
    ),
  BETTER_AUTH_URL: z.string().url().default("http://localhost:3000"),
});

function readEnv<T extends z.ZodType>(schema: T, values: Record<string, unknown>) {
  const result = schema.safeParse(values);

  if (!result.success) {
    const invalidKeys = result.error.issues
      .map((issue) => issue.path.join("."))
      .filter(Boolean);

    throw new Error(`Invalid server environment: ${invalidKeys.join(", ")}`);
  }

  return result.data as z.infer<T>;
}

export function getMongoEnv() {
  return readEnv(mongoEnvSchema, {
    MONGODB_URI: process.env.MONGODB_URI,
    MONGODB_DB: process.env.MONGODB_DB,
  });
}

export function getAuthEnv() {
  return readEnv(authEnvSchema, {
    BETTER_AUTH_SECRET: process.env.BETTER_AUTH_SECRET,
    BETTER_AUTH_URL: process.env.BETTER_AUTH_URL,
  });
}
