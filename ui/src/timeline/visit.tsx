import type { Entry, Visit, VisitEntry } from "@basalt/sdk";
import { BookOpen, MessageCircle, Search, UserRound } from "lucide-react";
import { memo } from "react";
import { useHost } from "@/host/context";
import { classes } from "@/styles/classes";
import { stroke } from "@/styles/icons";
import { plainText } from "./text";
import { clockTime, dayLabel, isSameLocalDay } from "./time";

export function dayHeading(
  previous: Entry | undefined,
  visitedAt: string,
  now?: Date,
): string | null {
  if (previous?.kind === "visit" && isSameLocalDay(previous.visitedAt, visitedAt)) return null;
  return dayLabel(visitedAt, now);
}

function describe(visit: Visit): string {
  switch (visit.kind) {
    case "post":
      return `Post by ${visit.post.author.name}`;
    case "article":
      return `Article by ${visit.post.author.name}, ${visit.parts} posts`;
    case "profile":
      return `Profile of ${visit.author.name}`;
    case "search":
      return `Search for ${visit.query}`;
  }
}

function Badge({ visit }: { visit: Visit }) {
  const icon = (() => {
    switch (visit.kind) {
      case "post":
        return <MessageCircle size={15} strokeWidth={stroke.regular} />;
      case "article":
        return <BookOpen size={15} strokeWidth={stroke.regular} />;
      case "profile":
        return <UserRound size={15} strokeWidth={stroke.regular} />;
      case "search":
        return <Search size={15} strokeWidth={stroke.regular} />;
    }
  })();
  return (
    <span
      className="grid size-8 shrink-0 place-items-center rounded-pill bg-surface-raised text-secondary"
      aria-hidden="true"
    >
      {icon}
    </span>
  );
}

function Summary({ visit }: { visit: Visit }) {
  switch (visit.kind) {
    case "post":
      return (
        <span className="min-w-0 text-sm text-foreground">
          <b className="font-semibold">{visit.post.author.name}</b>{" "}
          <span className="text-secondary">@{visit.post.author.handle}</span>
        </span>
      );
    case "article":
      return (
        <span className="min-w-0 text-sm text-foreground">
          <b className="font-semibold">{visit.post.author.name}</b>{" "}
          <span className="text-secondary">@{visit.post.author.handle}</span>
        </span>
      );
    case "profile":
      return (
        <span className="min-w-0 text-sm text-foreground">
          <b className="font-semibold">{visit.author.name}</b>{" "}
          <span className="text-secondary">@{visit.author.handle}</span>
        </span>
      );
    case "search":
      return (
        <span className="min-w-0 text-sm">
          <b className="font-semibold text-foreground">{visit.query}</b>{" "}
          <span className="text-secondary">Search</span>
        </span>
      );
  }
}

function Detail({ visit }: { visit: Visit }) {
  switch (visit.kind) {
    case "post":
    case "article":
      return (
        <span className="block min-w-0 truncate text-sm leading-[19px] text-secondary">
          {plainText(visit.post.text)}
        </span>
      );
    case "profile":
      return (
        <span className="block min-w-0 truncate text-sm leading-[19px] text-secondary">
          Profile
        </span>
      );
    case "search":
      return (
        <span className="block min-w-0 truncate text-sm leading-[19px] text-secondary">Search</span>
      );
  }
}

export const VisitRow = memo(function VisitRow({
  entry,
  day,
  position,
  total,
  isSelected,
}: {
  entry: VisitEntry;
  day: string | null;
  position: number;
  total: number;
  isSelected: boolean;
}) {
  const host = useHost();
  const time = clockTime(entry.visitedAt);
  const reopen = () => {
    host.selection.set(entry.identifier);
    host.navigation.open(entry.surface);
    if (entry.visit.kind === "article") host.reader.request();
  };
  return (
    <div>
      {day !== null && (
        <h2 className="px-space-2 pt-space-2 pb-[6px] text-xs font-semibold text-secondary">
          {day}
        </h2>
      )}
      <article
        className={classes(
          "flex cursor-pointer items-start gap-space-3 rounded-thumbnail p-space-2 transition-colors ease-standard motion-reduce:transition-none",
          isSelected ? "bg-surface-muted shadow-ring-subtle" : "hover:bg-row-hover",
        )}
        data-selected={isSelected || undefined}
        aria-label={`${describe(entry.visit)}, opened ${time}`}
        aria-current={isSelected || undefined}
        aria-posinset={position}
        aria-setsize={total}
        tabIndex={0}
        onClick={() => {
          if (!window.getSelection()?.toString()) reopen();
        }}
        onKeyDown={(event) => {
          if (event.target !== event.currentTarget || (event.key !== " " && event.key !== "Enter"))
            return;
          event.preventDefault();
          event.stopPropagation();
          if (event.key === "Enter") reopen();
          else host.selection.set(entry.identifier);
        }}
      >
        <Badge visit={entry.visit} />
        <div className="flex min-w-0 flex-1 flex-col gap-[2px]">
          <Summary visit={entry.visit} />
          <Detail visit={entry.visit} />
        </div>
        <time className="shrink-0 text-xs text-secondary tabular-nums" dateTime={entry.visitedAt}>
          {time}
        </time>
      </article>
    </div>
  );
});
