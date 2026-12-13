const day = 24 * 60 * 60 * 1000;

export function mutedSince(mutedAt: string | null, now: Date = new Date()): string {
  if (mutedAt === null) return "Muted";
  const moment = new Date(mutedAt);
  if (isNaN(moment.getTime())) return "Muted";
  const days = Math.max(0, Math.floor((now.getTime() - moment.getTime()) / day));
  if (days === 0) return "Muted today";
  if (days === 1) return "Muted yesterday";
  if (days < 7) return `Muted ${days} days ago`;
  if (days < 14) return "Muted last week";
  if (days < 28) return `Muted ${Math.floor(days / 7)} weeks ago`;
  if (days < 60) return "Muted last month";
  if (days < 365) return `Muted ${Math.floor(days / 30)} months ago`;
  return "Muted over a year ago";
}
