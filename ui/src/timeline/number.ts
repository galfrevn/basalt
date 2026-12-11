const formatter = new Intl.NumberFormat("en-US", { notation: "compact", maximumFractionDigits: 1 });

export function compactNumber(value: number): string {
  return formatter.format(value);
}
