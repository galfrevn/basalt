import type { Reason } from "@basalt/sdk";
import { Badge } from "@/components/arc/badge/badge";
import { Avatar } from "@/components/arc/avatar/avatar";
import { Drawer, DrawerContent } from "@/components/arc/drawer/drawer";
import { EmptyState } from "@/components/arc/empty-state/empty-state";
import { useHost, usePanel, useSnapshot } from "@/host/context";
import { PostText } from "@/timeline/text";
import { useReturnFocus } from "./focus";

function reasonLabel(reason: Reason): string {
  if (reason.kind === "promoted") return "Ad";
  if (reason.kind === "bait") return "Engagement bait";
  return "Word";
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
          <ul>
            {feed.filtered.map(({ entry, reason }) => (
              <li
                className="border-b border-border-subtle py-space-4 last:border-b-0"
                key={entry.identifier}
              >
                <Badge size="sm">{reasonLabel(reason)}</Badge>
                {reason.kind !== "promoted" && (
                  <span className="ml-space-2 text-sm text-secondary">
                    "{reason.kind === "bait" ? reason.phrase : reason.word}"
                  </span>
                )}
                <div className="mt-space-3 flex min-w-0 items-start gap-space-2">
                  <Avatar
                    className="size-avatar-preview!"
                    name={entry.post.author.name}
                    {...(entry.post.author.avatar ? { src: entry.post.author.avatar } : {})}
                  />
                  <div className="min-w-0 flex-1">
                    <div className="flex min-w-0 gap-space-1 text-sm">
                      <span className="truncate font-medium">{entry.post.author.name}</span>
                      <span className="truncate text-secondary">@{entry.post.author.handle}</span>
                    </div>
                    <PostText className="line-clamp-2 text-sm" fragments={entry.post.text} />
                  </div>
                </div>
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
