import type { NotificationKind, Snapshot, TrayNotification } from "@basalt/sdk";
import {
  Bell,
  Clock,
  Heart,
  House,
  MessageCircle,
  Pause,
  Play,
  Repeat,
  UserRound,
  type LucideIcon,
} from "lucide-react";
import type { ReactNode } from "react";
import { classes } from "@/styles/classes";
import { iconSize, stroke } from "@/styles/icons";
import { markedNames, plainText } from "@/timeline/text";
import { relativeTime } from "@/timeline/time";
import { Mark } from "./mark";
import type { Source } from "./source";

const kinds: Readonly<Record<NotificationKind, { icon: LucideIcon; tone: string; fill?: true }>> = {
  liked: { icon: Heart, tone: "text-tone-pink", fill: true },
  reposted: { icon: Repeat, tone: "text-tone-green" },
  followed: { icon: UserRound, tone: "text-tone-sky" },
  mentioned: { icon: MessageCircle, tone: "text-accent" },
  quoted: { icon: MessageCircle, tone: "text-accent" },
  other: { icon: Bell, tone: "text-secondary" },
};

function Separator() {
  return <div className="mx-snug my-space-1 h-px bg-border" />;
}

function Notification({
  notification,
  onOpen,
}: {
  notification: TrayNotification;
  onOpen: () => void;
}) {
  const { icon: Icon, tone, fill } = kinds[notification.kind];
  const message = plainText(notification.message).trim();
  const created = relativeTime(notification.createdAt);
  return (
    <button
      type="button"
      className={classes(
        "flex w-full cursor-pointer items-start gap-cozy rounded-item px-cozy py-space-2 text-left",
        notification.isUnread && "bg-tray-selected",
      )}
      aria-label={[notification.isUnread ? "Unread" : "", message, created]
        .filter(Boolean)
        .join(", ")}
      onClick={onOpen}
    >
      <Icon
        className={classes("shrink-0", tone)}
        size={iconSize.action}
        strokeWidth={stroke.strong}
        {...(fill ? { fill: "currentColor" } : {})}
        aria-hidden="true"
      />
      <span className="flex-1 truncate text-xs leading-tray text-tray-text" aria-hidden="true">
        {markedNames(message, notification.names)}
      </span>
      <span className="shrink-0 text-caption text-muted tabular-nums" aria-hidden="true">
        {created}
      </span>
    </button>
  );
}

function glyphOf(Icon: LucideIcon) {
  return (
    <Icon
      className="shrink-0 text-secondary"
      size={iconSize.action}
      strokeWidth={stroke.regular}
      aria-hidden="true"
    />
  );
}

function Item({
  glyph,
  label,
  trailing,
  isMuted,
  onSelect,
}: {
  glyph: ReactNode;
  label: string;
  trailing?: ReactNode;
  isMuted?: true;
  onSelect: () => void;
}) {
  return (
    <button
      type="button"
      className={classes(
        "flex h-tray-row w-full cursor-pointer items-center gap-cozy rounded-item px-cozy text-left text-sm",
        isMuted ? "text-secondary" : "text-foreground",
      )}
      onClick={onSelect}
    >
      <span className="flex w-count shrink-0 justify-center">{glyph}</span>
      <span className="flex-1 truncate">{label}</span>
      {trailing}
    </button>
  );
}

function Key({ keys }: { keys: string }) {
  return (
    <span className="shrink-0 font-mono text-key text-muted" aria-hidden="true">
      {keys}
    </span>
  );
}

export function Popover({ snapshot, source }: { snapshot: Snapshot; source: Source }) {
  const { tray, unreadNotifications } = snapshot;
  const isPaused = tray.pausedUntil !== null;
  return (
    <div
      className="flex h-full w-full flex-col rounded-media bg-tray-panel p-snug shadow-tray backdrop-blur-tray"
      aria-label="Basalt"
    >
      {tray.notifications.length > 0 && (
        <>
          <div className="flex items-center justify-between px-cozy pt-snug pb-space-1 text-caption font-semibold text-secondary">
            <span>Notifications</span>
            {unreadNotifications > 0 && <span>{unreadNotifications} new</span>}
          </div>
          {tray.notifications.map((notification) => (
            <Notification
              key={notification.identifier}
              notification={notification}
              onOpen={() => void source.show({ kind: "notifications" } as const)}
            />
          ))}
          <Separator />
        </>
      )}
      <Item
        glyph={glyphOf(House)}
        label="Home"
        onSelect={() => void source.show({ kind: "home" } as const)}
        {...(tray.newPosts > 0
          ? {
              trailing: (
                <span className="shrink-0 text-caption font-semibold text-accent">
                  {tray.newPosts} new {tray.newPosts === 1 ? "post" : "posts"}
                </span>
              ),
            }
          : {})}
      />
      {tray.missed !== null && (
        <Item
          glyph={glyphOf(Clock)}
          label="What I missed"
          trailing={
            <span className="shrink-0 text-caption text-secondary tabular-nums">{tray.missed}</span>
          }
          onSelect={() => void source.show({ kind: "digest" } as const)}
        />
      )}
      <Separator />
      <Item
        glyph={<Mark size={iconSize.action} />}
        label="Open Basalt"
        trailing={<Key keys="⌥Space" />}
        onSelect={() => void source.show({ kind: "window" } as const)}
      />
      <Item
        glyph={glyphOf(isPaused ? Play : Pause)}
        label={isPaused ? "Resume updates" : "Pause for an hour"}
        onSelect={() => void (isPaused ? source.resume() : source.pause())}
      />
      <Item
        glyph={null}
        label="Quit Basalt"
        isMuted
        trailing={<Key keys="⌘Q" />}
        onSelect={() => void source.quit()}
      />
    </div>
  );
}
