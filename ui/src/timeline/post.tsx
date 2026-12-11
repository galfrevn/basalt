import type { Entry } from "@basalt/sdk";
import { BadgeCheck, Repeat2 } from "lucide-react";
import { Avatar } from "@/components/arc/avatar/avatar";
import { Tooltip } from "@/components/arc/tooltip/tooltip";
import { useHost, useSelection } from "@/host/context";
import { classes } from "@/styles/classes";
import { PostCounts } from "./counts";
import { PostMedia } from "./media";
import { Quote } from "./quote";
import { PostText } from "./text";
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
  const date = new Date(post.createdAt);
  const fullDate = new Intl.DateTimeFormat("en-US", {
    dateStyle: "full",
    timeStyle: "short",
    timeZone: "UTC",
  }).format(date);
  return (
    <article
      className={classes("post", selection === entry.identifier && "post-selected")}
      data-entry={entry.identifier}
      data-selected={selection === entry.identifier || undefined}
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
        <div className="repost">
          <Repeat2 size={16} strokeWidth={1.75} aria-hidden="true" /> Reposted by{" "}
          {entry.repostedBy.name}
        </div>
      )}
      <div className="post-layout">
        <Avatar
          className="post-avatar"
          name={post.author.name}
          {...(post.author.avatar ? { src: post.author.avatar } : {})}
        />
        <div className="post-content">
          <div className="author-line">
            <span className="author-name">{post.author.name}</span>
            {post.author.isVerified && (
              <BadgeCheck size={16} strokeWidth={1.75} aria-label="Verified" />
            )}
            <span className="secondary">@{post.author.handle}</span>
            <span className="secondary" aria-hidden="true">
              ·
            </span>
            <Tooltip content={fullDate}>
              <time className="secondary" dateTime={post.createdAt} tabIndex={0}>
                {relativeTime(post.createdAt)}
              </time>
            </Tooltip>
          </div>
          <PostText fragments={post.text} />
          <PostMedia media={post.media} />
          {post.quote && <Quote post={post.quote} />}
          <PostCounts counts={post.counts} />
        </div>
      </div>
    </article>
  );
}
