import { useEffect, useState } from "react";
import { isSameSurface, shownSurface, type Post } from "@basalt/sdk";
import { Button } from "@/components/arc/button/button";
import { useFeed, useHost, useRoute, useSelection, useSnapshotValue } from "@/host/context";
import { Facts } from "./facts";
import { Tree } from "./tree";

export function Inspector() {
  const host = useHost();
  const surface = useSnapshotValue((snapshot) => snapshot.surface);
  const route = useRoute();
  const selection = useSelection(surface);
  const feed = useFeed();
  const isCurrentSurface = isSameSurface(shownSurface(route), surface);
  const filtered = isCurrentSurface
    ? feed.filtered.find((item) => item.entry.identifier === selection)
    : undefined;
  const entry =
    (isCurrentSurface
      ? feed.entries.find((candidate) => candidate.identifier === selection)
      : undefined) ?? filtered?.entry;
  const post = entry?.kind === "post" ? entry.post : undefined;
  const reason = filtered?.reason ?? null;
  const [output, setOutput] = useState<{ post: Post; value: unknown; isFailed: boolean } | null>(
    null,
  );
  useEffect(() => {
    let isCurrent = true;
    if (post)
      void host.share
        .export([post.identifier], "json")
        .then((text) => {
          const value: unknown = JSON.parse(text);
          if (isCurrent) setOutput({ post, value, isFailed: false });
        })
        .catch(() => {
          if (isCurrent) setOutput({ post, value: null, isFailed: true });
        });
    return () => {
      isCurrent = false;
    };
  }, [host, post]);

  const copy = (value: string | Promise<string>) => {
    void host.share.copy(value).catch(() => host.failure.set("The data could not be copied."));
  };

  return (
    <section
      className="min-h-0 flex-1 overflow-y-auto px-space-4 pb-space-8"
      aria-label="Post inspector"
    >
      <h2 className="mb-space-2 text-lg font-semibold text-foreground">Post inspector</h2>
      {!post ? (
        <p className="text-sm text-secondary">Select a post to inspect it.</p>
      ) : (
        <>
          <div
            className="mb-space-4 flex flex-wrap gap-space-2"
            role="group"
            aria-label="Copy post data"
          >
            <Button
              size="sm"
              variant="secondary"
              onClick={() => copy(host.share.export([post.identifier], "json"))}
            >
              Copy JSON
            </Button>
            <Button size="sm" variant="secondary" onClick={() => copy(post.identifier)}>
              Copy identifier
            </Button>
            <Button size="sm" variant="secondary" onClick={() => copy(post.author.identifier)}>
              Copy author identifier
            </Button>
            <Button size="sm" variant="secondary" onClick={() => copy(post.permalink)}>
              Copy URL
            </Button>
          </div>
          <h3 className="mb-space-2 text-sm font-semibold text-foreground">Export JSON</h3>
          <div className="mb-space-4 overflow-x-auto rounded-control bg-surface-muted p-space-3 font-mono text-xs">
            {output?.post === post && output.isFailed ? (
              <p role="status">Export unavailable.</p>
            ) : output?.post === post ? (
              <Tree value={output.value} />
            ) : (
              <p role="status">Loading export…</p>
            )}
          </div>
          <h3 className="mb-space-2 text-sm font-semibold text-foreground">Facts</h3>
          <Facts post={post} reason={reason} />
        </>
      )}
    </section>
  );
}
