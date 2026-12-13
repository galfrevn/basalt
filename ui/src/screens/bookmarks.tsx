import type { Surface } from "@basalt/sdk";
import { useSnapshotValue } from "@/host/context";
import { wholeNumber } from "@/timeline/number";
import { Timeline } from "@/timeline/timeline";
import { Empty } from "./empty";
import { glyph } from "@/styles/glyphs";

export function BookmarksScreen({ surface }: { surface: Extract<Surface, { kind: "bookmarks" }> }) {
  const saved = useSnapshotValue((snapshot) => snapshot.savedPosts);
  return (
    <Timeline
      surface={surface}
      title="Bookmarks"
      {...(saved === null ? {} : { count: `${wholeNumber(saved)} saved` })}
      empty={
        <Empty
          icon={glyph.bookmark}
          heading="Save posts to read later"
          description="Posts you save will show up here, ready when you are."
        />
      }
    />
  );
}
