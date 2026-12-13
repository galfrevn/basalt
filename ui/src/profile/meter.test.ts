import { expect, test } from "bun:test";
import { percentileOf, summarize } from "./meter";

const intervals = [8.3, 8.4, 8.2, 25.1, 8.3, 16.9, 8.1, 8.3, 8.4, 8.2];

test("a frame interval summary counts the frames that missed each budget", () => {
  const statistics = summarize(intervals, []);
  expect(statistics.frames).toBe(10);
  expect(statistics.overShortBudget).toBe(4);
  expect(statistics.overLongBudget).toBe(2);
  expect(statistics.longestMilliseconds).toBe(25.1);
});

test("a frame interval summary reports the median and the slow tail", () => {
  const statistics = summarize(intervals, []);
  expect(statistics.medianMilliseconds).toBe(8.3);
  expect(statistics.percentile95Milliseconds).toBe(25.1);
  expect(statistics.percentile99Milliseconds).toBe(25.1);
});

test("a summary of no frames reports zeroes instead of failing", () => {
  const statistics = summarize([], []);
  expect(statistics.frames).toBe(0);
  expect(statistics.medianMilliseconds).toBe(0);
  expect(statistics.longestMilliseconds).toBe(0);
  expect(statistics.longestTaskMilliseconds).toBe(0);
});

test("long tasks are counted beside the frames with the longest of them", () => {
  const statistics = summarize(intervals, [62.5, 140.25]);
  expect(statistics.longTasks).toBe(2);
  expect(statistics.longestTaskMilliseconds).toBe(140.25);
});

test("a percentile of a sorted run picks the value at or above the fraction", () => {
  const sorted = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10];
  expect(percentileOf(sorted, 0.5)).toBe(5);
  expect(percentileOf(sorted, 0.95)).toBe(10);
  expect(percentileOf(sorted, 0)).toBe(1);
  expect(percentileOf([], 0.5)).toBe(0);
});
