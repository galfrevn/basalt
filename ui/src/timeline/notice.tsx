import { Avatar } from "@/components/arc/avatar/avatar";
import { useHost } from "@/host/context";
import { Chip, Turning } from "@/shell/toast";
import type { Unseen } from "@/host/notice";
import { classes } from "@/styles/classes";
import { iconSize, stroke } from "@/styles/icons";
import { avatarSize } from "@/styles/images";
import { Icon } from "@/components/icon";
import { glyph } from "@/styles/glyphs";

export function CatchingUp() {
  return (
    <Chip tone="quiet" className="mt-space-3 animate-fade-in" isDecorative>
      <Turning />
      Catching up
    </Chip>
  );
}

function countLabel(count: number): string {
  return `${count} new ${count === 1 ? "post" : "posts"}`;
}

export function Notice({ unseen }: { unseen: Unseen }) {
  const host = useHost();
  return (
    <button
      className="pressable pointer-events-auto mt-space-3 flex h-notice cursor-pointer items-center gap-space-2 rounded-pill bg-accent pr-tab-inset pl-snug text-sm font-semibold text-accent-foreground shadow-floating"
      type="button"
      aria-label={`Show ${countLabel(unseen.count)}`}
      onClick={() => host.feed.toTop()}
    >
      <span className="flex items-center" aria-hidden="true">
        {unseen.authors.map((author, position) => (
          <Avatar
            key={author.identifier}
            className={classes(
              "size-avatar-notice! shrink-0 border-0! bg-placeholder! shadow-notice-ring",
              position > 0 && "-ml-snug",
            )}
            name={author.name}
            {...(author.avatar
              ? { src: host.transport.image(author.avatar, avatarSize.notice) }
              : {})}
          />
        ))}
      </span>
      <Icon
        glyph={glyph.arrowUp}
        size={iconSize.action}
        strokeWidth={stroke.notice}
        aria-hidden="true"
      />
      {countLabel(unseen.count)}
    </button>
  );
}
