import type { Entry, SearchTab, Visit, VisitEntry } from "@basalt/sdk";
import { memo } from "react";
import { useHost } from "@/host/context";
import { searchTabTitles } from "@/screens/tabs";
import { classes } from "@/styles/classes";
import { iconSize, stroke } from "@/styles/icons";
import { plainText } from "./text";
import { clockTime, dayLabel, isSameLocalDay } from "./time";
import { Icon } from "@/components/icon";
import { glyph } from "@/styles/glyphs";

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
        return <Icon glyph={glyph.reply} size={iconSize.item} strokeWidth={stroke.regular} />;
      case "article":
        return <Icon glyph={glyph.book} size={iconSize.item} strokeWidth={stroke.regular} />;
      case "profile":
        return <Icon glyph={glyph.person} size={iconSize.item} strokeWidth={stroke.regular} />;
      case "search":
        return <Icon glyph={glyph.search} size={iconSize.item} strokeWidth={stroke.regular} />;
    }
  })();
  return (
    <span
      className="grid size-control shrink-0 place-items-center rounded-pill bg-surface-raised text-secondary"
      aria-hidden="true"
    >
      {icon}
    </span>
  );
}

function Summary({ visit }: { visit: Visit }) {
  const [title, meta] = ((): [string, string] => {
    switch (visit.kind) {
      case "post":
        return [visit.post.author.name, `@${visit.post.author.handle}`];
      case "article":
        return [`Article · ${visit.parts} posts`, visit.post.author.name];
      case "profile":
        return [visit.author.name, "Profile"];
      case "search":
        return [visit.query, "Search"];
    }
  })();
  return (
    <span className="min-w-0 truncate text-sm leading-row text-foreground">
      <b className="font-semibold">{title}</b> <span className="text-muted">{meta}</span>
    </span>
  );
}

function Detail({ visit, tab }: { visit: Visit; tab: SearchTab | null }) {
  const detail = (() => {
    switch (visit.kind) {
      case "post":
      case "article":
        return plainText(visit.post.text);
      case "profile":
        return `@${visit.author.handle}`;
      case "search":
        return tab === null ? "" : searchTabTitles[tab];
    }
  })();
  return (
    <span className="block min-w-0 truncate text-sm leading-detail text-secondary">{detail}</span>
  );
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
    <div className={classes("px-space-2", position === 1 && "pt-space-2")}>
      {day !== null && (
        <h2
          className={classes(
            "px-space-2 pb-snug text-xs font-semibold text-secondary",
            position > 1 ? "pt-space-6" : "pt-cozy",
          )}
        >
          {day}
        </h2>
      )}
      <article
        className={classes(
          "flex cursor-pointer items-center gap-space-3 rounded-thumbnail p-space-2 transition-colors ease-standard motion-reduce:transition-none",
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
        <div className="flex min-w-0 flex-1 flex-col gap-hair-gap">
          <Summary visit={entry.visit} />
          <Detail
            visit={entry.visit}
            tab={entry.surface.kind === "search" ? entry.surface.tab : null}
          />
        </div>
        <time className="shrink-0 text-xs text-muted tabular-nums" dateTime={entry.visitedAt}>
          {time}
        </time>
      </article>
    </div>
  );
});
