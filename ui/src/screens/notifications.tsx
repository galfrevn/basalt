import type { Surface } from "@basalt/sdk";
import { Button } from "@/components/arc/button/button";
import { useHost } from "@/host/context";
import { NotificationTimeline } from "@/timeline/notifications";
import { Empty } from "./empty";
import { SurfaceTabs } from "./tabs";
import { glyph } from "@/styles/glyphs";

export function NotificationsScreen({
  surface,
}: {
  surface: Extract<Surface, { kind: "notifications" }>;
}) {
  const host = useHost();
  const isMentions = surface.tab === "mentions";
  const author = isMentions && surface.mentions.kind === "author" ? surface.mentions.handle : null;
  const allMentions: Surface = {
    kind: "notifications",
    tab: "mentions",
    mentions: { kind: "everyone" },
  };
  return (
    <NotificationTimeline
      surface={surface}
      title={author === null ? "Notifications" : `@${author}`}
      label="Notifications"
      {...(author === null
        ? {}
        : {
            crumbs: [{ title: "Mentions", open: () => host.navigation.select(allMentions) }],
          })}
      tabs={<SurfaceTabs surface={surface} label="Notifications" />}
      empty={
        <Empty
          icon={glyph.bell}
          heading={
            author !== null
              ? `No mentions from @${author}`
              : isMentions
                ? "No mentions yet"
                : "No notifications to show"
          }
          description={
            author !== null
              ? "Mentions of you by this person will show up here."
              : isMentions
                ? "Replies and mentions of you will show up here."
                : "Likes, reposts and new followers will show up here."
          }
          {...(author === null
            ? {}
            : {
                action: (
                  <Button variant="secondary" size="sm" onClick={() => void host.feed.loadMore()}>
                    Load more mentions
                  </Button>
                ),
              })}
        />
      }
    />
  );
}
