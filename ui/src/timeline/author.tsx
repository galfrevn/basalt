import type { Author } from "@basalt/sdk";
import { BadgeCheck } from "lucide-react";
import type { ReactNode } from "react";
import { Avatar } from "@/components/arc/avatar/avatar";
import { LazyTooltip } from "@/components/tooltip";
import { useHost } from "@/host/context";
import { personAnchor } from "@/host/hover";
import { classes } from "@/styles/classes";
import { stroke } from "@/styles/icons";
import { fullTime, relativeTime } from "./time";

function useOpenProfile(author: Author): () => void {
  const host = useHost();
  return () => host.navigation.open({ kind: "profile", handle: author.handle, tab: "posts" });
}

export function AuthorAvatar({
  author,
  size,
  className,
  isBesideName = false,
}: {
  author: Author;
  size: number;
  className: string;
  isBesideName?: boolean;
}) {
  const host = useHost();
  const openProfile = useOpenProfile(author);
  return (
    <button
      {...personAnchor(author.handle)}
      className="grid shrink-0 cursor-pointer rounded-pill"
      type="button"
      aria-label={`Open the profile of ${author.name}`}
      tabIndex={isBesideName ? -1 : undefined}
      aria-hidden={isBesideName || undefined}
      onClick={openProfile}
    >
      <Avatar
        className={classes(
          "shrink-0 border-0! bg-placeholder! text-secondary! after:pointer-events-none after:absolute after:inset-0 after:rounded-pill after:shadow-hairline",
          className,
        )}
        name={author.name}
        {...(author.avatar ? { src: host.transport.image(author.avatar, size) } : {})}
      />
    </button>
  );
}

export function Byline({
  author,
  createdAt,
  children,
}: {
  author: Author;
  createdAt: string;
  children?: ReactNode;
}) {
  const openProfile = useOpenProfile(author);
  const created = relativeTime(createdAt);
  return (
    <div className="flex min-w-0 items-center gap-space-1 text-label whitespace-nowrap">
      <span className="flex min-w-0 items-center gap-badge-gap">
        <button
          {...personAnchor(author.handle)}
          className="min-w-0 cursor-pointer truncate rounded-item font-semibold tracking-title text-foreground underline-offset-2 hover:underline"
          type="button"
          aria-label={`Open the profile of ${author.name}`}
          onClick={openProfile}
        >
          {author.name}
        </button>
        {author.isVerified && (
          <BadgeCheck
            className="size-verified shrink-0 text-surface"
            fill="var(--accent)"
            strokeWidth={stroke.strong}
            role="img"
            aria-label="Verified"
          />
        )}
      </span>
      <span className="max-w-1/2 shrink-0 truncate text-muted">@{author.handle}</span>
      {created !== "" && (
        <>
          <span className="shrink-0 text-muted" aria-hidden="true">
            ·
          </span>
          <LazyTooltip content={fullTime(createdAt)}>
            <time
              className="shrink-0 cursor-default text-muted tabular-nums"
              dateTime={createdAt}
              tabIndex={0}
            >
              {created}
            </time>
          </LazyTooltip>
        </>
      )}
      {children}
    </div>
  );
}
