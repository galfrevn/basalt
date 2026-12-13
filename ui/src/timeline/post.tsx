import type { Delivery, Fragment, PostEntry } from "@basalt/sdk";
import { memo, useContext } from "react";
import { CaughtUp } from "@/caught/caught";
import { useHost, useIsExpanded, useSnapshotValue } from "@/host/context";
import { PostMenu } from "@/menu/post";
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
import { PostPoll } from "./poll";
import { DeliveryChip, deliveryLabel, FailedWish } from "./status";
import { PostText } from "./text";
import { Translate, Translating, translatedText, useTranslation } from "./translation";
import { UnavailableQuote } from "./unavailable";
import { ThreadAvatar } from "./thread";
import { relativeTime } from "./time";
import { WaitingWish } from "./waiting";
import { Icon } from "@/components/icon";
import { glyph } from "@/styles/glyphs";

const PostBody = memo(function PostBody({
  entry,
  delivery,
}: {
  entry: PostEntry;
  delivery: Delivery | null;
}) {
  const { post, repostedBy, isPinned, line } = entry;
  const translation = useTranslation(post.identifier);
  const hasContextAbove = isPinned || repostedBy !== null;
  return (
    <>
      {line && <Rails line={line} />}
      {isPinned && (
        <div className="mb-space-1 flex items-center gap-space-2 pt-post-top pl-context text-xs font-semibold text-muted">
          <Icon
            glyph={glyph.pin}
            className="size-repost-icon shrink-0"
            strokeWidth={stroke.strong}
            aria-hidden="true"
          />
          <span>Pinned</span>
        </div>
      )}
      {repostedBy && (
        <div className="mb-space-1 flex items-center gap-space-2 pt-post-top pl-context text-xs font-semibold text-muted">
          <Icon
            glyph={glyph.repost}
            className="size-repost-icon shrink-0"
            strokeWidth={stroke.strong}
            aria-hidden="true"
          />
          <span className="flex min-w-0 gap-space-1">
            <span className="min-w-0 truncate">{repostedBy.name}</span>
            <span className="shrink-0">reposted</span>
          </span>
        </div>
      )}
      <div className="flex items-stretch gap-space-3">
        <ThreadAvatar author={post.author} line={entry.line} hasSpaceAbove={!hasContextAbove} />
        <div
          className={classes(
            "flex min-w-0 flex-1 flex-col gap-space-1 pb-post-bottom",
            !hasContextAbove && "pt-post-top",
          )}
        >
          <Byline author={post.author} createdAt={post.createdAt}>
            <WaitingWish post={post.identifier} />
            {delivery !== null && <DeliveryChip delivery={delivery} />}
            <PostMenu entry={entry.identifier} post={post} />
          </Byline>
          {translation?.phase === "translating" ? (
            <Translating />
          ) : (
            <PostText
              entry={entry.identifier}
              identifier={post.identifier}
              fragments={translatedText(post, translation)}
            />
          )}
          <Translate post={post} translation={translation} />
          <PostLink post={post} />
          <PostMedia media={post.media} {...(post.isSensitive ? { cover: post.identifier } : {})} />
          {post.quote && <Quote entry={entry.identifier} post={post.quote} />}
          {post.isQuoteUnavailable && <UnavailableQuote />}
          {post.poll && <PostPoll poll={post.poll} post={post.identifier} />}
          <FailedWish post={post.identifier} />
          <PostActions post={post} isDimmed={delivery !== null} />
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
    <div className="flex h-full min-w-0 items-center gap-cozy">
      <AuthorAvatar
        author={post.author}
        size={avatarSize.compact}
        className="size-avatar-compact! text-xs!"
        isBesideName
      />
      {repostedBy && (
        <Icon
          glyph={glyph.repost}
          className="size-repost-icon shrink-0 text-tone-green"
          strokeWidth={stroke.strong}
          aria-label={`Reposted by ${repostedBy.name}`}
        />
      )}
      <span className="min-w-0 truncate text-sm font-semibold text-foreground max-w-compact-name">
        {post.author.name}
      </span>
      <span className="min-w-0 flex-1 truncate text-sm text-secondary">
        {plainText(post.text) || (post.media.length > 0 ? "Media" : "")}
      </span>
      {created !== "" && (
        <time className="shrink-0 text-xs text-muted tabular-nums" dateTime={post.createdAt}>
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
  const caughtUp = useSnapshotValue((snapshot) =>
    isLeftOffShown && snapshot.caughtUp?.entry === entry.identifier ? snapshot.caughtUp : null,
  );
  const delivery = useSnapshotValue(
    (snapshot) =>
      snapshot.outgoing.find(
        (outgoing) => outgoing.target === "reply" && outgoing.entry === entry.identifier,
      )?.delivery ?? null,
  );
  const isExpanded = useIsExpanded(entry.identifier);
  const isBesidePane = useContext(BesidePaneContext);
  const isLine = isCompact && !isExpanded;
  const expandsOnOpen = isLine && !isBesidePane;
  const { post, repostedBy, isPinned, line } = entry;
  const placement = indent(line);
  return (
    <>
      {caughtUp && <CaughtUp caughtUp={caughtUp} />}
      <article
        className={classes(
          "group relative cursor-pointer border-b border-border-subtle reading-padding transition-colors ease-standard motion-reduce:transition-none [--focus-outline-offset:var(--focus-outline-inset)]",
          isSelected && "bg-row-hover",
          delivery !== null && "cursor-default",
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
          delivery !== null && deliveryLabel[delivery],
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
          if (isOnControl || isSelectingText || delivery !== null) return;
          if (expandsOnOpen) host.selection.toggleExpanded(entry.identifier);
          else host.navigation.open({ kind: "post", identifier: post.identifier });
        }}
        onKeyDown={(event) => {
          if (
            event.target === event.currentTarget &&
            (event.key === " " || event.key === "Enter")
          ) {
            event.preventDefault();
            event.stopPropagation();
            host.selection.set(entry.identifier);
            if (isCompact && (event.key === " " || expandsOnOpen))
              host.selection.toggleExpanded(entry.identifier);
            else if (event.key === "Enter" && delivery === null)
              host.navigation.open({ kind: "post", identifier: post.identifier });
          }
        }}
      >
        {isSelected && (
          <span
            className="absolute top-cozy bottom-cozy left-[calc(var(--thread-level,0)*var(--thread-indent))] w-selection-bar rounded-pill bg-accent"
            aria-hidden="true"
          />
        )}
        {isLeftOff && (
          <div
            className="pointer-events-none flex items-center gap-cozy py-cozy text-key leading-metric font-bold text-accent"
            role="separator"
          >
            <span className="h-divider flex-1 bg-accent-line" />
            <span>You left off here</span>
            <span className="h-divider flex-1 bg-accent-line" />
          </div>
        )}
        {isLine ? <CompactLine entry={entry} /> : <PostBody entry={entry} delivery={delivery} />}
      </article>
    </>
  );
});
