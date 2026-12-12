import { expect, test } from "bun:test";
import { mediaPosition } from "./position";

test("media navigation stays within the post's media", () => {
  expect(mediaPosition(0, -1, 4)).toBe(0);
  expect(mediaPosition(0, 1, 4)).toBe(1);
  expect(mediaPosition(3, 1, 4)).toBe(3);
});
