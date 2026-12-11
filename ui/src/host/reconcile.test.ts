import { describe, expect, test } from "bun:test";

import { reconcile } from "./reconcile";

describe("reconcile", () => {
  test("an equal value keeps every previous reference", () => {
    const previous = { feed: { entries: [{ identifier: "first", text: "one" }] }, theme: "light" };
    const next = structuredClone(previous);
    expect(reconcile(previous, next)).toBe(previous);
  });

  test("a change keeps the references of the parts that did not change", () => {
    const previous = {
      feed: { entries: [{ identifier: "first" }, { identifier: "second" }] },
      layout: { width: "comfortable" },
    };
    const next = { ...structuredClone(previous), layout: { width: "wide" } };
    const merged = reconcile(previous, next);
    expect(merged).not.toBe(previous);
    expect(merged.feed).toBe(previous.feed);
    expect(merged.layout).toEqual({ width: "wide" });
  });

  test("entries keep their references when new ones arrive above them", () => {
    const previous = [{ identifier: "first" }, { identifier: "second" }];
    const next = [{ identifier: "zero" }, ...structuredClone(previous)];
    const merged = reconcile(previous, next);
    expect(merged).toEqual(next);
    expect(merged[1]).toBe(previous[0]);
    expect(merged[2]).toBe(previous[1]);
  });

  test("a removed key counts as a change", () => {
    const previous: Record<string, number> = { first: 1, second: 2 };
    const merged = reconcile(previous, { first: 1 });
    expect(merged).toEqual({ first: 1 });
    expect(merged).not.toBe(previous);
  });
});
