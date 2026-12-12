export function mediaPosition(position: number, offset: number, length: number): number {
  return Math.max(0, Math.min(length - 1, position + offset));
}
