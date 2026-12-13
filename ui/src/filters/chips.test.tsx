import { expect, test } from "bun:test";
import { renderToStaticMarkup } from "react-dom/server";
import { ChipEditor, withWord, withoutWord } from "./chips";

test("a word is kept in lower case without its surrounding space", () => {
  expect(withWord([], "  Crypto ")).toEqual(["crypto"]);
});

test("a word already in the list and an empty one leave the list alone", () => {
  const words = ["crypto"];
  expect(withWord(words, "CRYPTO")).toBe(words);
  expect(withWord(words, "   ")).toBe(words);
});

test("removing a word drops only that word", () => {
  expect(withoutWord(["crypto", "airdrop"], "crypto")).toEqual(["airdrop"]);
});

test("every word is shown with a way to remove it and a way to add another", () => {
  const markup = renderToStaticMarkup(
    <ChipEditor label="Word list" words={["crypto", "airdrop"]} onChange={() => {}} />,
  );
  expect(markup).toContain('aria-label="Word list"');
  expect(markup).toContain('aria-label="Remove crypto"');
  expect(markup).toContain('aria-label="Remove airdrop"');
  expect(markup).toContain("Add a word");
});
