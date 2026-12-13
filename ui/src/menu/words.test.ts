import { expect, test } from "bun:test";

import { candidateWords } from "./words";

test("the words of a post are offered once each, without punctuation or short words", () => {
  expect(candidateWords("Cold start, cold start: we cut it to 380ms!", [])).toEqual([
    "cold",
    "start",
    "cut",
    "380ms",
  ]);
});

test("a word already in the list is not offered again", () => {
  expect(candidateWords("Another giveaway thread", ["Giveaway"])).toEqual(["another", "thread"]);
});
