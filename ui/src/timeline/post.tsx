import type { Entry } from "@basalt/sdk";
import { Repeat2 } from "lucide-react";
import { Avatar } from "@/components/arc/avatar/avatar";
import { useHost, useSelection } from "@/host/context";
import { classes } from "@/styles/classes";
import { Byline } from "./author";
import { PostCounts } from "./counts";
import { PostMedia } from "./media";
import { Quote } from "./quote";
import { PostText } from "./text";
import { stroke } from "@/styles/icons";
import { relativeTime } from "./time";

export function Post({
  entry,
  position,
  total,
}: {
  entry: Entry;
  position: number;
  total: number;
}) {
  const host = useHost();
  const selection = useSelection();
  const { post } = entry;
  const isSelected = selection === entry.identifier;
  return (
    <article
      className={classes(
        "cursor-pointer border-b border-border px-space-4 pt-space-3 pb-space-1 transition-colors ease-standard hover:bg-hover motion-reduce:transition-none",
        isSelected && "bg-selection shadow-selected hover:bg-selection",
      )}
      data-entry={entry.identifier}
      data-selected={isSelected || undefined}
      aria-label={`${post.author.name}, ${relativeTime(post.createdAt)}`}
      aria-posinset={position}
      aria-setsize={total}
      tabIndex={0}
      onClick={() => host.selection.set(entry.identifier)}
      onDoubleClick={(event) => {
        if (!(event.target as HTMLElement).closest("a, button, video"))
          void host.feed.open(post.identifier);
      }}
      onKeyDown={(event) => {
        if (event.target === event.currentTarget && (event.key === " " || event.key === "Enter")) {
          event.preventDefault();
          event.stopPropagation();
          host.selection.set(entry.identifier);
          if (event.key === "Enter") void host.feed.open(post.identifier);
        }
      }}
    >
      {entry.repostedBy && (
        <div className="mb-space-1 flex items-center gap-space-3 text-sm font-bold text-secondary">
          <div className="flex w-avatar shrink-0 justify-end">
            <Repeat2 className="size-repost-icon" strokeWidth={stroke.strong} aria-hidden="true" />
          </div>
          <span className="min-w-0 truncate">{entry.repostedBy.name} reposted</span>
        </div>
      )}
      <div className="flex items-start gap-space-3">
        <Avatar
          className="size-avatar! shrink-0"
          name={post.author.name}
          {...(post.author.avatar ? { src: post.author.avatar } : {})}
        />
        <div className="min-w-0 flex-1">
          <Byline author={post.author} createdAt={post.createdAt} />
          <PostText fragments={post.text} />
          <PostMedia media={post.media} />
          {post.quote && <Quote post={post.quote} />}
          <PostCounts counts={post.counts} onOpen={() => void host.feed.open(post.identifier)} />
        </div>
      </div>
    </article>
  );
}
