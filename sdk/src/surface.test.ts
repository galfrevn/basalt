import { expect, test } from "bun:test";
import type { Surface } from "./model";
import { isSameSurface, surfaceKey, surfaceTabs } from "./surface";

function mentionsFrom(handle: string): Surface {
  return { kind: "notifications", tab: "mentions", mentions: { kind: "author", handle } };
}

test("the mentions of two people are two surfaces", () => {
  expect(surfaceKey(mentionsFrom("first"))).not.toBe(surfaceKey(mentionsFrom("second")));
  expect(isSameSurface(mentionsFrom("first"), mentionsFrom("first"))).toBeTrue();
  expect(isSameSurface(mentionsFrom("first"), mentionsFrom("second"))).toBeFalse();
});

test("choosing a notifications tab leaves the mentions of one person behind", () => {
  expect(surfaceTabs(mentionsFrom("first"))).toEqual([
    { kind: "notifications", tab: "all", mentions: { kind: "everyone" } },
    { kind: "notifications", tab: "mentions", mentions: { kind: "everyone" } },
  ]);
});
