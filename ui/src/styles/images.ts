import type { Width } from "@basalt/sdk";

export const avatarSize = {
  regular: 40,
  small: 20,
  compact: 28,
  preview: 32,
  profile: 134,
  hovercard: 56,
};

export const thumbnailSize = 48;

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
