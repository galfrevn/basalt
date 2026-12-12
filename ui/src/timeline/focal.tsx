import type { Counts, PostEntry } from "@basalt/sdk";
import { Repeat2 } from "lucide-react";
import { memo } from "react";
import { useHost } from "@/host/context";
import { classes } from "@/styles/classes";
import { stroke } from "@/styles/icons";
import { Byline } from "./author";
import { PostActions } from "./counts";
import { PostLink } from "./link";
import { PostMedia } from "./media";
import { compactNumber } from "./number";
import { Quote } from "./quote";
import { PostText } from "./text";
import { ThreadAvatar } from "./thread";
import { fullTime } from "./time";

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
    <div className="mt-space-3 flex flex-wrap items-center gap-x-space-4 gap-y-space-1 border-t border-border pt-space-3 text-sm text-secondary tabular-nums">
      {items.map((item) => (
        <span key={item.key} className="whitespace-nowrap">
          <span className="font-bold text-foreground">{compactNumber(item.value)}</span>{" "}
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
  const { post, repostedBy, line } = entry;
  return (
    <article
      className={classes(
        "cursor-pointer border-b border-border reading-padding transition-colors ease-standard motion-reduce:transition-none [--focus-outline-offset:var(--focus-outline-inset)]",
        isSelected ? "bg-selection shadow-selected" : "hover:bg-hover",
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
      {repostedBy && (
        <div className="mb-space-1 flex items-center gap-space-2 pt-post-top text-sm font-bold text-secondary">
          <div className="flex w-avatar shrink-0 justify-end">
            <Repeat2 className="size-repost-icon" strokeWidth={stroke.strong} aria-hidden="true" />
          </div>
          <span className="flex min-w-0 gap-space-1">
            <span className="min-w-0 truncate">{repostedBy.name}</span>
            <span className="shrink-0">reposted</span>
          </span>
        </div>
      )}
      <div className="flex items-stretch gap-space-2">
        <ThreadAvatar author={post.author} line={line} hasSpaceAbove={!repostedBy} />
        <div className={classes("min-w-0 flex-1", !repostedBy && "pt-post-top")}>
          <Byline author={post.author} createdAt={post.createdAt} />
          <PostText identifier={post.identifier} fragments={post.text} className="text-lg!" />
        </div>
      </div>
      <PostLink post={post} />
      <PostMedia media={post.media} />
      {post.quote && <Quote post={post.quote} />}
      <div className="pb-post-bottom">
        <time
          className="mt-space-3 block text-sm text-secondary"
          dateTime={post.createdAt}
          tabIndex={0}
        >
          {fullTime(post.createdAt)}
        </time>
        <TallyRow counts={post.counts} />
        <div className="mt-space-2 border-t border-border pt-space-1">
          <PostActions post={post} hasCounts={false} />
        </div>
      </div>
    </article>
  );
});
