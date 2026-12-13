import { isSameSurface, type List, type Surface } from "@basalt/sdk";
import { Avatar } from "@/components/arc/avatar/avatar";
import { Skeleton } from "@/components/arc/skeleton/skeleton";
import { SizedImage } from "@/components/image";
import { useHost, useSnapshotValue } from "@/host/context";
import { iconSize, stroke } from "@/styles/icons";
import { compactNumber } from "@/timeline/number";
import { Timeline } from "@/timeline/timeline";
import { Empty } from "./empty";
import { Icon } from "@/components/icon";
import { glyph } from "@/styles/glyphs";

const thumbnail = 72;

function count(value: number, noun: string): string {
  return `${compactNumber(value)} ${value === 1 ? noun : `${noun}s`}`;
}

function ListHeader({ list }: { list: List }) {
  const counts = [];
  if (list.members !== null) counts.push(count(list.members, "member"));
  if (list.followers !== null) counts.push(count(list.followers, "follower"));
  return (
    <div className="flex items-center gap-space-4 border-b border-border-subtle px-space-4 pt-space-4 pb-header-bottom">
      <span className="relative grid size-thumbnail-large shrink-0 place-items-center overflow-hidden rounded-surface bg-surface-muted">
        {list.banner ? (
          <SizedImage
            className="size-full object-cover"
            address={list.banner}
            size={thumbnail}
            alt=""
          />
        ) : (
          <Icon
            glyph={glyph.list}
            className="text-foreground opacity-55"
            size={iconSize.feature}
            strokeWidth={stroke.regular}
            aria-hidden="true"
          />
        )}
      </span>
      <div className="flex min-w-0 flex-1 flex-col gap-space-1">
        <span className="text-xl font-semibold tracking-display text-foreground">{list.name}</span>
        {list.description !== null && (
          <span className="text-label text-foreground">{list.description}</span>
        )}
        <span className="flex min-w-0 items-center gap-snug text-sm leading-row text-muted tabular-nums">
          {list.owner && (
            <>
              <Avatar
                className="size-4! shrink-0 rounded-pill border-0! bg-placeholder! text-2xs!"
                name={list.owner.name}
                {...(list.owner.avatar !== null ? { src: list.owner.avatar } : {})}
                aria-hidden="true"
              />
              <b className="font-semibold text-foreground">{list.owner.name}</b>
              <span className="min-w-0 truncate">@{list.owner.handle}</span>
            </>
          )}
          {counts.length > 0 && <span>· {counts.join(" · ")}</span>}
        </span>
      </div>
    </div>
  );
}

export function ListScreen({ surface }: { surface: Extract<Surface, { kind: "list" }> }) {
  const host = useHost();
  const header = useSnapshotValue((snapshot) =>
    isSameSurface(snapshot.surface, surface) ? snapshot.header : null,
  );
  const list = header?.kind === "list" ? header : null;
  return (
    <Timeline
      surface={surface}
      title={list?.name ?? "List"}
      crumbs={[{ title: "Lists", open: () => host.navigation.go("lists") }]}
      header={
        list ? (
          <ListHeader list={list} />
        ) : (
          <Skeleton label="Loading list" className="px-space-4 py-space-3" />
        )
      }
      empty={
        <Empty
          icon={glyph.list}
          heading="No posts in this list"
          description="Posts from its members will show up here."
        />
      }
    />
  );
}
