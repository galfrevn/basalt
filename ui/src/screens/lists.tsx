import type { Entry, List, Surface } from "@basalt/sdk";
import { List as ListIcon, Lock } from "lucide-react";
import { memo, useCallback } from "react";
import { Avatar } from "@/components/arc/avatar/avatar";
import type { FeedRow } from "@/components/feed/feed";
import { SizedImage } from "@/components/image";
import { useHost, useSurfaceFeed } from "@/host/context";
import { classes } from "@/styles/classes";
import { iconSize, stroke } from "@/styles/icons";
import { avatarSize, bannerRatio, thumbnailSize } from "@/styles/images";
import { Timeline } from "@/timeline/timeline";
import { Empty } from "./empty";

const emptyEntries: readonly Entry[] = [];

function ListThumbnail({ list }: { list: List }) {
  return (
    <span className="relative grid size-thumbnail shrink-0 place-items-center overflow-hidden rounded-thumbnail border border-border bg-surface-muted">
      {list.banner ? (
        <SizedImage
          className="size-full object-cover"
          address={list.banner}
          size={thumbnailSize * bannerRatio}
          alt=""
        />
      ) : (
        <ListIcon
          className="text-muted"
          size={iconSize.regular}
          strokeWidth={stroke.regular}
          aria-hidden="true"
        />
      )}
    </span>
  );
}

const ListRow = memo(function ListRow({
  entry,
  position,
  total,
  isSelected,
  isSectionStart,
}: {
  entry: Entry;
  position: number;
  total: number;
  isSelected: boolean;
  isSectionStart: boolean;
}) {
  const host = useHost();
  if (entry.kind !== "list") return null;
  const { list } = entry;
  const summary = list.memberSummary ?? list.followerSummary;
  return (
    <article
      className={classes(
        "border-b border-border [--focus-outline-offset:var(--focus-outline-inset)]",
        isSelected && "bg-selection shadow-selected",
      )}
      data-selected={isSelected || undefined}
      aria-current={isSelected || undefined}
      aria-label={`List ${list.name}`}
      aria-posinset={position}
      aria-setsize={total}
      tabIndex={0}
      onClick={() => host.selection.set(entry.identifier)}
      onKeyDown={(event) => {
        if (event.target === event.currentTarget && (event.key === " " || event.key === "Enter")) {
          event.preventDefault();
          event.stopPropagation();
          host.selection.set(entry.identifier);
          if (event.key === "Enter")
            host.navigation.open({ kind: "list", identifier: list.identifier });
        }
      }}
    >
      {isSectionStart && entry.section !== null && (
        <h2 className="reading-padding pt-space-4 pb-space-1 text-lg font-bold text-foreground">
          {entry.section}
        </h2>
      )}
      <button
        className="flex w-full cursor-pointer items-start gap-space-3 reading-padding py-space-3 text-left transition-colors ease-standard hover:bg-hover active:bg-row-hover motion-reduce:transition-none [--focus-outline-offset:var(--focus-outline-inset)]"
        type="button"
        aria-label={`Open the list ${list.name}${list.isPrivate ? ", private" : ""}`}
        onClick={() => host.navigation.open({ kind: "list", identifier: list.identifier })}
      >
        <ListThumbnail list={list} />
        <div className="min-w-0 flex-1">
          <div className="flex min-w-0 items-center gap-space-1">
            <span className="min-w-0 truncate font-bold text-foreground">{list.name}</span>
            {list.isPrivate && (
              <Lock
                className="size-badge shrink-0 text-secondary"
                strokeWidth={stroke.regular}
                aria-hidden="true"
              />
            )}
          </div>
          {list.owner && (
            <div className="flex min-w-0 items-center gap-space-1 text-secondary">
              <Avatar
                className="size-avatar-small! shrink-0 bg-placeholder! text-2xs!"
                name={list.owner.name}
                aria-hidden="true"
                {...(list.owner.avatar
                  ? { src: host.transport.image(list.owner.avatar, avatarSize.small) }
                  : {})}
              />
              <span className="min-w-0 truncate">@{list.owner.handle}</span>
            </div>
          )}
          {summary !== null && <p className="min-w-0 truncate text-secondary">{summary}</p>}
        </div>
      </button>
    </article>
  );
});

function estimateListRow(entry: Entry): number {
  return entry.kind === "list" ? 96 : 0;
}

export function ListsScreen({ surface }: { surface: Extract<Surface, { kind: "lists" }> }) {
  const entries = useSurfaceFeed(surface)?.entries ?? emptyEntries;
  const renderRow = useCallback(
    (entry: Entry, row: FeedRow) => {
      const previous = entries[row.position - 2];
      const isSectionStart =
        previous === undefined ||
        previous.kind !== "list" ||
        entry.kind !== "list" ||
        previous.section !== entry.section;
      return (
        <ListRow
          entry={entry}
          position={row.position}
          total={row.total}
          isSelected={row.isSelected}
          isSectionStart={isSectionStart}
        />
      );
    },
    [entries],
  );
  return (
    <Timeline
      surface={surface}
      title="Lists"
      empty={
        <Empty
          icon={ListIcon}
          heading="No lists to show"
          description="Lists you make or follow will show up here."
        />
      }
      renderRow={renderRow}
      estimate={estimateListRow}
      isFocusRequired
    />
  );
}
