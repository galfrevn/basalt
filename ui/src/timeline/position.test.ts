import { expect, test } from "bun:test";
import { positionOffset, restoredTop } from "./position";

test("a partially visible row keeps its offset within the feed", () => {
  expect(positionOffset(435, 100, "translateY(300px)")).toBe(35);
});

test("a restored row uses its saved offset and the feed header", () => {
  expect(restoredTop(100, "translateY(300px)", 35)).toBe(435);
});
