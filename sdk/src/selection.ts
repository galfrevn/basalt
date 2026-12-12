import type { Context } from "./context";
import { digestEntries } from "./digest";
import type { Post } from "./model";

export function selectedPost(context: Context): Post | undefined {
  const { snapshot } = context;
  const entry = [...snapshot.feed.entries, ...digestEntries(snapshot)].find(
    (candidate) => candidate.identifier === context.selection.current,
  );
  return entry?.kind === "post" ? entry.post : undefined;
}
