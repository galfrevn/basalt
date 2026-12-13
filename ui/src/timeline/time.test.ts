import { beforeAll, expect, test } from "bun:test";
import {
  clockTime,
  dayLabel,
  freshnessTime,
  fullTime,
  isSameLocalDay,
  laterTime,
  monthAndYear,
  relativeTime,
} from "./time";

beforeAll(() => {
  process.env.TZ = "UTC";
});

test("recent posts use compact relative time, a day old reads 1d and older ones their date", () => {
  const now = new Date("2026-03-05T12:00:00Z");
  expect(relativeTime("2026-03-05T11:59:45Z", now)).toBe("now");
  expect(relativeTime("2026-03-05T11:55:00Z", now)).toBe("5m");
  expect(relativeTime("2026-03-05T09:00:00Z", now)).toBe("3h");
  expect(relativeTime("2026-03-04T12:00:00Z", now)).toBe("1d");
  expect(relativeTime("2026-03-03T12:00:01Z", now)).toBe("1d");
  expect(relativeTime("2026-03-03T12:00:00Z", now)).toBe("Mar 3");
  expect(relativeTime("2026-02-04T12:00:00Z", now)).toBe("Feb 4");
  expect(relativeTime("2024-03-04T12:00:00Z", now)).toBe("Mar 4, 2024");
});

test("a post from the future reads as now", () => {
  const now = new Date("2026-03-05T12:00:00Z");
  expect(relativeTime("2026-03-05T12:00:30Z", now)).toBe("now");
});

test("the full time names the clock time and the whole date", () => {
  expect(fullTime("2026-03-05T15:45:00Z")).toBe("3:45 PM · Mar 5, 2026");
  expect(fullTime("2024-11-20T09:05:00Z")).toBe("9:05 AM · Nov 20, 2024");
});

test("the join date reads as its month and year", () => {
  expect(monthAndYear("2018-10-10T20:19:24Z")).toBe("October 2018");
  expect(monthAndYear("2024-01-01T00:00:00Z")).toBe("January 2024");
});

test("an empty or unparseable date returns an empty label", () => {
  expect(relativeTime("")).toBe("");
  expect(relativeTime("not a date")).toBe("");
  expect(fullTime("")).toBe("");
  expect(fullTime("garbage")).toBe("");
});

test("history days read as today, yesterday or their weekday and date", () => {
  const now = new Date("2026-03-05T12:00:00Z");
  expect(dayLabel("2026-03-05T00:30:00Z", now)).toBe("Today");
  expect(dayLabel("2026-03-04T23:59:00Z", now)).toBe("Yesterday");
  expect(dayLabel("2026-03-01T08:00:00Z", now)).toBe("Sunday, March 1");
  expect(dayLabel("2025-12-31T08:00:00Z", now)).toBe("Wednesday, December 31, 2025");
  expect(dayLabel("not a date", now)).toBe("");
});

test("visits on the same local day share a day and show their clock time", () => {
  expect(isSameLocalDay("2026-03-05T00:30:00Z", "2026-03-05T23:30:00Z")).toBe(true);
  expect(isSameLocalDay("2026-03-04T23:59:00Z", "2026-03-05T00:00:00Z")).toBe(false);
  expect(clockTime("2026-03-05T15:45:00Z")).toBe("3:45 PM");
  expect(clockTime("not a date")).toBe("");
});

test("a reply reads how long after the post it came", () => {
  const post = "2026-03-05T12:00:00Z";
  expect(laterTime(post, "2026-03-05T12:00:40Z")).toBe("moments later");
  expect(laterTime(post, "2026-03-05T12:25:00Z")).toBe("25m later");
  expect(laterTime(post, "2026-03-05T15:10:00Z")).toBe("3h later");
  expect(laterTime(post, "2026-03-07T13:00:00Z")).toBe("2d later");
  expect(laterTime(post, "garbage")).toBe("");
});

function epochSeconds(value: string): number {
  return Math.floor(new Date(value).getTime() / 1000);
}

test("a list says how long ago it arrived, and says nothing without a moment", () => {
  const now = new Date("2026-03-05T12:00:00Z");
  expect(freshnessTime(epochSeconds("2026-03-05T11:59:30Z"), now)).toBe("just now");
  expect(freshnessTime(epochSeconds("2026-03-05T11:05:00Z"), now)).toBe("55m ago");
  expect(freshnessTime(epochSeconds("2026-03-05T09:30:00Z"), now)).toBe("2h ago");
  expect(freshnessTime(epochSeconds("2026-03-05T12:30:00Z"), now)).toBe("just now");
  expect(freshnessTime(null, now)).toBe("");
});
