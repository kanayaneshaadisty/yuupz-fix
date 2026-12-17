import { expect, type Browser, type BrowserContext, type Page } from "@playwright/test";
import { randomUUID } from "node:crypto";

import type { Role } from "../src/domain/identity/roles";
import { DEMO_PASSWORD, DEMO_USERS } from "../src/server/seed/seed-fixtures";

export const BASE_URL = process.env.PLAYWRIGHT_BASE_URL ?? "http://localhost:3100";

export const CORE_ROLE_FIXTURES = (["admin", "teacher", "student"] as const).map((role) => {
  const user = DEMO_USERS.find((candidate) => candidate.role === role);
  if (!user) throw new Error(`The E2E seed is missing the ${role} account.`);
  return { role, identifier: user.identifier };
});

export const FOUNDATION_ROLE_FIXTURES = (["headmaster", "curriculum_coordinator"] as const).map(
  (role) => {
    const user = DEMO_USERS.find((candidate) => candidate.role === role);
    if (!user) throw new Error("The E2E seed is missing the " + role + " account.");
    return { role, identifier: user.identifier };
  },
);

export const SEEDED_STUDENT_NAMES = DEMO_USERS.filter((user) => user.role === "student").map(
  (user) => user.fullName,
);
export const SEEDED_STUDENT_IDENTIFIERS = DEMO_USERS.filter(
  (user) => user.role === "student",
).map((user) => user.identifier);

export function demoUserFor(role: Role) {
  const user = DEMO_USERS.find((candidate) => candidate.role === role);
  if (!user) throw new Error(`The E2E seed is missing the ${role} account.`);
  return user;
}

export function demoIdentifierFor(role: Role): string {
  return demoUserFor(role).identifier;
}

export function demoFullNameFor(role: Role): string {
  return demoUserFor(role).fullName;
}

export async function signIn(page: Page, identifier: string): Promise<void> {
  await page.goto("/login");
  await page.waitForLoadState("networkidle");
  await page.getByLabel("NIS, NIP, atau username").fill(identifier);
  await page.getByLabel("Kata sandi", { exact: true }).fill(DEMO_PASSWORD);
  await page.getByRole("button", { name: "Masuk ke Yuupz" }).click();
  // `next dev` compiles /dashboard on the first sign-in, which can take longer than the
  // default assertion timeout on a cold cache.
  await expect(page).toHaveURL(/\/dashboard$/, { timeout: 45_000 });
}

export async function signInAsRole(page: Page, role: Role): Promise<void> {
  await signIn(page, demoIdentifierFor(role));
}

export async function signedInContext(
  browser: Browser,
  role: Role,
): Promise<{ context: BrowserContext; page: Page }> {
  const context = await browser.newContext({ baseURL: BASE_URL });
  const page = await context.newPage();
  await signInAsRole(page, role);
  return { context, page };
}

export async function sharedCourseId(
  teacherContext: BrowserContext,
  studentContext: BrowserContext,
): Promise<string> {
  const [teacherResponse, studentResponse] = await Promise.all([
    teacherContext.request.get("/api/courses?per_page=100"),
    studentContext.request.get("/api/courses?per_page=100"),
  ]);
  expect(teacherResponse.status()).toBe(200);
  expect(studentResponse.status()).toBe(200);

  const teacherCourses = (await teacherResponse.json()).data as { id: string }[];
  const studentCourses = (await studentResponse.json()).data as { id: string }[];
  const studentCourseIds = new Set(studentCourses.map((course) => course.id));
  const courseId = teacherCourses.find((course) => studentCourseIds.has(course.id))?.id;
  if (!courseId)
    throw new Error("The E2E seed has no course shared by its teacher and student.");
  return courseId;
}

export function uniqueE2eLabel(prefix: string): string {
  return `${prefix} ${Date.now()}-${randomUUID().slice(0, 8)}`;
}
