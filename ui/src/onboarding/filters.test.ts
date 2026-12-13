import type { FilterPreview } from "@basalt/sdk";
import { expect, test } from "bun:test";
import { hiddenByChosenRules } from "./filters";

const preview: FilterPreview = {
  examined: 200,
  total: 67,
  counts: [
    { rule: "ads", count: 41 },
    { rule: "bait", count: 17 },
    { rule: "words", count: 9 },
  ],
};

test("the dry run counts only the rules the reader turned on", () => {
  expect(hiddenByChosenRules(preview, ["ads"])).toBe(41);
  expect(hiddenByChosenRules(preview, ["ads", "words"])).toBe(50);
});

test("every rule chosen hides as many posts as the dry run reports", () => {
  expect(hiddenByChosenRules(preview, ["ads", "bait", "words"])).toBe(preview.total);
});

test("no rule chosen hides nothing", () => {
  expect(hiddenByChosenRules(preview, [])).toBe(0);
});
