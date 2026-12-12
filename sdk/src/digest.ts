import type { Digest, Entry, Snapshot } from "./model";

export type Summarizer = (digest: Digest, signal: AbortSignal) => Promise<string>;

export function digestEntries(snapshot: Pick<Snapshot, "digest">): Entry[] {
  return (snapshot.digest?.sections ?? []).flatMap((section) =>
    section.entries.map((entry): Entry => ({ kind: "post", ...entry })),
  );
}
