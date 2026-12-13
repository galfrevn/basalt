import type { FindMatch } from "@basalt/sdk";
import { expect, test } from "bun:test";

import { marksOf, pieces } from "./marks";
import type { FindView } from "./state";

function view(matches: readonly FindMatch[], position: number): FindView {
  return {
    isOpen: true,
    query: "cold",
    loaded: 2,
    matches,
    byEntry: new Map(matches.map((match) => [match.entry, match])),
    position,
  };
}

const found: FindMatch = {
  entry: "a",
  ranges: [{ start: 4, end: 8 }],
  quoted: [{ start: 0, end: 4 }],
};

test("a range cuts the text into the words around it", () => {
  expect(pieces("Our cold start", found.ranges, 0)).toEqual([
    { text: "Our ", isMarked: false },
    { text: "cold", isMarked: true },
    { text: " start", isMarked: false },
  ]);
});

test("a fragment keeps only the part of a range that falls inside it", () => {
  expect(pieces("start", found.ranges, 6)).toEqual([
    { text: "st", isMarked: true },
    { text: "art", isMarked: false },
  ]);
  expect(pieces("Our ", found.ranges, 0)).toEqual([{ text: "Our ", isMarked: false }]);
});

test("text with no range of its own stays in one piece", () => {
  expect(pieces("Our cold start", [], 0)).toEqual([{ text: "Our cold start", isMarked: false }]);
});

test("only the match the reader stands on is the current one", () => {
  const other: FindMatch = { entry: "b", ranges: [{ start: 0, end: 4 }], quoted: [] };
  const marks = marksOf(view([found, other], 1), "a");
  expect(marks.text.isCurrent).toBe(false);
  expect(marks.text.ranges).toEqual(found.ranges);
  expect(marks.quoted.ranges).toEqual(found.quoted);
  expect(marksOf(view([found, other], 1), "b").text.isCurrent).toBe(true);
});

test("a post with no match and a closed bar are both left unmarked", () => {
  expect(marksOf(view([found], 0), "unknown").text.ranges).toEqual([]);
  expect(marksOf({ ...view([found], 0), isOpen: false }, "a").text.ranges).toEqual([]);
});
