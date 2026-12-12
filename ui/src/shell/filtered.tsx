import type { PostEntry, Filtered as FilteredPost, Fragment, Reason } from "@basalt/sdk";
import {
  ArrowUpRight,
  Megaphone,
  MessageCircleWarning,
  Play,
  ShieldCheck,
  UserRoundX,
  EyeOff,
  WholeWord,
  type LucideIcon,
} from "lucide-react";
import { useId } from "react";
import { Avatar } from "@/components/arc/avatar/avatar";
import { Badge } from "@/components/arc/badge/badge";
import { Button } from "@/components/arc/button/button";
import { Drawer, DrawerContent } from "@/components/arc/drawer/drawer";
import { EmptyState } from "@/components/arc/empty-state/empty-state";
import { SizedImage } from "@/components/image";
import { useHost, usePanel, useSnapshotValue } from "@/host/context";
import { iconSize, stroke } from "@/styles/icons";
import { avatarSize, thumbnailSize } from "@/styles/images";
import { coverLength } from "@/timeline/slot";
import { relativeTime } from "@/timeline/time";
import { useReturnFocus } from "./focus";

const sections: readonly { kind: Reason["kind"]; title: string; icon: LucideIcon }[] = [
  { kind: "hidden", title: "Hidden by you", icon: EyeOff },
  { kind: "muted", title: "Muted author", icon: UserRoundX },
  { kind: "promoted", title: "Ads", icon: Megaphone },
  { kind: "bait", title: "Engagement bait", icon: MessageCircleWarning },
  { kind: "word", title: "Words", icon: WholeWord },
];

function fragmentText(fragment: Fragment): string {
  if (fragment.kind === "text" || fragment.kind === "code" || fragment.kind === "codeBlock")
    return fragment.text;
  const raw = fragment.kind === "mention" ? fragment.handle : fragment.label;
  const prefix = fragment.kind === "mention" ? "@" : fragment.kind === "tag" ? "#" : "";
  return prefix && !raw.startsWith(prefix) ? `${prefix}${raw}` : raw;
}

function postCount(count: number): string {
  return `${count} ${count === 1 ? "post" : "posts"}`;
}

function ReasonDetail({ reason }: { reason: Reason }) {
  if (reason.kind === "promoted" || reason.kind === "hidden" || reason.kind === "muted")
    return null;
  return (
    <div className="mt-space-2 flex min-w-0 items-center gap-space-2 text-secondary">
      <Badge size="sm" outline>{`“${reason.kind === "bait" ? reason.phrase : reason.word}”`}</Badge>
      {reason.kind === "word" && <span className="truncate">from the {reason.source} list</span>}
    </div>
  );
}

function Thumbnail({ entry }: { entry: PostEntry }) {
  const media = entry.post.media[0];
  if (!media) return null;
  return (
    <div className="relative size-thumbnail shrink-0 overflow-hidden rounded-thumbnail border border-border bg-surface-muted">
      <SizedImage
        className="size-full object-cover"
        address={media.kind === "photo" ? media.original : media.poster}
        size={coverLength({ width: thumbnailSize, height: thumbnailSize }, media)}
        alt=""
        isLazy
      />
      {media.kind === "video" && (
        <span className="absolute inset-0 m-auto grid size-space-6 place-items-center rounded-pill bg-surface text-foreground">
          <Play
            size={iconSize.tiny}
            strokeWidth={stroke.regular}
            fill="currentColor"
            aria-hidden="true"
          />
        </span>
      )}
    </div>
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
        className="group flex w-full cursor-pointer items-start gap-space-3 rounded-control px-space-3 py-space-3 text-left transition-colors ease-standard hover:bg-hover active:bg-row-hover focus-visible:bg-hover motion-reduce:transition-none"
        type="button"
        onClick={() => void host.feed.browse(post.identifier)}
      >
        <Avatar
          className="size-avatar-preview! shrink-0 bg-placeholder!"
          name={post.author.name}
          aria-hidden="true"
          {...(post.author.avatar
            ? { src: host.transport.image(post.author.avatar, avatarSize.preview) }
            : {})}
        />
        <div className="min-w-0 flex-1">
          <div className="flex min-w-0 items-center gap-space-1 whitespace-nowrap">
            <span className="min-w-0 truncate font-bold text-foreground">{post.author.name}</span>
            <span className="min-w-0 truncate text-secondary">@{post.author.handle}</span>
            <span className="shrink-0 text-secondary" aria-hidden="true">
              ·
            </span>
            <time className="shrink-0 text-secondary" dateTime={post.createdAt}>
              {relativeTime(post.createdAt)}
            </time>
            <ArrowUpRight
              className="ml-auto shrink-0 text-secondary opacity-0 transition-opacity group-hover:opacity-100 group-focus-visible:opacity-100 motion-reduce:transition-none"
              size={iconSize.small}
              strokeWidth={stroke.regular}
              aria-hidden="true"
            />
          </div>
          <p className="line-clamp-2 break-words text-foreground">
            {post.text.map(fragmentText).join("")}
          </p>
          <ReasonDetail reason={filtered.reason} />
          <span className="sr-only">Open in browser</span>
        </div>
        {filtered.entry.kind === "post" && <Thumbnail entry={filtered.entry} />}
      </button>
    </li>
  );
}

