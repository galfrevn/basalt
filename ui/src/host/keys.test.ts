import { describe, expect, test } from "bun:test";

import { chordOf, parseKeys } from "./keys";

const plain = { metaKey: false, ctrlKey: false, altKey: false, shiftKey: false };

describe("parseKeys", () => {
  test("a single letter is its own chord", () => {
    expect(parseKeys("j")).toBe("j");
  });

  test("modifiers are case insensitive, take aliases and follow one order", () => {
    expect(parseKeys("shift+mod+k")).toBe("mod+shift+k");
    expect(parseKeys("Cmd+k")).toBe("mod+k");
    expect(parseKeys("option+ctrl+x")).toBe("ctrl+alt+x");
  });

  test("named keys take their aliases", () => {
    expect(parseKeys("Enter")).toBe("enter");
    expect(parseKeys("return")).toBe("enter");
    expect(parseKeys("esc")).toBe("escape");
    expect(parseKeys("ArrowDown")).toBe("down");
    expect(parseKeys("mod+plus")).toBe("mod++");
  });

  test("a symbol keeps the shift it is typed with", () => {
    expect(parseKeys("?")).toBe("?");
    expect(() => parseKeys("shift+?")).toThrow("already includes shift");
  });

  test("a digit keeps the shift it is written with", () => {
    expect(parseKeys("ctrl+shift+2")).toBe("ctrl+shift+2");
    expect(parseKeys("ctrl+2")).toBe("ctrl+2");
  });

  test("an uppercase letter asks for an explicit shift", () => {
    expect(() => parseKeys("J")).toThrow('write "shift+j" or "j"');
  });

  test("malformed key strings are rejected", () => {
    expect(() => parseKeys("")).toThrow("a key is missing");
    expect(() => parseKeys("mod+")).toThrow("a key is missing");
    expect(() => parseKeys("hyper+k")).toThrow('"hyper" is not a modifier');
    expect(() => parseKeys("mod+cmd+k")).toThrow("written twice");
    expect(() => parseKeys("launch")).toThrow('"launch" is not a key');
  });
});

describe("chordOf", () => {
  test("the period key matches the period shortcut", () => {
    expect(chordOf({ ...plain, key: ".", code: "Period" })).toBe(parseKeys("."));
  });
  test("a shifted letter reads as shift and the lowercase letter", () => {
    expect(chordOf({ ...plain, key: "J", shiftKey: true })).toBe("shift+j");
  });

  test("a shifted digit matches the digit the key carries, not the symbol it types", () => {
    expect(chordOf({ ...plain, key: "@", code: "Digit2", ctrlKey: true, shiftKey: true })).toBe(
      parseKeys("ctrl+shift+2"),
    );
    expect(chordOf({ ...plain, key: "2", code: "Digit2", ctrlKey: true })).toBe(
      parseKeys("ctrl+2"),
    );
  });

  test("a symbol typed with shift matches the symbol alone", () => {
    expect(chordOf({ ...plain, key: "?", shiftKey: true })).toBe(parseKeys("?"));
  });

  test("command reads as mod", () => {
    expect(chordOf({ ...plain, key: "k", metaKey: true })).toBe(parseKeys("mod+k"));
  });

  test("option combinations match the physical letter", () => {
    expect(chordOf({ ...plain, key: "∆", code: "KeyJ", altKey: true })).toBe(parseKeys("alt+j"));
  });

  test("space and named keys match their written names", () => {
    expect(chordOf({ ...plain, key: " " })).toBe(parseKeys("space"));
    expect(chordOf({ ...plain, key: "Enter" })).toBe(parseKeys("Enter"));
  });

  test("a modifier pressed alone is not a chord", () => {
    expect(chordOf({ ...plain, key: "Shift", shiftKey: true })).toBeUndefined();
  });
});
