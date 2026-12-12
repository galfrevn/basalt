import type { Fragment, PostEntry } from "@basalt/sdk";
import { Pin, Repeat2 } from "lucide-react";
import { memo, useContext } from "react";
import { useHost, useIsExpanded, useSnapshotValue } from "@/host/context";
import { classes } from "@/styles/classes";
import { stroke } from "@/styles/icons";
import { avatarSize } from "@/styles/images";
import { AuthorAvatar, Byline } from "./author";
import { Continuation, describe, Fold, indent, Rails } from "./branch";
import { PostActions } from "./counts";
import { PostLink } from "./link";
import { PostMedia } from "./media";
import { BesidePaneContext } from "./pane";
import { Quote } from "./quote";
import { PostText } from "./text";
import { ThreadAvatar } from "./thread";
import { relativeTime } from "./time";

const PostBody = memo(function PostBody({ entry }: { entry: PostEntry }) {
  const { post, repostedBy, isPinned, line } = entry;
  const hasContextAbove = isPinned || repostedBy !== null;
  return (
    <>
      {line && <Rails line={line} />}
      {isPinned && (
        <div className="mb-space-1 flex items-center gap-space-2 pt-post-top text-sm font-bold text-secondary">
          <div className="flex w-avatar shrink-0 justify-end">
            <Pin className="size-repost-icon" strokeWidth={stroke.strong} aria-hidden="true" />
          </div>
          <span>Pinned</span>
        </div>
      )}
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
        <ThreadAvatar author={post.author} line={entry.line} hasSpaceAbove={!hasContextAbove} />
        <div
          className={classes("min-w-0 flex-1 pb-post-bottom", !hasContextAbove && "pt-post-top")}
        >
          <Byline author={post.author} createdAt={post.createdAt} />
          <PostText identifier={post.identifier} fragments={post.text} />
          <PostLink post={post} />
          <PostMedia media={post.media} />
          {post.quote && <Quote post={post.quote} />}
          <PostActions post={post} />
          {line && <Continuation line={line} post={post.identifier} />}
        </div>
      </div>
      {line && <Fold line={line} post={post.identifier} />}
    </>
  );
});

function plainText(fragments: readonly Fragment[]): string {
  return fragments
    .map((fragment) => {
      switch (fragment.kind) {
        case "link":
          return fragment.label;
        case "mention":
          return `@${fragment.handle.replace(/^@+/, "")}`;
        case "tag":
          return `#${fragment.label.replace(/^#+/, "")}`;
        case "text":
        case "code":
        case "codeBlock":
          return fragment.text;
      }
    })
    .join("")
    .replace(/\s+/g, " ")
    .trim();
}

const CompactLine = memo(function CompactLine({ entry }: { entry: PostEntry }) {
  const { post, repostedBy } = entry;
  const created = relativeTime(post.createdAt);
  return (
    <div className="flex h-full min-w-0 items-center gap-space-3">
      <AuthorAvatar
        author={post.author}
        size={avatarSize.compact}
        className="size-avatar-compact! text-xs!"
        isBesideName
      />
      <span className="flex min-w-0 shrink-0 items-center gap-space-1 max-w-compact-name">
        {repostedBy && (
          <Repeat2
            className="size-repost-icon shrink-0 text-secondary"
            strokeWidth={stroke.strong}
            aria-label={`Reposted by ${repostedBy.name}`}
          />
        )}
        <span className="min-w-0 truncate font-bold text-foreground">{post.author.name}</span>
      </span>
      <span className="min-w-0 flex-1 truncate text-secondary">
        {plainText(post.text) || (post.media.length > 0 ? "Media" : "")}
      </span>
      {created !== "" && (
        <time className="shrink-0 text-sm text-secondary tabular-nums" dateTime={post.createdAt}>
          {created}
        </time>
      )}
    </div>
  );
});

export const Post = memo(function Post({
  entry,
  position,
  total,
  isSelected,
  isCompact = false,
  isLeftOffShown = true,
}: {
  entry: PostEntry;
  position: number;
  total: number;
  isSelected: boolean;
  isCompact?: boolean;
  isLeftOffShown?: boolean;
}) {
  const host = useHost();
  const isLeftOff = useSnapshotValue(
    (snapshot) =>
      isLeftOffShown && snapshot.surface.kind === "home" && snapshot.leftOff === entry.identifier,
  );
  const isExpanded = useIsExpanded(entry.identifier);
  const isBesidePane = useContext(BesidePaneContext);
  const isLine = isCompact && !isExpanded;
  const expandsOnOpen = isLine && !isBesidePane;
  const { post, repostedBy, isPinned, line } = entry;
  const placement = indent(line);
  return (
    <article
      className={classes(
        "group relative cursor-pointer border-b border-border reading-padding transition-colors ease-standard motion-reduce:transition-none [--focus-outline-offset:var(--focus-outline-inset)]",
        isSelected ? "bg-selection shadow-selected" : "hover:bg-hover",
        isLine && "h-compact-row",
        placement && "thread-indent",
      )}
      style={placement}
      data-selected={isSelected || undefined}
      aria-label={[
        post.author.name,
        isPinned && "pinned",
        repostedBy && `reposted by ${repostedBy.name}`,
        relativeTime(post.createdAt),
        describe(line),
      ]
        .filter(Boolean)
        .join(", ")}
      aria-current={isSelected || undefined}
      aria-expanded={isCompact ? isExpanded : undefined}
      aria-posinset={position}
      aria-setsize={total}
      tabIndex={0}
      onClick={(event) => {
        host.selection.set(entry.identifier);
        const isOnControl = (event.target as HTMLElement).closest("a, button, video");
        const isSelectingText = Boolean(window.getSelection()?.toString());
        if (isOnControl || isSelectingText) return;
        if (expandsOnOpen) host.selection.toggleExpanded(entry.identifier);
        else host.navigation.open({ kind: "post", identifier: post.identifier });
      }}
      onKeyDown={(event) => {
        if (event.target === event.currentTarget && (event.key === " " || event.key === "Enter")) {
          event.preventDefault();
          event.stopPropagation();
          host.selection.set(entry.identifier);
          if (isCompact && (event.key === " " || expandsOnOpen))
            host.selection.toggleExpanded(entry.identifier);
          else if (event.key === "Enter")
            host.navigation.open({ kind: "post", identifier: post.identifier });
        }
      }}
    >
      {isLeftOff && (
        <div className="pointer-events-none absolute inset-x-0 top-0 flex items-center gap-space-2 text-xs font-bold text-accent">
          <span className="h-divider flex-1 bg-accent" />
          <span className="bg-background">You left off here</span>
          <span className="h-divider flex-1 bg-accent" />
        </div>
      )}
      {isLine ? <CompactLine entry={entry} /> : <PostBody entry={entry} />}
    </article>
  );
});
