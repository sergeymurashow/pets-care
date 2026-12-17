import assert from "node:assert/strict";
import test from "node:test";
import { nextDate } from "../app/schedule.ts";

for (const [unit, interval, start, from, expected, end = null] of [
  ["once", 1, "2027-01-01", "2026-12-31", "2027-01-01"],
  ["once", 1, "2027-01-01", "2027-01-02", null],
  ["day", 3, "2027-01-01", "2027-01-03", "2027-01-04", "2027-01-04"],
  ["day", 3, "2027-01-01", "2027-01-05", null, "2027-01-06"],
  ["week", 2, "2027-01-01", "2027-01-02", "2027-01-15"],
  ["month", 1, "2027-01-31", "2027-02-01", "2027-02-28"],
  ["month", 1, "2027-01-31", "2027-03-01", "2027-03-31"],
  ["year", 1, "2024-02-29", "2025-01-01", "2025-02-28"],
  ["year", 1, "2024-02-29", "2028-01-01", "2028-02-29"],
]) {
  test(unit + " from " + from, () =>
    assert.equal(nextDate({ unit, interval, start, end }, from), expected),
  );
}
