import type { Connection } from "@basalt/sdk";
import type { ReactNode } from "react";
import { Button } from "@/components/arc/button/button";
import { useHost, useSnapshotValue } from "@/host/context";
import { iconSize, stroke } from "@/styles/icons";
import { clockTime } from "@/timeline/time";
import { Icon } from "@/components/icon";
import { glyph } from "@/styles/glyphs";

export function savedTime(savedAt: number | null): string | null {
  if (savedAt === null) return null;
  const saved = clockTime(new Date(savedAt * 1000).toISOString());
  return saved === "" ? null : saved;
}

export function offlineDetail(savedAt: number | null): string {
  const saved = savedTime(savedAt);
  const waiting = "Actions wait until you are back.";
  return saved === null ? waiting : `Showing what was saved at ${saved}. ${waiting}`;
}

export function expiredDetail(savedAt: number | null): string {
  const saved = savedTime(savedAt);
  return saved === null
    ? "You are reading what was saved."
    : `You are reading what was saved at ${saved}.`;
}

function connectionLabel(connection: Connection): string {
  return connection === "reconnecting" ? "Trying again" : "Offline";
}

function Notice({
  icon,
  lead,
  detail,
  action,
}: {
  icon: ReactNode;
  lead: string;
  detail: string;
  action: ReactNode;
}) {
  return (
    <div
      className="flex shrink-0 items-center gap-cozy border-b border-border bg-surface-raised px-space-4 py-cozy text-sm"
      role="status"
    >
      {icon}
      <span className="min-w-0 flex-1 text-foreground">
        <b className="font-semibold">{lead}</b> <span className="text-secondary">{detail}</span>
      </span>
      {action}
    </div>
  );
}

function NoticeAction({ children, onPress }: { children: string; onPress: () => void }) {
  return (
    <Button
      className="h-notice-action! min-h-notice-action! shrink-0 rounded-pill! px-control-inset! text-sm! font-semibold!"
      variant="secondary"
      size="sm"
      onClick={onPress}
    >
      {children}
    </Button>
  );
}

export function ConnectionPill() {
  const connection = useSnapshotValue((snapshot) => snapshot.connection);
  if (connection === "online") return null;
  return (
    <span
      className="flex h-status shrink-0 items-center gap-snug rounded-pill bg-surface-raised px-space-2 text-status font-semibold whitespace-nowrap text-secondary shadow-ring"
      role="status"
      data-tauri-drag-region
    >
      <span className="size-status-dot shrink-0 rounded-pill bg-muted" aria-hidden="true" />
      {connectionLabel(connection)}
    </span>
  );
}

export function ConnectionNotice() {
  const host = useHost();
  const session = useSnapshotValue((snapshot) => snapshot.session);
  const connection = useSnapshotValue((snapshot) => snapshot.connection);
  const savedAt = useSnapshotValue((snapshot) => snapshot.savedAt);
  if (connection === "online") {
    if (session !== "expired") return null;
    return (
      <Notice
        icon={
          <Icon
            glyph={glyph.lock}
            className="shrink-0 text-secondary"
            size={iconSize.small}
            strokeWidth={stroke.regular}
            aria-hidden="true"
          />
        }
        lead="Your session ended."
        detail={expiredDetail(savedAt)}
        action={
          <NoticeAction
            onPress={() =>
              void host.transport
                .signIn()
                .catch(() => host.failure.set("Sign in could not be started."))
            }
          >
            Sign in again
          </NoticeAction>
        }
      />
    );
  }
  return (
    <Notice
      icon={
        <Icon
          glyph={glyph.offline}
          className="shrink-0 text-secondary"
          size={iconSize.small}
          strokeWidth={stroke.regular}
          aria-hidden="true"
        />
      }
      lead={connection === "offline" ? "You are offline." : "Trying to reach the site."}
      detail={offlineDetail(savedAt)}
      action={
        <NoticeAction
          onPress={() =>
            void host.transport
              .retryConnection()
              .catch(() => host.failure.set("The site could not be reached."))
          }
        >
          Try again
        </NoticeAction>
      }
    />
  );
}
