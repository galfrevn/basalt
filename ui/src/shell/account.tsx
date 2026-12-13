import type { Portrait } from "@basalt/sdk";
import { useEffect, useState } from "react";
import { Avatar } from "@/components/arc/avatar/avatar";
import { Tooltip } from "@/components/arc/tooltip/tooltip";
import { useHost, useSnapshotValue } from "@/host/context";
import { avatarSize } from "@/styles/images";

function usePortrait(handle: string | null): Portrait | null {
  const host = useHost();
  const [portrait, setPortrait] = useState<Portrait | null>(null);
  useEffect(() => {
    if (handle === null) return;
    let isCurrent = true;
    void host.transport
      .portrait(handle)
      .then((found) => {
        if (isCurrent) setPortrait(found);
      })
      .catch(() => {});
    return () => {
      isCurrent = false;
    };
  }, [handle, host]);
  return portrait;
}

export function Account() {
  const host = useHost();
  const handle = useSnapshotValue((snapshot) => snapshot.viewer);
  const portrait = usePortrait(handle);
  if (handle === null) return null;
  const name = portrait?.name ?? handle;
  return (
    <Tooltip content={name} side="right">
      <button
        className="pressable mt-space-2 flex h-rail-item shrink-0 cursor-pointer items-center gap-cozy rounded-control px-space-2 group-data-collapsed/sidebar:w-rail-item group-data-collapsed/sidebar:justify-center group-data-collapsed/sidebar:px-0"
        type="button"
        aria-label={`${name}, your profile`}
        onClick={() => host.navigation.open({ kind: "profile", handle, tab: "posts" })}
      >
        <Avatar
          className="size-avatar-account! shrink-0 border-0! bg-placeholder! text-2xs! font-semibold text-foreground!"
          name={name}
          {...(portrait?.avatar
            ? { src: host.transport.image(portrait.avatar, avatarSize.account) }
            : {})}
        />
        <span className="flex min-w-0 flex-1 flex-col text-left group-data-collapsed/sidebar:hidden">
          <span className="truncate text-sm leading-tight font-semibold text-foreground">
            {name}
          </span>
          <span className="truncate text-xs leading-tight text-muted">@{handle}</span>
        </span>
      </button>
    </Tooltip>
  );
}
