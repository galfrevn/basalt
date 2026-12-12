import { beforeEach, expect, test } from "bun:test";
import { isFirstPostReported, reportFirstPost } from "./startup";

beforeEach(() => {
  performance.clearMarks();
  performance.clearMeasures();
});

test("the first painted post is reported to the core once", async () => {
  let reports = 0;
  const transport = {
    painted: async () => {
      reports += 1;
    },
  };
  expect(isFirstPostReported()).toBe(false);
  reportFirstPost(transport);
  reportFirstPost(transport);
  await Promise.resolve();
  expect(reports).toBe(1);
  expect(isFirstPostReported()).toBe(true);
});

test("a preview start mark measures the time to the first painted post", () => {
  performance.mark("preview-start", { startTime: 0 });
  reportFirstPost({ painted: async () => {} });
  expect(performance.getEntriesByName("preview-startup")).toHaveLength(1);
});

test("a failed report does not escape", async () => {
  reportFirstPost({ painted: () => Promise.reject(new Error("unavailable")) });
  await Promise.resolve();
  expect(isFirstPostReported()).toBe(true);
});
