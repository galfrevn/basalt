import type { HomeTab } from "@basalt/sdk";

const hourOfDay = new Intl.DateTimeFormat("en-US", { hour: "numeric" });
const dayOfYear = new Intl.DateTimeFormat("en-US", { month: "long", day: "numeric" });
const dayWithYear = new Intl.DateTimeFormat("en-US", {
  month: "long",
  day: "numeric",
  year: "numeric",
});

const tabNames: Readonly<Record<HomeTab, string>> = {
  forYou: "For you",
  following: "Following",
};

const leads: Readonly<Record<HomeTab, string>> = {
  forYou: "Everything your feed had",
  following: "Everything from the people you follow",
};

const minutesPerHour = 60;

export function tabName(tab: HomeTab): string {
  return tabNames[tab];
}

export function readingTime(minutes: number): string {
  const hours = Math.floor(minutes / minutesPerHour);
  const rest = minutes % minutesPerHour;
  return hours > 0 ? `${hours}h ${rest}m` : `${rest}m`;
}

function isSameDay(first: Date, second: Date): boolean {
  return (
    first.getFullYear() === second.getFullYear() &&
    first.getMonth() === second.getMonth() &&
    first.getDate() === second.getDate()
  );
}

function dayBefore(now: Date): Date {
  return new Date(now.getFullYear(), now.getMonth(), now.getDate() - 1);
}

export function sinceMoment(value: string, now: Date = new Date()): string {
  const moment = new Date(value);
  if (isNaN(moment.getTime())) return "your last visit";
  const hour = hourOfDay.format(moment);
  if (isSameDay(moment, now)) return `today at ${hour}`;
  if (isSameDay(moment, dayBefore(now))) return `yesterday at ${hour}`;
  const day = moment.getFullYear() === now.getFullYear() ? dayOfYear : dayWithYear;
  return `${day.format(moment)} at ${hour}`;
}

export function caughtUpSentence(tab: HomeTab, since: string, now: Date = new Date()): string {
  return `${leads[tab]} since ${sinceMoment(since, now)}. Older posts are still below if you want them.`;
}
