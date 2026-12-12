import type { Surface } from "@basalt/sdk";
import { Timeline } from "@/timeline/timeline";
import { SurfaceTabs } from "./tabs";

function Nothing() {
  return (
    <div className="mx-auto flex max-w-sm flex-col gap-space-2 px-space-8 py-space-16 text-center">
      <h2 className="text-3xl font-bold tracking-display text-foreground">Nothing to read yet</h2>
      <p className="text-base text-balance text-secondary">
        When the people you follow post, it shows up here, without the noise.
      </p>
    </div>
  );
}

export function HomeScreen({ surface }: { surface: Extract<Surface, { kind: "home" }> }) {
  return (
    <Timeline
      surface={surface}
      title="Home"
      tabs={<SurfaceTabs surface={surface} label="Home timeline" />}
      empty={<Nothing />}
      notice
    />
  );
}
