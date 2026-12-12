import type { Context } from "./context";
import type { Post } from "./model";
import { feedOf, shownSurface } from "./surface";

export function selectedPost(context: Context): Post | undefined {
  const feed = feedOf(context.snapshot, shownSurface(context.navigation.current));
  const entry = feed?.entries.find(
    (candidate) => candidate.identifier === context.selection.current,
  );
  return entry?.kind === "post" ? entry.post : undefined;
}
