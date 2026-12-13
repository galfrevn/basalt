import { useEffect, useState } from "react";
import { isSameSurface, shownSurface, type Post } from "@basalt/sdk";
import { useFeed, useHost, useRoute, useSelection, useSnapshotValue } from "@/host/context";
import { PanelHeader } from "@/shell/panel";
import { Facts } from "./facts";
import { Tree } from "./tree";

function Copy({ label, onCopy }: { label: string; onCopy: () => void }) {
  return (
    <button
      className="pressable h-chip cursor-pointer rounded-control bg-surface px-cozy text-caption font-medium text-foreground shadow-ring"
      type="button"
      onClick={onCopy}
    >
      {label}
    </button>
  );
}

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
    <section className="flex min-h-0 flex-1 flex-col" aria-label="Post inspector">
      <PanelHeader
        title="Post inspector"
        closeLabel="Close inspector"
        onClose={() => host.inspector.close()}
      />
      {!post ? (
        <p className="p-context text-sm text-secondary">Select a post to inspect it.</p>
      ) : (
        <>
          <div
            className="flex shrink-0 flex-wrap gap-snug border-b border-border px-context py-space-3"
            role="group"
            aria-label="Copy post data"
          >
            <Copy
              label="Copy JSON"
              onCopy={() => copy(host.share.export([post.identifier], "json"))}
            />
            <Copy label="Copy identifier" onCopy={() => copy(post.identifier)} />
            <Copy label="Copy author identifier" onCopy={() => copy(post.author.identifier)} />
            <Copy label="Copy URL" onCopy={() => copy(post.permalink)} />
          </div>
          <Facts post={post} reason={reason} />
          <div className="min-h-0 flex-1 overflow-auto bg-surface px-context py-space-3 font-mono text-key leading-code text-secondary">
            {output?.post === post && output.isFailed ? (
              <p role="status">Export unavailable.</p>
            ) : output?.post === post ? (
              <Tree value={output.value} />
            ) : (
              <p role="status">Loading export…</p>
            )}
          </div>
        </>
      )}
    </section>
  );
}
