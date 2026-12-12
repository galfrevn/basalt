import type { Context } from "./context";
import type { Post } from "./model";

export function selectedPost(context: Context): Post | undefined {
  const entry = context.snapshot.feed.entries.find(
    (candidate) => candidate.identifier === context.selection.current,
  );
  return entry?.kind === "post" ? entry.post : undefined;
}
