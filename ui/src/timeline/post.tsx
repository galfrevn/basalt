import type { Entry } from "@basalt/sdk";
import { Repeat2 } from "lucide-react";
import { memo } from "react";
import { useHost, useSelection } from "@/host/context";
import { classes } from "@/styles/classes";
import { stroke } from "@/styles/icons";
import { AuthorAvatar, Byline } from "./author";
import { PostCounts } from "./counts";
import { PostMedia } from "./media";
import { Quote } from "./quote";
import { PostText } from "./text";
import { relativeTime } from "./time";

export const Post = memo(function Post({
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
  const { post, repostedBy } = entry;
  const isSelected = selection === entry.identifier;
  return (
    <article
      className={classes(
        "cursor-pointer border-b border-border px-space-4 pt-post-top pb-post-bottom transition-colors ease-standard motion-reduce:transition-none [--focus-outline-offset:var(--focus-outline-inset)]",
        isSelected ? "bg-selection shadow-selected" : "hover:bg-hover",
      )}
      data-entry={entry.identifier}
      data-selected={isSelected || undefined}
      aria-label={[
        post.author.name,
        repostedBy && `reposted by ${repostedBy.name}`,
        relativeTime(post.createdAt),
      ]
        .filter(Boolean)
        .join(", ")}
      aria-current={isSelected || undefined}
      aria-posinset={position}
      aria-setsize={total}
      tabIndex={0}
      onClick={() => host.selection.set(entry.identifier)}
      onDoubleClick={(event) => {
        if (!(event.target as HTMLElement).closest("a, button, video"))
          host.navigation.open({ kind: "post", identifier: post.identifier });
      }}
      onKeyDown={(event) => {
        if (event.target === event.currentTarget && (event.key === " " || event.key === "Enter")) {
          event.preventDefault();
          event.stopPropagation();
          host.selection.set(entry.identifier);
          if (event.key === "Enter")
            host.navigation.open({ kind: "post", identifier: post.identifier });
        }
      }}
    >
      {repostedBy && (
        <div className="mb-space-1 flex items-center gap-space-2 text-sm font-bold text-secondary">
          <div className="flex w-avatar shrink-0 justify-end">
            <Repeat2 className="size-repost-icon" strokeWidth={stroke.strong} aria-hidden="true" />
          </div>
          <span className="flex min-w-0 gap-space-1">
            <span className="min-w-0 truncate">{repostedBy.name}</span>
            <span className="shrink-0">reposted</span>
          </span>
        </div>
      )}
      <div className="flex items-start gap-space-2">
        <AuthorAvatar author={post.author} className="size-avatar! text-sm!" />
        <div className="min-w-0 flex-1">
          <Byline author={post.author} createdAt={post.createdAt} />
          <PostText fragments={post.text} />
          <PostMedia media={post.media} />
          {post.quote && <Quote post={post.quote} />}
          <PostCounts counts={post.counts} onOpen={() => void host.feed.browse(post.identifier)} />
        </div>
      </div>
    </article>
  );
});
