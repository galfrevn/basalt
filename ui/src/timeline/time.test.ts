import { expect, test } from "bun:test";
import { relativeTime } from "./time";

test("dates use compact relative time and include the year when needed", () => {
  const now = new Date("2026-03-05T12:00:00Z");
  expect(relativeTime("2026-03-05T11:59:45Z", now)).toBe("now");
  expect(relativeTime("2026-03-05T11:55:00Z", now)).toBe("5m");
  expect(relativeTime("2026-03-05T09:00:00Z", now)).toBe("3h");
  expect(relativeTime("2026-03-03T12:00:00Z", now)).toBe("2d");
  expect(relativeTime("2026-02-04T12:00:00Z", now)).toBe("Feb 4");
  expect(relativeTime("2024-03-04T12:00:00Z", now)).toBe("Mar 4, 2024");
});
