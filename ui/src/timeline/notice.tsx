import { Avatar } from "@/components/arc/avatar/avatar";
import { Spinner } from "@/components/spinner";
import { useHost } from "@/host/context";
import type { Unseen } from "@/host/notice";
import { classes } from "@/styles/classes";
import { avatarSize } from "@/styles/images";

export function CatchingUp() {
  return (
    <span
      className="flex animate-fade-in items-center gap-space-2 rounded-pill border border-border bg-surface-raised py-space-1 pr-space-4 pl-space-1 text-sm font-medium text-secondary shadow-floating"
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
      className="pointer-events-auto flex cursor-pointer items-center gap-space-2 rounded-pill border border-border bg-surface-raised py-space-1 pr-space-4 pl-space-1 text-sm font-medium text-foreground shadow-floating transition-colors ease-standard hover:bg-hover motion-reduce:transition-none"
      type="button"
      aria-label={`Show ${countLabel(unseen.count)}`}
      onClick={() => host.feed.toTop()}
    >
      <span className="flex items-center" aria-hidden="true">
        {unseen.authors.map((author, position) => (
          <Avatar
            key={author.identifier}
            className={classes(
              "size-avatar-small! shrink-0 border-0! after:pointer-events-none after:absolute after:inset-0 after:rounded-pill after:shadow-hairline",
              position > 0 && "-ml-space-2",
            )}
            name={author.name}
            {...(author.avatar
              ? { src: host.transport.image(author.avatar, avatarSize.small) }
              : {})}
          />
        ))}
      </span>
      {countLabel(unseen.count)}
    </button>
  );
}
