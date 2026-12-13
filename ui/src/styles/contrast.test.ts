import { expect, test } from "bun:test";

const stylesheet = await Bun.file(`${import.meta.dir}/globals.css`).text();
const readingRatio = 4.5;
const chromeRatio = 3;
const readingSurfaces = ["surface"];
const chromeSurfaces = [
  "background",
  "surface-raised",
  "surface-muted",
  "row-hover",
  "row-selected",
];
const darkFamily = ':root:is([data-theme="dark"], [data-theme="dim"], [data-theme="midnight"])';
const themes: Record<string, readonly string[]> = {
  light: [":root"],
  dark: [":root", darkFamily],
  dim: [":root", darkFamily, ':root[data-theme="dim"]'],
  midnight: [":root", darkFamily, ':root[data-theme="midnight"]'],
  paper: [":root", ':root[data-theme="paper"]'],
  slate: [":root", ':root[data-theme="slate"]'],
};

function declarations(selector: string): Record<string, string> {
  const start = stylesheet.indexOf(`\n${selector} {`);
  if (start < 0) throw new Error(`The stylesheet has no ${selector} rule`);
  const body = stylesheet.slice(stylesheet.indexOf("{", start) + 1, stylesheet.indexOf("}", start));
  return Object.fromEntries(
    body
      .split(";")
      .map((declaration) => declaration.trim())
      .filter((declaration) => declaration.startsWith("--"))
      .map((declaration) => {
        const colon = declaration.indexOf(":");
        return [declaration.slice(2, colon).trim(), declaration.slice(colon + 1).trim()];
      }),
  );
}

function resolve(tokens: Record<string, string>, name: string): string {
  const value = tokens[name];
  if (value === undefined) throw new Error(`The token ${name} is not defined`);
  const reference = /^var\(--([\w-]+)\)$/.exec(value)?.[1];
  return reference === undefined ? value : resolve(tokens, reference);
}

function luminance(color: string): number {
  if (!/^#[0-9a-f]{6}$/i.test(color)) throw new Error(`${color} is not a six digit hex color`);
  const [red = 0, green = 0, blue = 0] = [1, 3, 5].map((offset) => {
    const channel = Number.parseInt(color.slice(offset, offset + 2), 16) / 255;
    return channel <= 0.04045 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * red + 0.7152 * green + 0.0722 * blue;
}

function contrast(first: string, second: string): number {
  const [lighter, darker] = [luminance(first), luminance(second)].toSorted(
    (left, right) => right - left,
  );
  return ((lighter ?? 0) + 0.05) / ((darker ?? 0) + 0.05);
}

function failures(
  tokens: Record<string, string>,
  text: string,
  surfaces: readonly string[],
  minimum: number,
) {
  return surfaces
    .map((surface) => ({
      text,
      surface,
      ratio: Number(contrast(resolve(tokens, text), resolve(tokens, surface)).toFixed(2)),
    }))
    .filter(({ ratio }) => ratio < minimum);
}

for (const [theme, selectors] of Object.entries(themes)) {
  const tokens = () => Object.assign({}, ...selectors.map(declarations));

  test(`post text and nav text are readable on every ${theme} surface`, () => {
    const palette = tokens();
    const surfaces = [...readingSurfaces, ...chromeSurfaces];
    expect([
      ...failures(palette, "foreground", surfaces, readingRatio),
      ...failures(palette, "text-secondary", surfaces, readingRatio),
    ]).toEqual([]);
  });

  test(`muted text is readable on every ${theme} reading surface`, () => {
    expect(failures(tokens(), "text-muted", readingSurfaces, readingRatio)).toEqual([]);
  });

  test(`muted labels stay legible on every ${theme} chrome surface`, () => {
    expect(failures(tokens(), "text-muted", chromeSurfaces, chromeRatio)).toEqual([]);
  });
}
