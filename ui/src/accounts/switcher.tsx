import { accountTitle, type AccountSummary } from "@basalt/sdk";
import * as Popover from "@radix-ui/react-popover";
import { Avatar } from "@/components/arc/avatar/avatar";
import { useHost, useSnapshotValue } from "@/host/context";
import { iconSize, stroke } from "@/styles/icons";
import { avatarSize } from "@/styles/images";
import { Icon } from "@/components/icon";
import { glyph, type Glyph } from "@/styles/glyphs";

const railOverlap = 30;

const itemClass =
  "flex h-control w-full cursor-pointer items-center gap-cozy rounded-item px-cozy text-sm text-foreground hover:bg-menu-hover focus:bg-menu-hover";

function Separator() {
  return <div role="separator" className="mx-snug my-space-1 h-divider bg-border" />;
}

function caption(summary: AccountSummary): string {
  const handle = summary.account.handle === null ? "" : `@${summary.account.handle}`;
  if (summary.isActive || summary.unread === 0) return handle;
  return handle === "" ? `${summary.unread} new` : `${handle} · ${summary.unread} new`;
}

function label(summary: AccountSummary): string {
  const name = accountTitle(summary.account);
  if (summary.isActive) return `${name}, the account you are reading`;
  if (summary.unread === 0) return `Read as ${name}`;
  return `Read as ${name}, ${summary.unread} new`;
}

function Row({ summary, position }: { summary: AccountSummary; position: number }) {
  const host = useHost();
  const name = accountTitle(summary.account);
  const avatar = summary.account.avatar;
  return (
    <button
      type="button"
      role="menuitemradio"
      aria-checked={summary.isActive}
      aria-label={label(summary)}
      className={`flex w-full cursor-pointer items-center gap-cozy rounded-control p-space-2 text-left ${
        summary.isActive ? "bg-row-selected" : "hover:bg-menu-hover focus:bg-menu-hover"
      }`}
      onClick={() => {
        if (summary.isActive) return;
        void host.accounts.switchTo(summary.account.identifier);
      }}
    >
      <Avatar
        className="size-avatar-switcher! shrink-0 border-0! bg-placeholder! text-2xs! font-semibold text-foreground!"
        name={name}
        {...(avatar ? { src: host.transport.image(avatar, avatarSize.switcher) } : {})}
      />
      <span className="flex min-w-0 flex-1 flex-col">
        <span className="truncate text-sm leading-metric font-semibold text-foreground">
          {name}
        </span>
        <span className="truncate text-xs leading-metric text-muted">{caption(summary)}</span>
      </span>
      {summary.isActive ? (
        <Icon
          glyph={glyph.check}
          className="shrink-0 text-accent"
          size={iconSize.item}
          strokeWidth={stroke.mark}
          aria-hidden="true"
        />
      ) : (
        position < 9 && (
          <kbd className="flex h-hint min-w-hint items-center justify-center rounded-media-badge px-key-inset font-mono text-key text-secondary shadow-ring">
            ⌃⇧{position + 1}
          </kbd>
        )
      )}
    </button>
  );
}

function Item({
  icon,
  title,
  caption: shortcut,
  isDangerous,
  onRun,
}: {
  icon: Glyph;
  title: string;
  caption?: string;
  isDangerous?: boolean;
  onRun: () => void;
}) {
  return (
    <button
      type="button"
      role="menuitem"
      className={`${itemClass} ${isDangerous ? "text-danger-strong!" : ""}`}
      onClick={onRun}
    >
      <Icon
        glyph={icon}
        className="shrink-0"
        size={iconSize.item}
        strokeWidth={stroke.regular}
        aria-hidden="true"
      />
      <span className="flex-1 text-left whitespace-nowrap">{title}</span>
      {shortcut !== undefined && <span className="font-mono text-key text-muted">{shortcut}</span>}
    </button>
  );
}

export function AccountMenu({ onClose }: { onClose: () => void }) {
  const host = useHost();
  const accounts = useSnapshotValue((snapshot) => snapshot.accounts);
  const active = accounts.find((summary) => summary.isActive);
  const run = (act: () => void) => {
    onClose();
    act();
  };
  return (
    <>
      {accounts.map((summary, position) => (
        <Row key={summary.account.identifier} summary={summary} position={position} />
      ))}
      <Separator />
      <Item
        icon={glyph.plus}
        title="Add another account"
        onRun={() => run(() => void host.accounts.add())}
      />
      <Item
        icon={glyph.gear}
        title="Settings"
        caption="⌘,"
        onRun={() => run(() => host.panels.toggle("settings"))}
      />
      <Separator />
      <Item
        icon={glyph.signOut}
        title={active?.account.handle ? `Sign out of @${active.account.handle}` : "Sign out"}
        isDangerous
        onRun={() =>
          run(() => {
            if (active) void host.accounts.signOut(active.account.identifier);
          })
        }
      />
      <p className="px-cozy pt-space-2 pb-space-1 text-caption leading-note text-muted">
        Each account keeps its own hidden window and session on this Mac.
      </p>
    </>
  );
}

export function Switcher({ onClose }: { onClose: () => void }) {
  return (
    <Popover.Content
      role="menu"
      aria-label="Accounts"
      side="top"
      align="start"
      sideOffset={-railOverlap}
      collisionPadding={10}
      className="z-80 flex w-accounts origin-(--radix-popover-content-transform-origin) animate-menu flex-col rounded-media bg-menu p-snug shadow-menu"
    >
      <AccountMenu onClose={onClose} />
    </Popover.Content>
  );
}
