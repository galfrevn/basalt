import type { Author } from "@basalt/sdk";
import { BadgeCheck } from "lucide-react";
import { Avatar } from "@/components/arc/avatar/avatar";
import { Tooltip } from "@/components/arc/tooltip/tooltip";
import { classes } from "@/styles/classes";
import { stroke } from "@/styles/icons";
import { fullTime, relativeTime } from "./time";

export function AuthorAvatar({ author, className }: { author: Author; className: string }) {
  return (
    <Avatar
      className={classes(
        "shrink-0 border-0! text-secondary! after:pointer-events-none after:absolute after:inset-0 after:rounded-pill after:shadow-hairline",
        className,
      )}
      name={author.name}
      {...(author.avatar ? { src: author.avatar } : {})}
    />
  );
}

export function Byline({ author, createdAt }: { author: Author; createdAt: string }) {
  return (
    <div className="flex min-w-0 items-center gap-space-1 whitespace-nowrap text-base">
      <span className="flex min-w-0 items-center gap-badge-gap">
        <span className="min-w-0 truncate font-bold text-foreground">{author.name}</span>
        {author.isVerified && (
          <BadgeCheck
            className="size-badge shrink-0 text-background"
            fill="var(--accent)"
            strokeWidth={stroke.strong}
            role="img"
            aria-label="Verified"
          />
        )}
      </span>
      <span className="max-w-1/2 shrink-0 truncate text-secondary">@{author.handle}</span>
      <span className="shrink-0 text-secondary" aria-hidden="true">
        ·
      </span>
      <Tooltip content={fullTime(createdAt)}>
        <time className="shrink-0 cursor-default text-secondary" dateTime={createdAt} tabIndex={0}>
          {relativeTime(createdAt)}
        </time>
      </Tooltip>
    </div>
  );
}
