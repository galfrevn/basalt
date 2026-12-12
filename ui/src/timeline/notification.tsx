import type { Author, Fragment, NotificationEntry, NotificationKind } from "@basalt/sdk";
import { Bell, Heart, MessageSquareQuote, Repeat2, UserRound, type LucideIcon } from "lucide-react";
import { memo, type ReactNode } from "react";
import { Avatar } from "@/components/arc/avatar/avatar";
import { LazyTooltip } from "@/components/tooltip";
import { useHost } from "@/host/context";
import { classes } from "@/styles/classes";
import { avatarSize } from "@/styles/images";
import { iconSize, stroke } from "@/styles/icons";
import { Fragments } from "./text";
import { fullTime, relativeTime } from "./time";

const kinds: Readonly<Record<NotificationKind, { Icon: LucideIcon; tone: string }>> = {
  liked: { Icon: Heart, tone: "text-tone-pink" },
  reposted: { Icon: Repeat2, tone: "text-tone-green" },
  followed: { Icon: UserRound, tone: "text-tone-sky" },
  mentioned: { Icon: Bell, tone: "text-secondary" },
  quoted: { Icon: MessageSquareQuote, tone: "text-tone-green" },
  other: { Icon: Bell, tone: "text-secondary" },
};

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

function namePattern(people: Author[]): RegExp | null {
  const names = people
    .map((person) => person.name)
    .filter((name) => name.trim().length > 0)
    .toSorted((left, right) => right.length - left.length)
    .map((name) => name.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"));
  if (names.length === 0) return null;
  return new RegExp(
    `(?<![\\p{L}\\p{N}\\p{M}_])(?:${names.join("|")})(?![\\p{L}\\p{N}\\p{M}_])`,
    "u",
  );
}

function markedNames(value: string, people: Author[]): ReactNode[] {
  const pattern = namePattern(people);
  const parts: ReactNode[] = [];
  let rest = value;
  while (rest.length > 0) {
    const found = pattern === null ? null : rest.match(pattern);
    if (found === null) {
      parts.push(rest);
      break;
    }
    const [name] = found;
    const at = found.index ?? 0;
    if (at > 0) parts.push(rest.slice(0, at));
    parts.push(
      <strong key={parts.length} className="font-bold text-foreground">
        {name}
      </strong>,
    );
    rest = rest.slice(at + name.length);
  }
  return parts;
}

function People({ people }: { people: Author[] }) {
  const host = useHost();
  if (people.length === 0) return null;
  return (
    <div className="mb-space-1 flex items-center" aria-hidden="true">
      {people.map((person, position) => (
        <Avatar
          key={person.identifier}
          className={classes(
            "size-avatar-small! border-background! bg-placeholder! text-2xs!",
            position > 0 && "-ml-space-1",
          )}
          name={person.name}
          {...(person.avatar ? { src: host.transport.image(person.avatar, avatarSize.small) } : {})}
        />
      ))}
    </div>
  );
}

function Message({ notification }: { notification: NotificationEntry["notification"] }) {
  return (
    <p className="m-0 text-base wrap-break-word text-foreground">
      {notification.message.map((fragment, position) =>
        fragment.kind === "text" ? (
          <span key={position}>{markedNames(fragment.text, notification.people)}</span>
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
  const { Icon, tone } = kinds[notification.kind];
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
        "cursor-pointer border-b border-border reading-padding pt-post-top pb-post-bottom transition-colors ease-standard motion-reduce:transition-none [--focus-outline-offset:var(--focus-outline-inset)]",
        isSelected ? "bg-selection shadow-selected" : "hover:bg-hover",
      )}
      data-selected={isSelected || undefined}
      aria-label={[message || "Notification", created].filter(Boolean).join(", ")}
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
      <div className="flex items-start gap-space-2">
        <div className="flex w-avatar shrink-0 justify-end pt-space-1">
          <Icon
            className={tone}
            size={iconSize.regular}
            strokeWidth={stroke.strong}
            aria-hidden="true"
          />
        </div>
        <div className="min-w-0 flex-1">
          <People people={notification.people} />
          {message !== "" && <Message notification={notification} />}
          {preview !== "" && (
            <p className="m-0 mt-space-1 line-clamp-2 whitespace-pre-wrap wrap-break-word text-secondary">
              {preview}
            </p>
          )}
          {created !== "" && (
            <div className="mt-space-1 text-sm text-secondary">
              <LazyTooltip content={fullTime(notification.createdAt)}>
                <time className="cursor-default" dateTime={notification.createdAt} tabIndex={0}>
                  {created}
                </time>
              </LazyTooltip>
            </div>
          )}
        </div>
      </div>
    </article>
  );
});
