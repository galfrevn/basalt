import type { Author, Entry, Visit, VisitEntry } from "@basalt/sdk";
import { BadgeCheck, BookOpen, Search } from "lucide-react";
import { memo } from "react";
import { Avatar } from "@/components/arc/avatar/avatar";
import { useHost } from "@/host/context";
import { classes } from "@/styles/classes";
import { iconSize, stroke } from "@/styles/icons";
import { avatarSize } from "@/styles/images";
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

function Picture({ author }: { author: Author }) {
  const host = useHost();
  return (
    <span className="shrink-0" aria-hidden="true">
      <Avatar
        className="size-avatar! border-0! bg-placeholder! text-sm! text-secondary! after:pointer-events-none after:absolute after:inset-0 after:rounded-pill after:shadow-hairline"
        name={author.name}
        {...(author.avatar ? { src: host.transport.image(author.avatar, avatarSize.regular) } : {})}
      />
    </span>
  );
}

function Name({ author }: { author: Author }) {
  return (
    <div className="flex min-w-0 items-center gap-space-1 whitespace-nowrap text-base">
      <span className="flex min-w-0 items-center gap-badge-gap">
        <span className="min-w-0 truncate font-bold text-foreground">{author.name}</span>
        {author.isVerified && (
          <BadgeCheck
            className="size-badge shrink-0 text-background"
            fill="var(--accent)"
            strokeWidth={stroke.strong}
            aria-hidden="true"
          />
        )}
      </span>
      <span className="min-w-0 truncate text-secondary">@{author.handle}</span>
    </div>
  );
}

function Summary({ visit }: { visit: Visit }) {
  switch (visit.kind) {
    case "post":
    case "article":
      return (
        <>
          {visit.kind === "article" && (
            <div className="flex items-center gap-space-1 text-sm text-secondary">
              <BookOpen size={iconSize.tiny} strokeWidth={stroke.strong} aria-hidden="true" />
              <span>{`Article · ${visit.parts} posts`}</span>
            </div>
          )}
          <Name author={visit.post.author} />
          <p className="line-clamp-2 text-base wrap-break-word text-foreground">
            {plainText(visit.post.text)}
          </p>
        </>
      );
    case "profile":
      return (
        <>
          <Name author={visit.author} />
          <div className="text-sm text-secondary">Profile</div>
        </>
      );
    case "search":
      return (
        <>
          <div className="truncate text-base font-bold text-foreground">{visit.query}</div>
          <div className="text-sm text-secondary">Search</div>
        </>
      );
  }
}

function Leading({ visit }: { visit: Visit }) {
  switch (visit.kind) {
    case "post":
    case "article":
      return <Picture author={visit.post.author} />;
    case "profile":
      return <Picture author={visit.author} />;
    case "search":
      return (
        <span
          className="grid size-avatar shrink-0 place-items-center rounded-pill bg-surface-muted text-secondary"
          aria-hidden="true"
        >
          <Search size={iconSize.regular} strokeWidth={stroke.regular} />
        </span>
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
        <h2 className="border-b border-border reading-padding pt-space-4 pb-space-2 text-sm font-bold text-secondary">
          {day}
        </h2>
      )}
      <article
        className={classes(
          "flex cursor-pointer items-start gap-space-3 border-b border-border reading-padding py-space-3 transition-colors ease-standard motion-reduce:transition-none [--focus-outline-offset:var(--focus-outline-inset)]",
          isSelected ? "bg-selection shadow-selected" : "hover:bg-hover",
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
        <Leading visit={entry.visit} />
        <div className="flex min-w-0 flex-1 flex-col">
          <Summary visit={entry.visit} />
        </div>
        <time className="shrink-0 text-sm text-secondary tabular-nums" dateTime={entry.visitedAt}>
          {time}
        </time>
      </article>
    </div>
  );
});
