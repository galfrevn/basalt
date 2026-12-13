import type { Filtered as FilteredPost, Reason } from "@basalt/sdk";
import * as DialogPrimitive from "@radix-ui/react-dialog";
import { useRef, useState, type ReactNode } from "react";
import { Avatar } from "@/components/arc/avatar/avatar";
import { EmptyState } from "@/components/arc/empty-state/empty-state";
import { useHost, usePanel, useSnapshotValue } from "@/host/context";
import { classes } from "@/styles/classes";
import { iconSize, stroke } from "@/styles/icons";
import { avatarSize } from "@/styles/images";
import { plainText } from "@/timeline/text";
import { relativeTime } from "@/timeline/time";
import { useReturnFocus } from "./focus";
import { Icon } from "@/components/icon";
import { glyph, type Glyph } from "@/styles/glyphs";

type Kind = Reason["kind"];

const reasons: readonly { kind: Kind; title: string; icon: Glyph }[] = [
  { kind: "promoted", title: "Ads", icon: glyph.megaphone },
  { kind: "bait", title: "Engagement bait", icon: glyph.bait },
  { kind: "word", title: "Words", icon: glyph.word },
  { kind: "muted", title: "Muted", icon: glyph.personMuted },
  { kind: "hidden", title: "Hidden by you", icon: glyph.hidden },
  { kind: "emojiReply", title: "Replies with only emoji", icon: glyph.smile },
  { kind: "youngAccount", title: "New accounts", icon: glyph.personAdded },
  { kind: "repeatedPost", title: "Repeated posts", icon: glyph.copy },
];

function titleOf(kind: Kind): string {
  return reasons.find((reason) => reason.kind === kind)?.title ?? kind;
}

function reasonIcon(kind: Kind): ReactNode {
  return (
    <Icon
      glyph={reasons.find((reason) => reason.kind === kind)?.icon ?? glyph.hidden}
      className="shrink-0"
      size={iconSize.status}
      strokeWidth={stroke.strong}
      aria-hidden="true"
    />
  );
}

function reasonLabel(reason: Reason): string {
  switch (reason.kind) {
    case "promoted":
      return "Ad";
    case "bait":
      return `“${reason.phrase}” from the engagement bait list`;
    case "word":
      return `“${reason.word}” from the ${reason.source} list`;
    default:
      return titleOf(reason.kind);
  }
}

function postCount(count: number): string {
  return `${count} ${count === 1 ? "post" : "posts"}`;
}

function Chip({
  title,
  count,
  isCurrent,
  onChoose,
}: {
  title: string;
  count: number;
  isCurrent: boolean;
  onChoose: () => void;
}) {
  return (
    <button
      className={classes(
        "pressable flex h-chip cursor-pointer items-center gap-snug rounded-pill px-cozy text-xs font-medium",
        isCurrent ? "bg-surface text-foreground shadow-ring-outer" : "text-secondary shadow-ring",
      )}
      type="button"
      aria-pressed={isCurrent}
      onClick={onChoose}
    >
      {title}
      <span className="text-muted tabular-nums">{count}</span>
    </button>
  );
}

function Banner({ children, action }: { children: ReactNode; action: ReactNode }) {
  return (
    <div className="flex shrink-0 items-center gap-cozy border-b border-border-subtle bg-surface-muted px-space-5 py-cozy text-xs">
      <span className="min-w-0 flex-1 truncate text-secondary">{children}</span>
      {action}
    </div>
  );
}

function Quieted() {
  const host = useHost();
  const muted = useSnapshotValue((snapshot) => snapshot.preferences.muted);
  const hiddenPosts = useSnapshotValue((snapshot) => snapshot.preferences.hiddenPosts);
  return (
    <>
      {muted.map((account) => (
        <Banner
          key={account.handle}
          action={
            <button
              className="shrink-0 cursor-pointer text-xs font-semibold text-accent"
              type="button"
              aria-label={`Unmute ${account.handle}`}
              onClick={() => void host.filter.setMuted(account.handle, false)}
            >
              Unmute
            </button>
          }
        >
          You muted <b className="font-semibold text-foreground">@{account.handle}</b>
        </Banner>
      ))}
      {hiddenPosts.map((identifier) => (
        <Banner
          key={identifier}
          action={
            <button
              className="shrink-0 cursor-pointer text-xs font-semibold text-accent"
              type="button"
              aria-label={`Undo hiding ${identifier}`}
              onClick={() => void host.filter.setHidden(identifier, false)}
            >
              Undo
            </button>
          }
        >
          You hid <b className="font-semibold text-foreground">{identifier}</b>
        </Banner>
      ))}
    </>
  );
}

