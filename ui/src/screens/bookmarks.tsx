import type { Surface } from "@basalt/sdk";
import { Bookmark } from "lucide-react";
import { Timeline } from "@/timeline/timeline";
import { Empty } from "./empty";

export function BookmarksScreen({ surface }: { surface: Extract<Surface, { kind: "bookmarks" }> }) {
  return (
    <Timeline
      surface={surface}
      title="Bookmarks"
      empty={
        <Empty
          icon={Bookmark}
          heading="No bookmarks to show"
          description="Posts you save will show up here."
        />
      }
    />
  );
}
