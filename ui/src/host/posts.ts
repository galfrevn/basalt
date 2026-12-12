import {
  digestEntries,
  type Entry,
  type Post,
  type PostIdentifier,
  type Snapshot,
} from "@basalt/sdk";

function postsOf(entries: readonly Entry[]): Post[] {
  return entries.flatMap((entry) => {
    const post =
      entry.kind === "post"
        ? entry.post
        : entry.kind === "notification"
          ? entry.notification.post
          : null;
    return post ? [post, ...(post.quote ? [post.quote] : [])] : [];
  });
}

export function findEntry(snapshot: Snapshot, identifier: string): Entry | undefined {
  return [snapshot.feed, ...snapshot.kept.map((kept) => kept.feed)]
    .flatMap((feed) => feed.entries)
    .concat(digestEntries(snapshot))
    .find((entry) => entry.identifier === identifier);
}

export function findPost(snapshot: Snapshot, identifier: PostIdentifier): Post | undefined {
  return [snapshot.feed, ...snapshot.kept.map((kept) => kept.feed)]
    .flatMap((feed) => postsOf(feed.entries))
    .concat(postsOf(digestEntries(snapshot)))
    .find((post) => post.identifier === identifier);
}
