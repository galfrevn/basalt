import { expect, test } from "bun:test";
import { coverLength, mediaSlot } from "./slot";

const landscape = { width: 1600, height: 900 };
const portrait = { width: 900, height: 1600 };

function requested(count: number, position: number, media: { width: number; height: number }) {
  return coverLength(mediaSlot(count, position, 600, media), media);
}

test("a single landscape photo is requested at the column width", () => {
  expect(requested(1, 0, landscape)).toBe(600);
});

test("a single tall photo is cropped to the tall limit and requested at the length that covers it", () => {
  expect(mediaSlot(1, 0, 600, { width: 1080, height: 1920 })).toEqual({ width: 600, height: 510 });
  expect(requested(1, 0, { width: 1080, height: 1920 })).toBe(1067);
});

test("a photo in a grid is requested at the length that covers its cell", () => {
  expect(requested(2, 1, landscape)).toBe(600);
  expect(requested(4, 3, landscape)).toBe(300);
  expect(requested(4, 3, portrait)).toBe(534);
  expect(requested(3, 0, landscape)).toBe(600);
  expect(requested(3, 2, landscape)).toBe(300);
});

test("an image without known dimensions is requested at the longer side of its slot", () => {
  expect(coverLength({ width: 48, height: 48 }, { width: 0, height: 0 })).toBe(48);
  expect(coverLength({ width: 600, height: 200 }, { width: 0, height: 0 })).toBe(600);
});
