import type { Context } from "./context";
import { digestEntries } from "./digest";
import type { Post } from "./model";
import { feedOf, shownSurface } from "./surface";

export function selectedPost(context: Context): Post | undefined {
  const { snapshot } = context;
  const feed = feedOf(snapshot, shownSurface(context.navigation.current));
  const entry = [...(feed?.entries ?? []), ...digestEntries(snapshot)].find(
    (candidate) => candidate.identifier === context.selection.current,
  );
  return entry?.kind === "post" ? entry.post : undefined;
}
