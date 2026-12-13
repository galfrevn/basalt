import { accountTitle, type Portrait } from "@basalt/sdk";
import * as Popover from "@radix-ui/react-popover";
import { useEffect, useState } from "react";
import { Switcher } from "@/accounts/switcher";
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
  const active = useSnapshotValue((snapshot) =>
    snapshot.accounts.find((summary) => summary.isActive),
  );
  const portrait = usePortrait(handle);
  const [isOpen, setOpen] = useState(false);
  if (handle === null && active === undefined) return null;
  const name = portrait?.name ?? (active ? accountTitle(active.account) : (handle ?? ""));
  const avatar = portrait?.avatar ?? active?.account.avatar ?? null;
  return (
    <Popover.Root open={isOpen} onOpenChange={setOpen}>
      <Tooltip content="Accounts" side="right">
        <Popover.Trigger
          className="pressable mt-space-2 flex shrink-0 cursor-pointer items-center gap-cozy rounded-control px-space-2 py-snug group-data-collapsed/sidebar:h-rail-item group-data-collapsed/sidebar:w-rail-item group-data-collapsed/sidebar:justify-center group-data-collapsed/sidebar:px-0 group-data-collapsed/sidebar:py-0"
          type="button"
          aria-haspopup="menu"
          aria-expanded={isOpen}
          aria-label={`${name}, switch account`}
        >
          <Avatar
            className="size-avatar-account! shrink-0 border-0! bg-placeholder! text-2xs! font-semibold text-foreground!"
            name={name}
            {...(avatar ? { src: host.transport.image(avatar, avatarSize.account) } : {})}
          />
          <span className="flex min-w-0 flex-1 flex-col text-left group-data-collapsed/sidebar:hidden">
            <span className="truncate text-sm leading-tight font-semibold text-foreground">
              {name}
            </span>
            <span className="truncate text-xs leading-tight text-muted">@{handle}</span>
          </span>
        </Popover.Trigger>
      </Tooltip>
      <Popover.Portal>
        <Switcher onClose={() => setOpen(false)} />
      </Popover.Portal>
    </Popover.Root>
  );
}
