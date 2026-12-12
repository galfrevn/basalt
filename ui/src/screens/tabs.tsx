import { surfaceKey, surfaceTabs, type Surface } from "@basalt/sdk";
import { memo } from "react";
import SegmentedControl from "@/components/arc/segmented-control/segmented-control";
import { useHost } from "@/host/context";

const titles: Readonly<Record<string, string>> = {
  forYou: "For you",
  following: "Following",
  posts: "Posts",
  replies: "Replies",
  media: "Media",
  top: "Top",
  latest: "Latest",
  people: "People",
  all: "All",
  mentions: "Mentions",
};

function tabOf(surface: Surface): string {
  return "tab" in surface ? surface.tab : surface.kind;
}

export const SurfaceTabs = memo(function SurfaceTabs({
  surface,
  label,
}: {
  surface: Surface;
  label: string;
}) {
  const host = useHost();
  const tabs = surfaceTabs(surface);
  return (
    <div className="px-space-4 pb-space-2">
      <SegmentedControl
        label={label}
        fullWidth
        value={surfaceKey(surface)}
        options={tabs.map((tab) => ({ value: surfaceKey(tab), label: titles[tabOf(tab)] ?? "" }))}
        onValueChange={(value) => {
          const chosen = tabs.find((tab) => surfaceKey(tab) === value);
          if (chosen) host.navigation.select(chosen);
        }}
      />
    </div>
  );
});
