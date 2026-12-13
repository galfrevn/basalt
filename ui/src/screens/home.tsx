import type { Surface } from "@basalt/sdk";
import { House } from "lucide-react";
import { memo } from "react";
import { DigestPill } from "@/digest/pill";
import { ContextToggle } from "@/shell/frame";
import { Timeline } from "@/timeline/timeline";
import { Empty } from "./empty";
import { SurfaceTabs } from "./tabs";

const actions = (
  <>
    <DigestPill />
    <ContextToggle />
  </>
);

export const HomeScreen = memo(function HomeScreen({
  surface,
}: {
  surface: Extract<Surface, { kind: "home" }>;
}) {
  return (
    <Timeline
      surface={surface}
      title="Home"
      tabs={<SurfaceTabs surface={surface} label="Home timeline" />}
      empty={
        <Empty
          icon={House}
          heading="Nothing to read yet"
          description="When the people you follow post, it shows up here, without the noise."
        />
      }
      notice
      actions={actions}
    />
  );
});
