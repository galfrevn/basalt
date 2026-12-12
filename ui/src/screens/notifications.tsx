import type { Surface } from "@basalt/sdk";
import { Bell } from "lucide-react";
import { Timeline } from "@/timeline/timeline";
import { Empty } from "./empty";
import { SurfaceTabs } from "./tabs";

export function NotificationsScreen({
  surface,
}: {
  surface: Extract<Surface, { kind: "notifications" }>;
}) {
  return (
    <Timeline
      surface={surface}
      title="Notifications"
      tabs={<SurfaceTabs surface={surface} label="Notifications" />}
      empty={
        <Empty
          icon={Bell}
          heading="No notifications to show"
          description="Mentions, replies and new followers will show up here."
        />
      }
    />
  );
}
