import type { Fragment, PersonEntry } from "@basalt/sdk";
import { BadgeCheck } from "lucide-react";
import { memo } from "react";
import { useHost } from "@/host/context";
import { classes } from "@/styles/classes";
import { stroke } from "@/styles/icons";
import { avatarSize } from "@/styles/images";
import { AuthorAvatar } from "@/timeline/author";
import { compactNumber } from "@/timeline/number";
import { Fragments, hasText } from "@/timeline/text";

function Bio({ bio }: { bio: Fragment[] }) {
  if (!hasText(bio)) return null;
  return (
    <div className="mt-space-1 line-clamp-2 whitespace-pre-wrap wrap-break-word text-label text-foreground">
      <Fragments fragments={bio} />
    </div>
  );
}

const PersonBody = memo(function PersonBody({ person }: { person: PersonEntry["person"] }) {
  return (
    <div className="flex items-start gap-space-3">
      <AuthorAvatar author={person} size={avatarSize.row} className="size-avatar-row! text-sm!" />
      <div className="flex min-w-0 flex-1 flex-col gap-badge-gap">
        <div className="flex min-w-0 items-center gap-badge-gap">
          <span className="min-w-0 truncate text-label font-semibold text-foreground">
            {person.name}
          </span>
          {person.isVerified && (
            <BadgeCheck
              className="size-verified shrink-0 text-background"
              fill="var(--accent)"
              strokeWidth={stroke.strong}
              role="img"
              aria-label="Verified"
            />
          )}
        </div>
        <div className="truncate text-sm text-muted">@{person.handle}</div>
        <Bio bio={person.bio} />
      </div>
      {person.followers !== null && (
        <span className="shrink-0 text-xs tabular-nums whitespace-nowrap text-muted">
          {`${compactNumber(person.followers)} followers`}
        </span>
      )}
    </div>
  );
});

export const PersonRow = memo(function PersonRow({
  entry,
  position,
  total,
  isSelected,
}: {
  entry: PersonEntry;
  position: number;
  total: number;
  isSelected: boolean;
}) {
  const host = useHost();
  const { person } = entry;
  const open = () => host.navigation.open({ kind: "profile", handle: person.handle, tab: "posts" });
  return (
    <article
      className={classes(
        "cursor-pointer border-b border-border-subtle px-space-4 py-person-row transition-colors ease-standard motion-reduce:transition-none [--focus-outline-offset:var(--focus-outline-inset)]",
        isSelected && "bg-selection shadow-selected",
      )}
      data-selected={isSelected || undefined}
      aria-label={`${person.name}, @${person.handle}`}
      aria-current={isSelected || undefined}
      aria-posinset={position}
      aria-setsize={total}
      tabIndex={0}
      onClick={(event) => {
        if ((event.target as HTMLElement).closest("a, button")) return;
        host.selection.set(entry.identifier);
        open();
      }}
      onKeyDown={(event) => {
        if (event.target === event.currentTarget && (event.key === " " || event.key === "Enter")) {
          event.preventDefault();
          event.stopPropagation();
          host.selection.set(entry.identifier);
          open();
        }
      }}
    >
      <PersonBody person={person} />
    </article>
  );
});
