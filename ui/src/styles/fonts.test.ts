import { expect, test } from "bun:test";
import { fontFamily } from "./fonts";

test("built in fonts use their own font tokens", () => {
  expect(fontFamily("system", "body")).toBe("var(--font-choice-system)");
  expect(fontFamily("serif", "body")).toBe("var(--font-choice-serif)");
  expect(fontFamily("mono", "code")).toBe("var(--font-choice-mono)");
});

test("an installed family is quoted and falls back to the system font of its purpose", () => {
  expect(fontFamily("Iowan Old Style", "body")).toBe(
    '"Iowan Old Style", var(--font-choice-system)',
  );
  expect(fontFamily("Menlo", "code")).toBe('"Menlo", var(--font-choice-mono)');
});

test("quotes in a family name stay inside one quoted family", () => {
  expect(fontFamily('Odd" , serif', "body")).toBe('"Odd\\" , serif", var(--font-choice-system)');
});
