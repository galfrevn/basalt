import { expect, test } from "bun:test";
import { videoLength } from "./grid";

test("a video shorter than a minute reads as zero minutes and its seconds", () => {
  expect(videoLength(9)).toBe("0:09");
  expect(videoLength(42)).toBe("0:42");
});

test("a video of minutes reads as minutes and padded seconds", () => {
  expect(videoLength(130)).toBe("2:10");
  expect(videoLength(600)).toBe("10:00");
});

test("a video of an hour or more reads as hours, padded minutes and seconds", () => {
  expect(videoLength(3600)).toBe("1:00:00");
  expect(videoLength(3725)).toBe("1:02:05");
});
