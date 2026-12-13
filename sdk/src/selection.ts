import type { Context } from "./context";
import { digestEntries } from "./digest";
import type { Entry, Post } from "./model";
import { feedOf, shownSurface } from "./surface";

export function selectedEntry(context: Context): Entry | undefined {
  const { snapshot } = context;
  const feed = feedOf(snapshot, shownSurface(context.navigation.current));
  return [...(feed?.entries ?? []), ...digestEntries(snapshot)].find(
    (candidate) => candidate.identifier === context.selection.current,
  );
}

export function selectedPost(context: Context): Post | undefined {
  const entry = selectedEntry(context);
  if (entry?.kind === "post") return entry.post;
  if (entry?.kind === "notification") return entry.notification.post ?? undefined;
  return undefined;
}
