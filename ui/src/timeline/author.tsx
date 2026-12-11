import type { Author } from "@basalt/sdk";
import { BadgeCheck } from "lucide-react";
import { Tooltip } from "@/components/arc/tooltip/tooltip";
import { relativeTime } from "./time";
import { stroke } from "@/styles/icons";

const fullDate = new Intl.DateTimeFormat("en-US", {
  dateStyle: "full",
  timeStyle: "short",
  timeZone: "UTC",
});

export function Byline({ author, createdAt }: { author: Author; createdAt: string }) {
  return (
    <div className="flex min-w-0 items-center gap-space-1 whitespace-nowrap">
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
      <span className="min-w-0 truncate text-secondary">@{author.handle}</span>
      <span className="shrink-0 text-secondary" aria-hidden="true">
        ·
      </span>
      <Tooltip content={fullDate.format(new Date(createdAt))}>
        <time className="shrink-0 text-secondary hover:underline" dateTime={createdAt} tabIndex={0}>
          {relativeTime(createdAt)}
        </time>
      </Tooltip>
    </div>
  );
}
