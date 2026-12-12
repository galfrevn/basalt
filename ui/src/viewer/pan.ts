export function boundedPan(
  pan: { horizontal: number; vertical: number },
  width: number,
  height: number,
  stageWidth: number,
  stageHeight: number,
): { horizontal: number; vertical: number } {
  const horizontal = Math.max(0, (width - stageWidth) / 2);
  const vertical = Math.max(0, (height - stageHeight) / 2);
  return {
    horizontal: horizontal === 0 ? 0 : Math.max(-horizontal, Math.min(horizontal, pan.horizontal)),
    vertical: vertical === 0 ? 0 : Math.max(-vertical, Math.min(vertical, pan.vertical)),
  };
}