function HiddenPost({ filtered }: { filtered: FilteredPost }) {
  const host = useHost();
  const post =
    filtered.entry.kind === "post"
      ? filtered.entry.post
      : filtered.entry.kind === "notification"
        ? filtered.entry.notification.post
        : null;
  if (!post) return null;
  return (
    <li>
      <button
        className="flex w-full cursor-pointer gap-cozy border-b border-border-subtle px-space-5 py-space-3 text-left transition-colors ease-standard hover:bg-row-hover motion-reduce:transition-none"
        type="button"
        onClick={() => void host.feed.browse(post.identifier)}
      >
        <Avatar
          className="size-avatar-preview! shrink-0 border-0! bg-placeholder!"
          name={post.author.name}
          aria-hidden="true"
          {...(post.author.avatar
            ? { src: host.transport.image(post.author.avatar, avatarSize.preview) }
            : {})}
        />
        <span className="flex min-w-0 flex-1 flex-col gap-space-1">
          <span className="min-w-0 truncate text-sm">
            <b className="font-semibold text-foreground">{post.author.name}</b>{" "}
            <span className="text-muted">
              @{post.author.handle} · {relativeTime(post.createdAt)}
            </span>
          </span>
          <span className="line-clamp-2 text-sm leading-body wrap-break-word text-secondary">
            {plainText(post.text)}
          </span>
          <span className="flex h-reason items-center gap-snug self-start rounded-item bg-surface-muted px-space-2 text-caption text-item shadow-ring">
            {reasonIcon(filtered.reason.kind)}
            {reasonLabel(filtered.reason)}
          </span>
          <span className="sr-only">Open in browser</span>
        </span>
      </button>
    </li>
  );
}

export function FilteredPosts() {
  const filtered = useSnapshotValue((snapshot) => snapshot.feed.filtered);
  const [chosen, setChosen] = useState<Kind | null>(null);
  const kinds = reasons
    .map((reason) => ({
      ...reason,
      count: filtered.filter((post) => post.reason.kind === reason.kind).length,
    }))
    .filter((reason) => reason.count > 0);
  const current = kinds.some((kind) => kind.kind === chosen) ? chosen : null;
  const shown = current === null ? filtered : filtered.filter((p) => p.reason.kind === current);
  return (
    <>
      <div className="flex shrink-0 gap-cozy border-b border-border pt-space-4 pr-context pb-context pl-space-5">
        <div className="flex min-w-0 flex-1 flex-col gap-space-1">
          <DialogPrimitive.Title className="text-heading leading-metric font-semibold tracking-title">
            {filtered.length ? `${postCount(filtered.length)} filtered` : "Filtered"}
          </DialogPrimitive.Title>
          <DialogPrimitive.Description className="text-xs leading-note text-secondary">
            Ads, engagement bait, muted words and your quiet rules are hidden before they reach your
            timeline.
          </DialogPrimitive.Description>
        </div>
        <DialogPrimitive.Close
          className="pressable grid size-title-action shrink-0 cursor-pointer place-items-center rounded-control text-secondary transition-colors ease-standard hover:bg-control-hover hover:text-foreground motion-reduce:transition-none"
          aria-label="Close filtered posts"
        >
          <Icon
            glyph={glyph.close}
            size={iconSize.action}
            strokeWidth={stroke.strong}
            aria-hidden="true"
          />
        </DialogPrimitive.Close>
      </div>
      {kinds.length > 0 && (
        <div
          className="flex shrink-0 flex-wrap gap-snug border-b border-border px-space-5 py-cozy"
          role="group"
          aria-label="Filter by reason"
        >
          <Chip
            title="All"
            count={filtered.length}
            isCurrent={current === null}
            onChoose={() => setChosen(null)}
          />
          {kinds.map((kind) => (
            <Chip
              key={kind.kind}
              title={kind.title}
              count={kind.count}
              isCurrent={current === kind.kind}
              onChoose={() => setChosen(kind.kind)}
            />
          ))}
        </div>
      )}
      <Quieted />
      {shown.length ? (
        <ul className="min-h-0 flex-1 overflow-y-auto">
          {shown.map((post) => (
            <HiddenPost key={post.entry.identifier} filtered={post} />
          ))}
        </ul>
      ) : (
        <div className="grid min-h-0 flex-1 place-items-center p-space-5">
          <EmptyState
            icon={
              <Icon
                glyph={glyph.shield}
                size={iconSize.rail}
                strokeWidth={stroke.regular}
                aria-hidden="true"
              />
            }
            title="Nothing filtered yet"
            description="When a post is hidden, it shows up here with the reason why."
            label="Filtered posts"
          />
        </div>
      )}
    </>
  );
}

export function Filtered() {
  const host = useHost();
  const focus = useReturnFocus();
  const panel = useRef<HTMLDivElement>(null);
  const open = usePanel();
  return (
    <DialogPrimitive.Root
      open={open === "filtered"}
      onOpenChange={(isOpen) => {
        if (!isOpen && host.panels.open === "filtered") host.panels.toggle("filtered");
      }}
    >
      <DialogPrimitive.Portal>
        <DialogPrimitive.Overlay className="fixed inset-0 z-50 bg-scrim-soft data-[state=closed]:animate-fade-out data-[state=open]:animate-fade-in" />
        <DialogPrimitive.Content
          ref={panel}
          className="fixed top-inset-gap right-inset-gap bottom-inset-gap z-50 flex w-drawer max-w-[calc(100%-var(--spacing-drawer-gutter))] flex-col overflow-hidden rounded-media bg-background shadow-aside outline-none data-[state=closed]:animate-slide-out data-[state=open]:animate-slide-in motion-reduce:data-[state=closed]:animate-fade-out motion-reduce:data-[state=open]:animate-fade-in"
          onOpenAutoFocus={(event) => {
            focus.onOpenAutoFocus();
            event.preventDefault();
            panel.current?.focus();
          }}
          onEscapeKeyDown={(event) => {
            event.preventDefault();
            host.panels.toggle("filtered");
          }}
          onCloseAutoFocus={focus.onCloseAutoFocus}
        >
          <FilteredPosts />
        </DialogPrimitive.Content>
      </DialogPrimitive.Portal>
    </DialogPrimitive.Root>
  );
}
