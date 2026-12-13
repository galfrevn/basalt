import type { Width } from "@basalt/sdk";

export const avatarSize = {
  regular: 36,
  row: 40,
  account: 26,
  notice: 22,
  muted: 24,
  small: 20,
  compact: 28,
  preview: 32,
  person: 30,
  profile: 88,
  hovercard: 56,
};

export const thumbnailSize = 48;

export const hovercardWidth = 300;

export const previewThumbnailSize = 112;

export const columnWidth: Record<Width, number> = {
  comfortable: 600,
  wide: 720,
};

export function widestPane(): number {
  return typeof screen === "undefined" ? columnWidth.wide : screen.width;
}

export const mediaTallHeight = 510;

export const mediaRatio = 16 / 9;

export const bannerRatio = 3;

export const previewRatio = 1.91;
