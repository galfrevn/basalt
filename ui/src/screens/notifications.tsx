import type { Surface } from "@basalt/sdk";
import { Bell } from "lucide-react";
import { NotificationTimeline } from "@/timeline/notifications";
import { Empty } from "./empty";
import { SurfaceTabs } from "./tabs";

export function NotificationsScreen({
  surface,
}: {
  surface: Extract<Surface, { kind: "notifications" }>;
}) {
  const isMentions = surface.tab === "mentions";
  return (
    <NotificationTimeline
      surface={surface}
      title="Notifications"
      tabs={<SurfaceTabs surface={surface} label="Notifications" />}
      empty={
        <Empty
          icon={Bell}
          heading={isMentions ? "No mentions yet" : "No notifications to show"}
          description={
            isMentions
              ? "Replies and mentions of you will show up here."
              : "Likes, reposts and new followers will show up here."
          }
        />
      }
    />
  );
}
