import { describe, expect, test } from "bun:test";
import { trendAfter } from "./trends";

describe("trends", () => {
  test("the j key moves down the list and stops at its end", () => {
    expect(trendAfter("j", 0, 8)).toBe(1);
    expect(trendAfter("j", 7, 8)).toBe(7);
  });

  test("the k key moves up the list and stops at its top", () => {
    expect(trendAfter("k", 3, 8)).toBe(2);
    expect(trendAfter("k", 0, 8)).toBe(0);
  });

  test("another key or an empty list moves nothing", () => {
    expect(trendAfter("x", 2, 8)).toBeNull();
    expect(trendAfter("j", 0, 0)).toBeNull();
  });
});
