import { expect, test } from "bun:test";
import { positionOffset } from "./position";

test("a partially visible row keeps its offset within the feed", () => {
  expect(positionOffset(335, "translateY(300px)")).toBe(35);
});
