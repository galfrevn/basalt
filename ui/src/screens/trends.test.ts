import { describe, expect, test } from "bun:test";
import { trendAfter, trendsFreshness } from "./trends";

describe("trends", () => {
  test("a list that just arrived says so", () => {
    expect(trendsFreshness(0)).toBe("Updated just now");
    expect(trendsFreshness(59)).toBe("Updated just now");
  });

  test("a list older than a minute says how many minutes ago it arrived", () => {
    expect(trendsFreshness(60)).toBe("Updated 1m ago");
    expect(trendsFreshness(3599)).toBe("Updated 59m ago");
  });

  test("a list older than an hour says how many hours ago it arrived", () => {
    expect(trendsFreshness(3600)).toBe("Updated 1h ago");
    expect(trendsFreshness(9000)).toBe("Updated 2h ago");
  });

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
