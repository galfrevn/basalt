import { expect, test } from "bun:test";
import { boundedPan } from "./pan";

test("panning stops at the image edges and centers an image smaller than the stage", () => {
  expect(boundedPan({ horizontal: 600, vertical: -600 }, 1200, 200, 800, 400)).toEqual({
    horizontal: 200,
    vertical: 0,
  });
  expect(boundedPan({ horizontal: -600, vertical: 600 }, 1200, 1000, 800, 400)).toEqual({
    horizontal: -200,
    vertical: 300,
  });
});
