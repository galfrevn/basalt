import { isSameSurface, type List, type Surface } from "@basalt/sdk";
import { List as ListIcon } from "lucide-react";
import { Skeleton } from "@/components/arc/skeleton/skeleton";
import { SizedImage } from "@/components/image";
import { useSnapshotValue } from "@/host/context";
import { columnWidth } from "@/styles/images";
import { compactNumber } from "@/timeline/number";
import { Timeline } from "@/timeline/timeline";
import { Empty } from "./empty";

function count(value: number, noun: string): string {
  return `${compactNumber(value)} ${value === 1 ? noun : `${noun}s`}`;
}

function ListHeader({ list }: { list: List }) {
  const counts = [
    list.members === null ? null : count(list.members, "member"),
    list.followers === null ? null : count(list.followers, "follower"),
  ].filter((part): part is string => part !== null);
  const width = useSnapshotValue((snapshot) => columnWidth[snapshot.preferences.layout.width]);
  return (
    <div className="border-b border-border">
      <div className="relative aspect-profile-banner overflow-hidden bg-surface-muted">
        {list.banner && (
          <SizedImage
            className="size-full object-cover"
            address={list.banner}
            size={width}
            alt=""
          />
        )}
      </div>
      <div className="flex flex-col gap-space-2 reading-padding py-space-3">
        <p className="text-2xl font-bold tracking-display text-foreground">{list.name}</p>
        {list.description !== null && (
          <p className="text-balance text-foreground">{list.description}</p>
        )}
        {list.owner && (
          <p className="flex min-w-0 items-center gap-space-1 text-secondary">
            <span className="min-w-0 truncate font-bold text-foreground">{list.owner.name}</span>
            <span className="min-w-0 truncate">@{list.owner.handle}</span>
          </p>
        )}
        {counts.length > 0 && <p className="text-secondary tabular-nums">{counts.join(" · ")}</p>}
      </div>
    </div>
  );
}

export function ListScreen({ surface }: { surface: Extract<Surface, { kind: "list" }> }) {
  const header = useSnapshotValue((snapshot) =>
    isSameSurface(snapshot.surface, surface) ? snapshot.header : null,
  );
  const list = header?.kind === "list" ? header : null;
  return (
    <Timeline
      surface={surface}
      title={list?.name ?? "List"}
      header={
        list ? (
          <ListHeader list={list} />
        ) : (
          <Skeleton label="Loading list" className="px-space-4 py-space-3" />
        )
      }
      empty={
        <Empty
          icon={ListIcon}
          heading="No posts in this list"
          description="Posts from its members will show up here."
        />
      }
    />
  );
}
