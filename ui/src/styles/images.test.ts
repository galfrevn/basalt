import { expect, test } from "bun:test";
import {
  avatarSize,
  bannerRatio,
  columnWidth,
  hovercardWidth,
  mediaRatio,
  mediaTallHeight,
  previewRatio,
  previewThumbnailSize,
  thumbnailSize,
  widestPane,
} from "./images";

const stylesheet = await Bun.file(`${import.meta.dir}/globals.css`).text();

function token(name: string, scope = ""): string {
  const start = scope ? stylesheet.indexOf(`\n${scope} {`) : 0;
  const match = new RegExp(`--${name}:\\s*([^;]+);`).exec(stylesheet.slice(start));
  if (!match?.[1]) throw new Error(`The stylesheet has no --${name} token`);
  return match[1].trim();
}

function pixels(name: string, scope = ""): number {
  return Number.parseFloat(token(name, scope));
}

function ratio(name: string): number {
  const [width, height] = token(name).split("/").map(Number.parseFloat);
  return (width ?? 0) / (height ?? 1);
}

test("requested avatar sizes match the avatar tokens they render at", () => {
  expect(avatarSize.regular).toBe(pixels("spacing-avatar"));
  expect(avatarSize.account).toBe(pixels("spacing-avatar-account"));
  expect(avatarSize.notice).toBe(pixels("spacing-avatar-notice"));
  expect(avatarSize.small).toBe(pixels("spacing-avatar-small"));
  expect(avatarSize.compact).toBe(pixels("spacing-avatar-compact"));
  expect(avatarSize.preview).toBe(pixels("spacing-avatar-preview"));
  expect(avatarSize.profile).toBe(pixels("spacing-avatar-profile"));
  expect(avatarSize.hovercard).toBe(pixels("spacing-avatar-hovercard"));
});

test("requested media slots match the layout tokens they render in", () => {
  expect(thumbnailSize).toBe(pixels("spacing-thumbnail"));
  expect(mediaTallHeight).toBe(pixels("spacing-media-tall"));
  expect(mediaRatio).toBe(ratio("aspect-media"));
  expect(bannerRatio).toBe(ratio("aspect-banner"));
  expect(previewRatio).toBe(ratio("aspect-preview"));
  expect(previewThumbnailSize).toBe(pixels("spacing-preview-thumbnail"));
  expect(hovercardWidth).toBe(pixels("hovercard-width", ":root"));
  expect(columnWidth.comfortable).toBe(pixels("column-width", ":root"));
  expect(columnWidth.wide).toBe(pixels("column-width", '[data-width="wide"]'));
});

test("a banner spans the pane, so it is requested at the width of the screen", () => {
  const descriptor = Object.getOwnPropertyDescriptor(globalThis, "screen");
  Object.defineProperty(globalThis, "screen", { configurable: true, value: { width: 1728 } });
  try {
    expect(widestPane()).toBe(1728);
  } finally {
    if (descriptor) Object.defineProperty(globalThis, "screen", descriptor);
    else Reflect.deleteProperty(globalThis, "screen");
  }
});
