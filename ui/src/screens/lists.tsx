import type { Entry, List, Surface } from "@basalt/sdk";
import { memo, useCallback } from "react";
import { Avatar } from "@/components/arc/avatar/avatar";
import type { FeedRow } from "@/components/feed/feed";
import { SizedImage } from "@/components/image";
import { useHost, useSurfaceFeed } from "@/host/context";
import { classes } from "@/styles/classes";
import { iconSize, stroke } from "@/styles/icons";
import { Timeline } from "@/timeline/timeline";
import { Empty } from "./empty";
import { Icon } from "@/components/icon";
import { glyph } from "@/styles/glyphs";

const emptyEntries: readonly Entry[] = [];
const iconThumbnail = 44;
const rowHeight = 62;

function ListThumbnail({ list }: { list: List }) {
  return (
    <span className="relative grid size-icon-control shrink-0 place-items-center overflow-hidden rounded-thumbnail bg-surface-muted">
      {list.banner ? (
        <SizedImage
          className="size-full object-cover"
          address={list.banner}
          size={iconThumbnail}
          alt=""
        />
      ) : (
        <Icon
          glyph={glyph.list}
          className="text-foreground opacity-55"
          size={iconSize.rail}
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
  const open = () => host.navigation.open({ kind: "list", identifier: list.identifier });
  return (
    <div className={classes("px-space-2", !isSectionStart && "pt-hair-gap")}>
      {isSectionStart && entry.section !== null && (
        <h2
          className={classes(
            "px-space-2 pb-snug text-sm font-semibold text-secondary",
            position > 1 ? "pt-space-5" : "pt-space-3",
          )}
        >
          {entry.section}
        </h2>
      )}
      <article
        className={classes(
          "flex cursor-pointer items-center gap-space-3 rounded-thumbnail p-space-2 transition-colors ease-standard motion-reduce:transition-none",
          isSelected ? "bg-surface-muted shadow-ring-subtle" : "hover:bg-row-hover",
        )}
        data-selected={isSelected || undefined}
        aria-current={isSelected || undefined}
        aria-label={`Open the list ${list.name}${list.isPrivate ? ", private" : ""}`}
        aria-posinset={position}
        aria-setsize={total}
        tabIndex={0}
        onClick={open}
        onKeyDown={(event) => {
          if (
            event.target === event.currentTarget &&
            (event.key === " " || event.key === "Enter")
          ) {
            event.preventDefault();
            event.stopPropagation();
            if (event.key === "Enter") open();
            else host.selection.set(entry.identifier);
          }
        }}
      >
        <ListThumbnail list={list} />
        <div className="flex min-w-0 flex-1 flex-col gap-micro">
          <div className="flex min-w-0 items-center gap-snug">
            <span className="min-w-0 truncate text-label font-semibold text-foreground">
              {list.name}
            </span>
            {list.isPrivate && (
              <Icon
                glyph={glyph.lock}
                className="shrink-0 text-muted"
                size={iconSize.glyph}
                strokeWidth={stroke.strong}
                aria-hidden="true"
              />
            )}
          </div>
          {(list.owner ?? summary !== null) && (
            <div className="flex min-w-0 items-center gap-snug text-xs text-muted">
              {list.owner && (
                <>
                  <Avatar
                    className="size-4! shrink-0 rounded-pill border-0! bg-placeholder! text-2xs!"
                    name={list.owner.name}
                    {...(list.owner.avatar ? { src: list.owner.avatar } : {})}
                    aria-hidden="true"
                  />
                  <span className="min-w-0 truncate">@{list.owner.handle}</span>
                </>
              )}
              {summary !== null && <span className="min-w-0 truncate">· {summary}</span>}
            </div>
          )}
        </div>
        <Icon
          glyph={glyph.chevronRight}
          className="shrink-0 text-muted"
          size={iconSize.action}
          strokeWidth={stroke.strong}
          aria-hidden="true"
        />
      </article>
    </div>
  );
});

function estimateListRow(entry: Entry): number {
  return entry.kind === "list" ? rowHeight : 0;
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
          icon={glyph.list}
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
