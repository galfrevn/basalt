import type { Fragment, Portrait } from "@basalt/sdk";
import { BadgeCheck } from "lucide-react";
import { Avatar } from "@/components/arc/avatar/avatar";
import { useHost } from "@/host/context";
import { stroke } from "@/styles/icons";
import { avatarSize } from "@/styles/images";
import { fragmentLabel, hasText } from "@/timeline/text";

function Bio({ fragments }: { fragments: Fragment[] }) {
  return (
    <p className="m-0 line-clamp-4 whitespace-pre-wrap wrap-break-word text-label leading-label text-foreground">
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
      <strong className="font-semibold text-foreground">{value.toLocaleString()}</strong> {label}
    </span>
  );
}

export function PersonCard({ handle, portrait }: { handle: string; portrait: Portrait | null }) {
  const host = useHost();
  if (portrait === null)
    return <div className="truncate text-base font-bold text-foreground">@{handle}</div>;
  return (
    <div className="flex flex-col gap-cozy">
      <div className="flex items-start justify-between gap-space-2">
        <Avatar
          className="size-avatar-hovercard! shrink-0 border-0! bg-placeholder! text-heading! font-semibold! text-foreground! after:pointer-events-none after:absolute after:inset-0 after:rounded-pill after:shadow-hairline"
          name={portrait.name}
          {...(portrait.avatar
            ? { src: host.transport.image(portrait.avatar, avatarSize.hovercard) }
            : {})}
        />
        <button
          className="pressable flex h-title-action shrink-0 cursor-pointer items-center rounded-pill px-space-3 text-xs font-medium text-foreground shadow-ring transition-colors ease-standard hover:bg-control-hover motion-reduce:transition-none"
          type="button"
          onClick={() =>
            host.navigation.open({ kind: "profile", handle: portrait.handle, tab: "posts" })
          }
        >
          Open profile
        </button>
      </div>
      <div className="flex min-w-0 flex-col gap-badge-gap">
        <div className="flex min-w-0 items-center gap-badge-gap">
          <span className="min-w-0 truncate text-heading leading-metric font-semibold tracking-title text-foreground">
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
        <div className="flex min-w-0 items-center gap-snug text-sm text-muted">
          <span className="min-w-0 truncate">@{portrait.handle}</span>
          {portrait.isFollowingReader && (
            <span className="shrink-0 rounded-chip bg-surface px-chip-inset py-px text-caption font-semibold text-secondary">
              Follows you
            </span>
          )}
        </div>
      </div>
      {hasText(portrait.bio) && <Bio fragments={portrait.bio} />}
      {(portrait.following !== null || portrait.followers !== null) && (
        <div className="flex flex-wrap items-center gap-x-space-4 text-sm text-muted tabular-nums">
          {portrait.following !== null && <Count value={portrait.following} label="Following" />}
          {portrait.followers !== null && <Count value={portrait.followers} label="Followers" />}
        </div>
      )}
    </div>
  );
}
