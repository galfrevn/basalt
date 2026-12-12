import type { Fragment, PersonEntry } from "@basalt/sdk";
import { BadgeCheck } from "lucide-react";
import { memo } from "react";
import { ExpandableText } from "@/components/arc/expandable-text/expandable-text";
import { useHost } from "@/host/context";
import { classes } from "@/styles/classes";
import { stroke } from "@/styles/icons";
import { AuthorAvatar } from "@/timeline/author";
import { compactNumber } from "@/timeline/number";
import { Fragments, hasText } from "@/timeline/text";

const bioLines = 2;

function Bio({ bio }: { bio: Fragment[] }) {
  if (!hasText(bio)) return null;
  return (
    <ExpandableText
      className="text-base! text-secondary! [&>button]:font-normal! [&>button]:text-link!"
      lines={bioLines}
      moreLabel="Show more"
      lessLabel="Show less"
    >
      <div className="whitespace-pre-wrap wrap-break-word">
        <Fragments fragments={bio} />
      </div>
    </ExpandableText>
  );
}

export const PersonRow = memo(function PersonRow({
  entry,
  isSelected,
}: {
  entry: PersonEntry;
  isSelected: boolean;
}) {
  const host = useHost();
  const { person } = entry;
  const open = () => host.navigation.open({ kind: "profile", handle: person.handle, tab: "posts" });
  return (
    <article
      className={classes(
        "cursor-pointer border-b border-border px-space-4 pt-post-top pb-post-bottom transition-colors ease-standard motion-reduce:transition-none [--focus-outline-offset:var(--focus-outline-inset)]",
        isSelected ? "bg-selection shadow-selected" : "hover:bg-hover",
      )}
      data-selected={isSelected || undefined}
      aria-label={`${person.name}, @${person.handle}`}
      aria-current={isSelected || undefined}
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
      <div className="flex items-start gap-space-2">
        <AuthorAvatar author={person} className="size-avatar! text-sm!" />
        <div className="min-w-0 flex-1">
          <div className="flex min-w-0 items-center gap-badge-gap">
            <span className="min-w-0 truncate text-base font-bold text-foreground">
              {person.name}
            </span>
            {person.isVerified && (
              <BadgeCheck
                className="size-badge shrink-0 text-background"
                fill="var(--accent)"
                strokeWidth={stroke.strong}
                role="img"
                aria-label="Verified"
              />
            )}
          </div>
          <div className="truncate text-base text-secondary">@{person.handle}</div>
          <Bio bio={person.bio} />
          {person.followers !== null && (
            <div className="text-base text-secondary">{`${compactNumber(person.followers)} followers`}</div>
          )}
        </div>
      </div>
    </article>
  );
});
