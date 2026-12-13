import { expect, test } from "bun:test";
import { mutedSince } from "./since";

const now = new Date("2026-03-20T12:00:00Z");

function at(days: number): string {
  return new Date(now.getTime() - days * 24 * 60 * 60 * 1000).toISOString();
}

test("an account muted without a remembered day says only that it is muted", () => {
  expect(mutedSince(null, now)).toBe("Muted");
  expect(mutedSince("not a day", now)).toBe("Muted");
});

test("the day an account was muted reads as plain time passed", () => {
  expect(mutedSince(at(0), now)).toBe("Muted today");
  expect(mutedSince(at(1), now)).toBe("Muted yesterday");
  expect(mutedSince(at(3), now)).toBe("Muted 3 days ago");
  expect(mutedSince(at(9), now)).toBe("Muted last week");
  expect(mutedSince(at(20), now)).toBe("Muted 2 weeks ago");
  expect(mutedSince(at(40), now)).toBe("Muted last month");
  expect(mutedSince(at(120), now)).toBe("Muted 4 months ago");
  expect(mutedSince(at(500), now)).toBe("Muted over a year ago");
});
