import assert from "node:assert/strict";
import test from "node:test";

import { wibDate, wibTime } from "../src/features/learning/lib/calendar-format.ts";

test("calendar dates display the correct Indonesia western time day", () => {
  assert.equal(wibDate("2026-11-30T17:00:00.000Z"), "2026-12-01");
  assert.equal(wibDate("invalid"), "");
});

test("calendar event time is formatted in WIB", () => {
  assert.equal(wibTime("2026-12-01T02:05:00.000Z"), "09.05");
  assert.equal(wibTime("invalid"), "--.--");
});
