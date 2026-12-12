import { beforeAll, expect, test } from "bun:test";
import type { Entry, Visit } from "@basalt/sdk";
import { dayHeading } from "./visit";

beforeAll(() => {
  process.env.TZ = "UTC";
});

const author = {
  identifier: "mara",
  name: "Mara",
  handle: "mara",
  avatar: null,
  isVerified: false,
};

function visit(visitedAt: string, value: Visit = { kind: "search", query: "calm" }): Entry {
  return {
    kind: "visit",
    identifier: visitedAt,
    visitedAt,
    surface: { kind: "search", query: "calm", tab: "top" },
    visit: value,
  };
}

test("a visit starts a new day only when the visit above it is from another day", () => {
  const now = new Date("2026-03-05T18:00:00Z");
  expect(dayHeading(undefined, "2026-03-05T12:00:00Z", now)).toBe("Today");
  expect(dayHeading(visit("2026-03-05T12:00:00Z"), "2026-03-05T09:00:00Z", now)).toBeNull();
  expect(dayHeading(visit("2026-03-05T00:10:00Z"), "2026-03-04T23:50:00Z", now)).toBe("Yesterday");
  expect(
    dayHeading(
      visit("2026-03-04T08:00:00Z", { kind: "profile", author }),
      "2026-03-01T08:00:00Z",
      now,
    ),
  ).toBe("Sunday, March 1");
});
