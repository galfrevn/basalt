import type { Author, Fragment, NotificationEntry, NotificationKind } from "@basalt/sdk";
import { memo } from "react";
import { Avatar } from "@/components/arc/avatar/avatar";
import { LazyTooltip } from "@/components/tooltip";
import { useHost } from "@/host/context";
import { classes } from "@/styles/classes";
import { avatarSize } from "@/styles/images";
import { iconSize, stroke } from "@/styles/icons";
import { Fragments, markedActors } from "./text";
import { fullTime, relativeTime } from "./time";
import { Icon } from "@/components/icon";
import { glyph, type Glyph } from "@/styles/glyphs";

const kinds: Readonly<Record<NotificationKind, { icon: Glyph; tone: string; isFilled?: true }>> = {
  liked: { icon: glyph.like, tone: "text-tone-pink", isFilled: true },
  reposted: { icon: glyph.repost, tone: "text-tone-green" },
  followed: { icon: glyph.person, tone: "text-tone-sky" },
  mentioned: { icon: glyph.bell, tone: "text-secondary" },
  quoted: { icon: glyph.quote, tone: "text-tone-green" },
  other: { icon: glyph.bell, tone: "text-secondary" },
};

const mostAvatarsShown = 3;

function plain(fragments: Fragment[]): string {
  return fragments
    .map((fragment) => {
      if (fragment.kind === "text" || fragment.kind === "code" || fragment.kind === "codeBlock")
        return fragment.text;
      if (fragment.kind === "link") return fragment.label;
      if (fragment.kind === "mention") return `@${fragment.handle}`;
      return `#${fragment.label}`;
    })
    .join("");
}

function People({ people }: { people: Author[] }) {
  const host = useHost();
  if (people.length === 0) return null;
  return (
    <div className="flex gap-space-1" aria-hidden="true">
      {people.slice(0, mostAvatarsShown).map((person) => (
        <Avatar
          key={person.identifier}
          className="size-avatar-muted! border-transparent! bg-placeholder! text-2xs!"
          name={person.name}
          {...(person.avatar ? { src: host.transport.image(person.avatar, avatarSize.muted) } : {})}
        />
      ))}
    </div>
  );
}

function Message({ notification }: { notification: NotificationEntry["notification"] }) {
  return (
    <p className="m-0 text-label wrap-break-word text-foreground">
      {notification.message.map((fragment, position) =>
        fragment.kind === "text" ? (
          <span key={position}>
            {markedActors(
              fragment.text,
              notification.people.map((person) => person.name),
            )}
          </span>
        ) : (
          <Fragments key={position} fragments={[fragment]} />
        ),
      )}
    </p>
  );
}

export const NotificationRow = memo(function NotificationRow({
  entry,
  position,
  total,
  isSelected,
}: {
  entry: NotificationEntry;
  position: number;
  total: number;
  isSelected: boolean;
}) {
  const host = useHost();
  const { notification } = entry;
  const { icon, tone, isFilled } = kinds[notification.kind];
  const message = plain(notification.message).trim();
  const preview = notification.post ? plain(notification.post.text).trim() : "";
  const created = notification.createdAt ? relativeTime(notification.createdAt) : "";
  function open() {
    if (notification.post !== null) {
      host.navigation.open({ kind: "post", identifier: notification.post.identifier });
      return;
    }
    const person = notification.people[0];
    if (person !== undefined) {
      host.navigation.open({ kind: "profile", handle: person.handle, tab: "posts" });
      return;
    }
    if (notification.target !== null) void host.links.open(notification.target);
  }
  return (
    <article
      className={classes(
        "flex cursor-pointer items-start gap-space-3 border-b border-border-subtle px-space-4 py-row-block transition-colors ease-standard motion-reduce:transition-none [--focus-outline-offset:var(--focus-outline-inset)]",
        notification.isUnread && "bg-unread",
        isSelected && "shadow-selected",
      )}
      data-selected={isSelected || undefined}
      aria-label={[notification.isUnread ? "Unread" : "", message || "Notification", created]
        .filter(Boolean)
        .join(", ")}
      aria-current={isSelected || undefined}
      aria-posinset={position}
      aria-setsize={total}
      tabIndex={0}
      onClick={() => {
        host.selection.set(entry.identifier);
        open();
      }}
      onKeyDown={(event) => {
        if (event.target !== event.currentTarget) return;
        if (event.key !== "Enter" && event.key !== " ") return;
        event.preventDefault();
        event.stopPropagation();
        host.selection.set(entry.identifier);
        open();
      }}
    >
      <div className="flex h-avatar-muted w-avatar shrink-0 items-center justify-end">
        <Icon
          glyph={icon}
          className={tone}
          size={iconSize.regular}
          strokeWidth={stroke.regular}
          {...(isFilled ? { fill: "currentColor" } : {})}
          aria-hidden="true"
        />
      </div>
      <div
        className={classes("flex min-w-0 flex-1 flex-col gap-snug", preview === "" && "pb-snug")}
      >
        <People people={notification.people} />
        {message !== "" && <Message notification={notification} />}
        {preview !== "" && (
          <p className="m-0 line-clamp-2 whitespace-pre-wrap wrap-break-word text-sm leading-body text-muted">
            {preview}
          </p>
        )}
      </div>
      {created !== "" && (
        <LazyTooltip content={fullTime(notification.createdAt)}>
          <time
            className="shrink-0 cursor-default text-xs text-muted tabular-nums"
            dateTime={notification.createdAt}
            tabIndex={0}
          >
            {created}
          </time>
        </LazyTooltip>
      )}
    </article>
  );
});
