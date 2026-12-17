import { ObjectId } from "mongodb";

/** Stable ObjectIds keep every seeded relationship intact across restarts. */
export function seedId(suffix: number): ObjectId {
  if (!Number.isSafeInteger(suffix) || suffix < 0) {
    throw new Error("Seed IDs must be non-negative safe integers.");
  }

  return new ObjectId(suffix.toString(16).padStart(24, "0"));
}

export function addDays(date: Date, days: number): Date {
  const result = new Date(date);
  result.setUTCDate(result.getUTCDate() + days);
  return result;
}

export function addMonths(date: Date, months: number): Date {
  const result = new Date(date);
  result.setUTCMonth(result.getUTCMonth() + months);
  return result;
}

export function truncateToMinute(date: Date): Date {
  return new Date(Math.floor(date.getTime() / 60_000) * 60_000);
}

export function utcDate(year: number, monthIndex: number, day: number): Date {
  return new Date(Date.UTC(year, monthIndex, day));
}
