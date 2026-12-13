import { expect, test } from "bun:test";

import { hintLabels } from "./labels";

const actions = ["action", "action", "action", "action"] as const;

test("each row takes a letter of the home row and its actions take the others", () => {
  expect(hintLabels(0, actions)).toEqual(["as", "ad", "af", "ag"]);
  expect(hintLabels(1, actions)).toEqual(["sa", "sd", "sf", "sg"]);
  expect(hintLabels(2, actions)).toEqual(["da", "ds", "df", "dg"]);
});

test("a link of the second row is reached with j", () => {
  expect(hintLabels(1, [...actions, "link"])).toEqual(["sa", "sd", "sf", "sg", "sj"]);
});

test("a row past the home row labels nothing", () => {
  expect(hintLabels(9, actions)).toEqual([null, null, null, null]);
});

test("targets beyond the letters of a row stay unlabeled", () => {
  expect(hintLabels(0, [...actions, "action", "action"])).toEqual([
    "as",
    "ad",
    "af",
    "ag",
    null,
    null,
  ]);
});
