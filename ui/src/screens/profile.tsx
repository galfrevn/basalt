import type { Surface } from "@basalt/sdk";
import { UserRound } from "lucide-react";
import { Timeline } from "@/timeline/timeline";
import { Empty, Unopened } from "./empty";
import { SurfaceTabs } from "./tabs";

export function ProfileScreen({
  surface,
}: {
  surface: Extract<Surface, { kind: "profile" }> | null;
}) {
  if (surface === null)
    return (
      <Unopened
        title="Profile"
        icon={UserRound}
        heading="Your profile"
        description="Your posts, replies and media will show up here."
      />
    );
  return (
    <Timeline
      surface={surface}
      title={`@${surface.handle}`}
      tabs={<SurfaceTabs surface={surface} label="Profile" />}
      empty={
        <Empty
          icon={UserRound}
          heading="A profile"
          description="Their posts, replies and media will show up here."
        />
      }
    />
  );
}
