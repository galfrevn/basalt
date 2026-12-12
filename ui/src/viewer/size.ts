import type { Media } from "@basalt/sdk";

export function fullSize(item: Media): number {
  return Math.max(item.width, item.height) || Math.max(window.innerWidth, window.innerHeight);
}
