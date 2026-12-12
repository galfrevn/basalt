import { expect, test } from "bun:test";
import { fontFamily } from "./fonts";

test("built in fonts use their own font tokens", () => {
  expect(fontFamily("jakarta", "body")).toBe("var(--font-choice-jakarta)");
  expect(fontFamily("jetbrains", "code")).toBe("var(--font-choice-jetbrains)");
  expect(fontFamily("system", "body")).toBe("var(--font-choice-system)");
  expect(fontFamily("serif", "body")).toBe("var(--font-choice-serif)");
  expect(fontFamily("mono", "code")).toBe("var(--font-choice-mono)");
});

test("an installed family is quoted and falls back to the bundled font of its purpose", () => {
  expect(fontFamily("Iowan Old Style", "body")).toBe(
    '"Iowan Old Style", var(--font-choice-jakarta)',
  );
  expect(fontFamily("Menlo", "code")).toBe('"Menlo", var(--font-choice-jetbrains)');
});

test("quotes in a family name stay inside one quoted family", () => {
  expect(fontFamily('Odd" , serif', "body")).toBe('"Odd\\" , serif", var(--font-choice-jakarta)');
});
