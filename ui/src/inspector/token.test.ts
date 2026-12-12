import { expect, test } from "bun:test";

import { tokenize } from "./token";

test("json tokens distinguish keys strings numbers and literals", () => {
  expect(tokenize('{"name":"a\\"b","value":-1.5e+2,"active":true,"empty":null}')).toEqual([
    { kind: "punctuation", text: "{" },
    { kind: "key", text: '"name"' },
    { kind: "punctuation", text: ":" },
    { kind: "string", text: '"a\\"b"' },
    { kind: "punctuation", text: "," },
    { kind: "key", text: '"value"' },
    { kind: "punctuation", text: ":" },
    { kind: "number", text: "-1.5e+2" },
    { kind: "punctuation", text: "," },
    { kind: "key", text: '"active"' },
    { kind: "punctuation", text: ":" },
    { kind: "literal", text: "true" },
    { kind: "punctuation", text: "," },
    { kind: "key", text: '"empty"' },
    { kind: "punctuation", text: ":" },
    { kind: "literal", text: "null" },
    { kind: "punctuation", text: "}" },
  ]);
});

test("json tokens preserve whitespace and arrays", () => {
  const input = '[\n  "one", false\n]';
  expect(
    tokenize(input)
      .map((token) => token.text)
      .join(""),
  ).toBe(input);
});
