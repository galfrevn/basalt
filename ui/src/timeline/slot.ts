import { mediaRatio, mediaTallHeight } from "@/styles/images";

export interface Box {
  width: number;
  height: number;
}

function hasSize(box: Box): boolean {
  return box.width > 0 && box.height > 0;
}

export function singleRatio(media: Box): number {
  return hasSize(media) ? Math.min(media.width / media.height, mediaRatio) : mediaRatio;
}

export function coverLength(slot: Box, media: Box): number {
  if (!hasSize(media)) return Math.max(slot.width, slot.height);
  const scale = Math.max(slot.width / media.width, slot.height / media.height);
  return Math.ceil(Math.max(media.width, media.height) * scale);
}

export function mediaSlot(count: number, position: number, width: number, media: Box): Box {
  if (count === 1) return { width, height: Math.min(width / singleRatio(media), mediaTallHeight) };
  const height = width / mediaRatio;
  const isFullHeight = count === 2 || (count === 3 && position === 0);
  return { width: width / 2, height: isFullHeight ? height : height / 2 };
}

const visibleLimit = 4;

export function sizedMedia<Item extends Box>(
  media: readonly Item[],
  width: number,
): { item: Item; size: number }[] {
  const visible = media.slice(0, visibleLimit);
  return visible.map((item, position) => ({
    item,
    size: coverLength(mediaSlot(visible.length, position, width, item), item),
  }));
}
