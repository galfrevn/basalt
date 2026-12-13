import type { Counts, PostEntry } from "@basalt/sdk";
import { BadgeCheck, Repeat } from "lucide-react";
import { memo } from "react";
import { useHost } from "@/host/context";
import { classes } from "@/styles/classes";
import { stroke } from "@/styles/icons";
import { avatarSize } from "@/styles/images";
import { AuthorAvatar } from "./author";
import { PostLink } from "./link";
import { PostMedia } from "./media";
import { compactNumber } from "./number";
import { Quote } from "./quote";
import { PostText } from "./text";
import { fullTime } from "./time";
import { PostActions } from "./counts";

type Tally = { key: string; value: number; label: string };

const candidates: {
  key: string;
  singular: string;
  plural: string;
  select: (counts: Counts) => number | null;
}[] = [
  { key: "replies", singular: "Reply", plural: "Replies", select: (counts) => counts.replies },
  { key: "reposts", singular: "Repost", plural: "Reposts", select: (counts) => counts.reposts },
  { key: "quotes", singular: "Quote", plural: "Quotes", select: (counts) => counts.quotes },
  { key: "likes", singular: "Like", plural: "Likes", select: (counts) => counts.likes },
  {
    key: "bookmarks",
    singular: "Bookmark",
    plural: "Bookmarks",
    select: (counts) => counts.bookmarks,
  },
  { key: "views", singular: "View", plural: "Views", select: (counts) => counts.views },
];

function tally(counts: Counts): Tally[] {
  const shown: Tally[] = [];
  for (const candidate of candidates) {
    const value = candidate.select(counts);
    if (value === null || value <= 0) continue;
    shown.push({
      key: candidate.key,
      value,
      label: value === 1 ? candidate.singular : candidate.plural,
    });
  }
  return shown;
}

function TallyRow({ counts }: { counts: Counts }) {
  const items = tally(counts);
  if (!items.length) return null;
  return (
    <div className="flex flex-wrap items-center gap-x-stat-gap gap-y-space-1 border-t border-border-subtle py-space-3 text-sm leading-row text-muted tabular-nums">
      {items.map((item) => (
        <span key={item.key} className="whitespace-nowrap">
          <span className="font-semibold text-foreground">{compactNumber(item.value)}</span>{" "}
          {item.label}
        </span>
      ))}
    </div>
  );
}

export const FocalPost = memo(function FocalPost({
  entry,
  position,
  total,
  isSelected,
}: {
  entry: PostEntry;
  position: number;
  total: number;
  isSelected: boolean;
}) {
  const host = useHost();
  const { post, repostedBy } = entry;
  return (
    <article
      className={classes(
        "relative cursor-pointer border-b border-border-subtle reading-padding transition-colors ease-standard motion-reduce:transition-none [--focus-outline-offset:var(--focus-outline-inset)]",
        isSelected && "bg-row-hover",
      )}
      data-selected={isSelected || undefined}
      aria-label={[post.author.name, `@${post.author.handle}`, fullTime(post.createdAt)].join(", ")}
      aria-current={isSelected || undefined}
      aria-posinset={position}
      aria-setsize={total}
      tabIndex={0}
      onClick={() => host.selection.set(entry.identifier)}
      onKeyDown={(event) => {
        if (event.target !== event.currentTarget || (event.key !== " " && event.key !== "Enter"))
          return;
        event.preventDefault();
        event.stopPropagation();
        host.selection.set(entry.identifier);
        if (event.key === "Enter") void host.feed.browse(post.identifier);
      }}
    >
      {isSelected && (
        <span
          className="absolute top-cozy bottom-cozy left-0 w-selection-bar rounded-pill bg-accent"
          aria-hidden="true"
        />
      )}
      {repostedBy && (
        <div className="flex items-center gap-space-2 pt-post-focal-top text-xs font-semibold text-muted">
          <div className="flex w-avatar-focal shrink-0 justify-end">
            <Repeat className="size-repost-icon" strokeWidth={stroke.strong} aria-hidden="true" />
          </div>
          <span className="flex min-w-0 gap-space-1">
            <span className="min-w-0 truncate">{repostedBy.name}</span>
            <span className="shrink-0">reposted</span>
          </span>
        </div>
      )}
      <div
        className={classes(
          "flex flex-col gap-post-focal-gap",
          repostedBy ? "pt-space-1" : "pt-post-focal-top",
        )}
      >
        <div className="flex items-center gap-space-3">
          <AuthorAvatar
            author={post.author}
            size={avatarSize.focal}
            className="size-avatar-focal! text-sm!"
            isBesideName
          />
          <div className="flex min-w-0 flex-col">
            <span className="flex items-center gap-badge-gap text-base font-semibold tracking-title">
              {post.author.name}
              {post.author.isVerified && (
                <BadgeCheck
                  className="size-verified shrink-0 text-surface"
                  fill="var(--accent)"
                  strokeWidth={stroke.strong}
                  role="img"
                  aria-label="Verified"
                />
              )}
            </span>
            <span className="text-sm text-muted">@{post.author.handle}</span>
          </div>
        </div>
        <PostText
          identifier={post.identifier}
          fragments={post.text}
          className="text-xl! leading-reading tracking-title"
        />
        <PostLink post={post} hasSpaceAbove={false} />
        <PostMedia media={post.media} />
        {post.quote && <Quote post={post.quote} />}
        <time
          className="text-sm leading-row text-muted tabular-nums"
          dateTime={post.createdAt}
          tabIndex={0}
        >
          {fullTime(post.createdAt)}
        </time>
        <TallyRow counts={post.counts} />
        <div className="border-t border-b border-border-subtle">
          <div className="flex items-center justify-around py-space-1">
            <PostActions post={post} hasCounts={false} isFocal />
            <button
              type="button"
              className="pressable flex h-focal-action shrink-0 cursor-pointer items-center rounded-pill bg-foreground px-control-inset text-sm font-semibold text-inverse-foreground transition-colors ease-standard hover:bg-foreground/90 motion-reduce:transition-none"
              aria-label={`Reply to ${post.author.name}`}
              onClick={(event) => {
                event.stopPropagation();
                host.actions.compose(post.identifier);
              }}
            >
              Reply
            </button>
          </div>
        </div>
      </div>
    </article>
  );
});
