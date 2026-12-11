import type { Reason } from "@basalt/sdk";
import { Badge } from "@/components/arc/badge/badge";
import { Drawer, DrawerContent } from "@/components/arc/drawer/drawer";
import { EmptyState } from "@/components/arc/empty-state/empty-state";
import { useHost, usePanel, useSnapshot } from "@/host/context";
import { PostText } from "@/timeline/text";
import { useReturnFocus } from "./focus";

function reasonLabel(reason: Reason): string {
  if (reason.kind === "promoted") return "Ad";
  if (reason.kind === "bait") return `Engagement bait: "${reason.phrase}"`;
  return `Word: "${reason.word}"`;
}

export function Filtered() {
  const host = useHost();
  const focus = useReturnFocus();
  const panel = usePanel();
  const { feed } = useSnapshot();
  return (
    <Drawer
      open={panel === "filtered"}
      onOpenChange={(open) => {
        if (!open && host.panels.open === "filtered") host.panels.toggle("filtered");
      }}
    >
      <DrawerContent
        {...focus}
        title={`Filtered (${feed.filtered.length})`}
        description="Hidden before they reached your timeline"
        side="right"
      >
        {feed.filtered.length ? (
          <ul className="filtered-list">
            {feed.filtered.map(({ entry, reason }) => (
              <li key={entry.identifier}>
                <Badge size="sm">{reasonLabel(reason)}</Badge>
                <div className="author-line">
                  <span className="author-name">{entry.post.author.name}</span>
                  <span className="secondary">@{entry.post.author.handle}</span>
                </div>
                <PostText fragments={entry.post.text} />
              </li>
            ))}
          </ul>
        ) : (
          <EmptyState
            title="Nothing filtered"
            description="Posts hidden by your filters will appear here."
          />
        )}
      </DrawerContent>
    </Drawer>
  );
}
