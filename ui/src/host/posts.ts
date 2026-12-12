import { digestEntries, type Post, type PostIdentifier, type Snapshot } from "@basalt/sdk";

function postsOf(snapshot: Snapshot): Post[] {
  return [...snapshot.feed.entries, ...digestEntries(snapshot)].flatMap((entry) => {
    const post =
      entry.kind === "post"
        ? entry.post
        : entry.kind === "notification"
          ? entry.notification.post
          : null;
    return post ? [post, ...(post.quote ? [post.quote] : [])] : [];
  });
}

export function findPost(snapshot: Snapshot, identifier: PostIdentifier): Post | undefined {
  return postsOf(snapshot).find((post) => post.identifier === identifier);
}
