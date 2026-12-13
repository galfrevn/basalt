import type { EntryIdentifier } from "@basalt/sdk";

import { useCurrentSelection, useLayoutValue, useSnapshotValue } from "@/host/context";
import { Sidebar } from "@/shell/sidebar";
import { Post } from "@/timeline/post";
import type { Piece } from "./artboard";

function PostPiece({ entry }: { entry: EntryIdentifier }) {
  const shown = useSnapshotValue((snapshot) =>
    snapshot.feed.entries.find((candidate) => candidate.identifier === entry),
  );
  const selected = useCurrentSelection();
  if (shown?.kind !== "post") return null;
  return (
    <div className="h-full overflow-hidden bg-surface">
      <Post entry={shown} position={1} total={1} isSelected={selected === entry} />
    </div>
  );
}

function SidebarPiece() {
  const isCollapsed = useLayoutValue((layout) => layout.isSidebarCollapsed);
  return (
    <div className="group/sidebar h-full" data-collapsed={isCollapsed || undefined}>
      <Sidebar />
    </div>
  );
}

export function PieceView({ piece }: { piece: Piece }) {
  return piece.kind === "post" ? <PostPiece entry={piece.entry} /> : <SidebarPiece />;
}
