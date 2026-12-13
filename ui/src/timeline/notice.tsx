import { ArrowUp } from "lucide-react";
import { Avatar } from "@/components/arc/avatar/avatar";
import { Spinner } from "@/components/spinner";
import { useHost } from "@/host/context";
import type { Unseen } from "@/host/notice";
import { classes } from "@/styles/classes";
import { iconSize, stroke } from "@/styles/icons";
import { avatarSize } from "@/styles/images";

export function CatchingUp() {
  return (
    <span
      className="mt-space-3 flex h-notice animate-fade-in items-center gap-space-2 rounded-pill bg-surface-raised pr-tab-inset pl-space-1 text-sm font-semibold text-secondary shadow-floating shadow-ring"
      aria-hidden="true"
    >
      <Spinner label="Catching up" isSmall />
      Catching up
    </span>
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
      <ArrowUp size={iconSize.action} strokeWidth={stroke.notice} aria-hidden="true" />
      {countLabel(unseen.count)}
    </button>
  );
}
