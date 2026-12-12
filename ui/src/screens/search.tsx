import type { Surface } from "@basalt/sdk";
import { Search } from "lucide-react";
import { Timeline } from "@/timeline/timeline";
import { Empty, Unopened } from "./empty";
import { SurfaceTabs } from "./tabs";

export function SearchScreen({
  surface,
}: {
  surface: Extract<Surface, { kind: "search" }> | null;
}) {
  if (surface === null)
    return (
      <Unopened
        title="Search"
        icon={Search}
        heading="Search posts and people"
        description="Results will show up here."
      />
    );
  return (
    <Timeline
      surface={surface}
      title={surface.query}
      tabs={<SurfaceTabs surface={surface} label="Search results" />}
      empty={<Empty icon={Search} heading="No results" description="Try other words." />}
    />
  );
}