export function SavedQuietRules({
  hiddenPosts,
  mutedHandles,
}: {
  hiddenPosts: string[];
  mutedHandles: string[];
}) {
  const host = useHost();
  if (!hiddenPosts.length && !mutedHandles.length) return null;
  return (
    <section aria-label="Hidden and muted">
      <h3 className="font-medium text-secondary">Hidden and muted</h3>
      <ul>
        {hiddenPosts.map((identifier) => (
          <li key={identifier} className="flex items-center justify-between gap-space-2">
            <span className="break-all">{identifier}</span>
            <Button
              variant="ghost"
              size="sm"
              aria-label={`Undo hiding ${identifier}`}
              onClick={() => void host.filter.setHidden(identifier, false)}
            >
              Undo
            </Button>
          </li>
        ))}
        {mutedHandles.map((handle) => (
          <li key={handle} className="flex items-center justify-between gap-space-2">
            <span className="break-all">@{handle}</span>
            <Button
              variant="ghost"
              size="sm"
              aria-label={`Unmute ${handle}`}
              onClick={() => void host.filter.setMuted(handle, false)}
            >
              Unmute
            </Button>
          </li>
        ))}
      </ul>
    </section>
  );
}

function ReasonSection({
  title,
  icon: Icon,
  posts,
}: {
  title: string;
  icon: LucideIcon;
  posts: FilteredPost[];
}) {
  const heading = useId();
  return (
    <section aria-labelledby={heading}>
      <h3
        className="flex items-center gap-space-2 pb-space-1 font-medium text-secondary"
        id={heading}
      >
        <Icon size={iconSize.small} strokeWidth={stroke.regular} aria-hidden="true" />
        <span>{title}</span>
        <span className="text-muted tabular-nums" aria-hidden="true">
          {posts.length}
        </span>
        <span className="sr-only">{postCount(posts.length)}</span>
      </h3>
      <ul className="-mx-space-3">
        {posts.map((filtered) => (
          <HiddenPost key={filtered.entry.identifier} filtered={filtered} />
        ))}
      </ul>
    </section>
  );
}

export function Filtered() {
  const host = useHost();
  const focus = useReturnFocus();
  const panel = usePanel();
  const filtered = useSnapshotValue((snapshot) => snapshot.feed.filtered);
  const preferences = useSnapshotValue((snapshot) => snapshot.preferences);
  const count = filtered.length;
  return (
    <Drawer
      open={panel === "filtered"}
      onOpenChange={(open) => {
        if (!open && host.panels.open === "filtered") host.panels.toggle("filtered");
      }}
    >
      <DrawerContent
        {...focus}
        title={count ? `${postCount(count)} filtered` : "Filtered"}
        description="Ads, engagement bait, muted words and your quiet rules are hidden before they reach your timeline."
        side="right"
      >
        {count || preferences.hiddenPosts.length || preferences.mutedHandles.length ? (
          <div className="flex flex-col gap-space-6">
            <SavedQuietRules
              hiddenPosts={preferences.hiddenPosts}
              mutedHandles={preferences.mutedHandles}
            />
            {sections.map((section) => {
              const posts = filtered.filter(({ reason }) => reason.kind === section.kind);
              return posts.length ? (
                <ReasonSection
                  key={section.kind}
                  title={section.title}
                  icon={section.icon}
                  posts={posts}
                />
              ) : null;
            })}
          </div>
        ) : (
          <EmptyState
            icon={
              <ShieldCheck size={iconSize.large} strokeWidth={stroke.regular} aria-hidden="true" />
            }
            title="Nothing filtered yet"
            description="When a post is hidden, it shows up here with the reason why."
            label="Filtered posts"
          />
        )}
      </DrawerContent>
    </Drawer>
  );
}
