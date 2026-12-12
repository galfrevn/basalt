import type { Fragment, Portrait } from "@basalt/sdk";
import { BadgeCheck } from "lucide-react";
import { Avatar } from "@/components/arc/avatar/avatar";
import { Badge } from "@/components/arc/badge/badge";
import { useHost } from "@/host/context";
import { stroke } from "@/styles/icons";
import { avatarSize } from "@/styles/images";
import { compactNumber } from "@/timeline/number";
import { fragmentLabel, hasText } from "@/timeline/text";

function Bio({ fragments }: { fragments: Fragment[] }) {
  return (
    <p className="m-0 line-clamp-4 whitespace-pre-wrap wrap-break-word text-base text-foreground">
      {fragments.map((fragment, position) =>
        "target" in fragment ? (
          <span key={position} className="text-link">
            {fragmentLabel(fragment)}
          </span>
        ) : (
          <span key={position}>{fragment.text}</span>
        ),
      )}
    </p>
  );
}

function Count({ value, label }: { value: number; label: string }) {
  return (
    <span>
      <strong className="font-bold text-foreground">{compactNumber(value)}</strong> {label}
    </span>
  );
}

export function PersonCard({ handle, portrait }: { handle: string; portrait: Portrait | null }) {
  const host = useHost();
  if (portrait === null)
    return <div className="truncate text-base font-bold text-foreground">@{handle}</div>;
  return (
    <div className="flex flex-col gap-space-3">
      <Avatar
        className="size-avatar-hovercard! shrink-0 border-0! bg-placeholder! text-lg! text-secondary! after:pointer-events-none after:absolute after:inset-0 after:rounded-pill after:shadow-hairline"
        name={portrait.name}
        {...(portrait.avatar
          ? { src: host.transport.image(portrait.avatar, avatarSize.hovercard) }
          : {})}
      />
      <div className="min-w-0">
        <div className="flex min-w-0 items-center gap-badge-gap">
          <span className="min-w-0 truncate text-lg font-bold text-foreground">
            {portrait.name}
          </span>
          {portrait.isVerified && (
            <BadgeCheck
              className="size-badge shrink-0 text-background"
              fill="var(--accent)"
              strokeWidth={stroke.strong}
              role="img"
              aria-label="Verified"
            />
          )}
        </div>
        <div className="flex min-w-0 items-center gap-space-2 text-base text-secondary">
          <span className="min-w-0 truncate">@{portrait.handle}</span>
          {portrait.isFollowingReader && (
            <Badge tone="neutral" size="sm" pill>
              Follows you
            </Badge>
          )}
        </div>
      </div>
      {hasText(portrait.bio) && <Bio fragments={portrait.bio} />}
      {(portrait.following !== null || portrait.followers !== null) && (
        <div className="flex flex-wrap items-center gap-x-space-4 text-base text-secondary">
          {portrait.following !== null && <Count value={portrait.following} label="Following" />}
          {portrait.followers !== null && <Count value={portrait.followers} label="Followers" />}
        </div>
      )}
    </div>
  );
}
