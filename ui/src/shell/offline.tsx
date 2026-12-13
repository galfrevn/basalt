import type { Connection } from "@basalt/sdk";
import { LockKeyhole, WifiOff } from "lucide-react";
import type { ReactNode } from "react";
import { Button } from "@/components/arc/button/button";
import { useHost, useSnapshotValue } from "@/host/context";
import { iconSize, stroke } from "@/styles/icons";
import { clockTime } from "@/timeline/time";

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
      className="mt-titlebar -mb-titlebar flex shrink-0 items-center gap-space-3 border-b border-border bg-surface-raised px-space-4 py-space-3 text-sm"
      role="status"
    >
      {icon}
      <span className="min-w-0 flex-1 text-foreground">
        <b className="font-bold">{lead}</b> <span className="text-secondary">{detail}</span>
      </span>
      {action}
    </div>
  );
}

export function ConnectionPill() {
  const connection = useSnapshotValue((snapshot) => snapshot.connection);
  if (connection === "online") return null;
  return (
    <div
      className="absolute top-0 right-space-12 z-30 flex h-titlebar items-center"
      data-tauri-drag-region
      role="status"
    >
      <span className="flex h-space-8 items-center gap-space-2 rounded-pill border border-border bg-surface-raised px-space-2 text-xs font-bold whitespace-nowrap text-secondary">
        <span className="size-space-2 shrink-0 rounded-pill bg-muted" aria-hidden="true" />
        {connectionLabel(connection)}
      </span>
    </div>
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
          <LockKeyhole
            className="shrink-0 text-secondary"
            size={iconSize.small}
            strokeWidth={stroke.regular}
            aria-hidden="true"
          />
        }
        lead="Your session ended."
        detail={expiredDetail(savedAt)}
        action={
          <Button
            className="h-control! min-h-control! shrink-0 rounded-pill! border-border! px-space-4! font-bold! text-foreground!"
            variant="ghost"
            size="sm"
            onClick={() =>
              void host.transport
                .signIn()
                .catch(() => host.failure.set("Sign in could not be started."))
            }
          >
            Sign in again
          </Button>
        }
      />
    );
  }
  return (
    <Notice
      icon={
        <WifiOff
          className="shrink-0 text-secondary"
          size={iconSize.small}
          strokeWidth={stroke.regular}
          aria-hidden="true"
        />
      }
      lead={connection === "offline" ? "You are offline." : "Trying to reach the site."}
      detail={offlineDetail(savedAt)}
      action={
        <Button
          className="h-control! min-h-control! shrink-0 rounded-pill! border-border! px-space-4! font-bold! text-foreground!"
          variant="ghost"
          size="sm"
          loading={connection === "reconnecting"}
          onClick={() =>
            void host.transport
              .retryConnection()
              .catch(() => host.failure.set("The site could not be reached."))
          }
        >
          Try again
        </Button>
      }
    />
  );
}
