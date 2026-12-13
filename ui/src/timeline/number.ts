const groups = new Intl.NumberFormat("en-US");

export function wholeNumber(value: number): string {
  return groups.format(value);
}

const units = [
  { size: 1_000_000_000, suffix: "B" },
  { size: 1_000_000, suffix: "M" },
  { size: 1_000, suffix: "K" },
] as const;

export function compactNumber(value: number): string {
  const unit = units.find((candidate) => value >= candidate.size);
  if (!unit) return String(Math.floor(value));
  const tenths = Math.floor(value / (unit.size / 10));
  const shown = tenths < 100 ? tenths / 10 : Math.floor(tenths / 10);
  return `${shown}${unit.suffix}`;
}
