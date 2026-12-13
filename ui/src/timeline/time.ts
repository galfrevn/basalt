const dayOfYear = new Intl.DateTimeFormat("en-US", { month: "short", day: "numeric" });
const dayWithYear = new Intl.DateTimeFormat("en-US", {
  month: "short",
  day: "numeric",
  year: "numeric",
});
const clock = new Intl.DateTimeFormat("en-US", { hour: "numeric", minute: "2-digit" });
const monthAndYearFormat = new Intl.DateTimeFormat("en-US", { month: "long", year: "numeric" });
const weekday = new Intl.DateTimeFormat("en-US", {
  weekday: "long",
  month: "long",
  day: "numeric",
});
const weekdayWithYear = new Intl.DateTimeFormat("en-US", {
  weekday: "long",
  month: "long",
  day: "numeric",
  year: "numeric",
});

function isValidDate(date: Date): boolean {
  return !isNaN(date.getTime());
}

export function relativeTime(value: string, now: Date = new Date()): string {
  const date = new Date(value);
  if (!isValidDate(date)) return "";
  const seconds = Math.max(0, Math.floor((now.getTime() - date.getTime()) / 1000));
  if (seconds < 60) return "now";
  if (seconds < 3600) return `${Math.floor(seconds / 60)}m`;
  if (seconds < 86400) return `${Math.floor(seconds / 3600)}h`;
  if (seconds < 172800) return "1d";
  return (date.getFullYear() === now.getFullYear() ? dayOfYear : dayWithYear).format(date);
}

export function freshnessTime(seconds: number | null, now: Date = new Date()): string {
  if (seconds === null) return "";
  const elapsed = Math.max(0, Math.floor(now.getTime() / 1000) - seconds);
  if (elapsed < 60) return "just now";
  if (elapsed < 3600) return `${Math.floor(elapsed / 60)}m ago`;
  return `${Math.floor(elapsed / 3600)}h ago`;
}

const spans = [
  { size: 86400, singular: "day", plural: "days" },
  { size: 3600, singular: "hour", plural: "hours" },
  { size: 60, singular: "minute", plural: "minutes" },
] as const;

export function remainingTime(value: string, now: Date = new Date()): string {
  const date = new Date(value);
  if (!isValidDate(date)) return "";
  const seconds = Math.floor((date.getTime() - now.getTime()) / 1000);
  if (seconds < 60) return "";
  const span = spans.find((candidate) => seconds >= candidate.size) ?? spans[2];
  const count = Math.floor(seconds / span.size);
  return `${count} ${count === 1 ? span.singular : span.plural} left`;
}

export function fullTime(value: string): string {
  const date = new Date(value);
  if (!isValidDate(date)) return "";
  return `${clock.format(date)} · ${dayWithYear.format(date)}`;
}

function isSameDay(first: Date, second: Date): boolean {
  return (
    first.getFullYear() === second.getFullYear() &&
    first.getMonth() === second.getMonth() &&
    first.getDate() === second.getDate()
  );
}

export function isSameLocalDay(first: string, second: string): boolean {
  return isSameDay(new Date(first), new Date(second));
}

export function dayLabel(value: string, now: Date = new Date()): string {
  const date = new Date(value);
  if (!isValidDate(date)) return "";
  if (isSameDay(date, now)) return "Today";
  if (isSameDay(date, new Date(now.getFullYear(), now.getMonth(), now.getDate() - 1)))
    return "Yesterday";
  return (date.getFullYear() === now.getFullYear() ? weekday : weekdayWithYear).format(date);
}

export function clockTime(value: string): string {
  const date = new Date(value);
  return isValidDate(date) ? clock.format(date) : "";
}

export function laterTime(from: string, to: string): string {
  const start = new Date(from);
  const end = new Date(to);
  if (!isValidDate(start) || !isValidDate(end)) return "";
  const seconds = Math.max(0, Math.floor((end.getTime() - start.getTime()) / 1000));
  if (seconds < 60) return "moments later";
  if (seconds < 3600) return `${Math.floor(seconds / 60)}m later`;
  if (seconds < 86400) return `${Math.floor(seconds / 3600)}h later`;
  return `${Math.floor(seconds / 86400)}d later`;
}

export function monthAndYear(value: string): string {
  return monthAndYearFormat.format(new Date(value));
}

const calendarDay = new Intl.DateTimeFormat("en-US", {
  month: "short",
  day: "numeric",
  year: "numeric",
  timeZone: "UTC",
});

export function readingTime(minutes: number): string {
  return `${minutes} min read`;
}

export function calendarDate(value: string): string {
  const date = new Date(`${value}T00:00:00Z`);
  return isValidDate(date) ? calendarDay.format(date) : "";
}
