import { useRef, type UIEvent } from "react";
import { ScrollArea } from "@/components/arc/scroll-area/scroll-area";
import { Spinner } from "@/components/spinner";
import { useHost, useSnapshot } from "@/host/context";
import { Placeholder } from "./placeholder";
import { Post } from "./post";

const placeholders = 8;

function Empty() {
  return (
    <div className="mx-auto flex max-w-sm flex-col gap-space-2 px-space-8 py-space-16 text-center">
      <h2 className="text-3xl font-bold tracking-display text-foreground">Nothing to read yet</h2>
      <p className="text-base text-balance text-secondary">
        When the people you follow post, it shows up here, without the noise.
      </p>
    </div>
  );
}

export function Timeline() {
  const host = useHost();
  const { feed } = useSnapshot();
  const pending = useRef(false);
  function scroll(event: UIEvent<HTMLDivElement>) {
    const viewport = event.currentTarget;
    if (
      feed.status !== "ready" ||
      pending.current ||
      viewport.scrollHeight - viewport.scrollTop - viewport.clientHeight > 1200
    )
      return;
    pending.current = true;
    void host.feed.loadMore().finally(() => {
      pending.current = false;
    });
  }
  const isLoading = feed.status === "loading" && !feed.entries.length;
  return (
    <>
      <header
        className="flex h-column-header shrink-0 items-center border-b border-border px-space-4"
        data-tauri-drag-region
      >
        <h1 className="pointer-events-none text-xl font-bold text-foreground">Home</h1>
      </header>
      <ScrollArea
        className="h-full min-h-0"
        viewportClassName="h-full"
        label="Timeline"
        fade={0}
        onScroll={scroll}
      >
        <div
          className="min-h-full"
          role="feed"
          aria-label="Timeline"
          aria-busy={feed.status !== "ready"}
        >
          {isLoading ? (
            <div role="status" aria-label="Loading posts">
              {Array.from({ length: placeholders }, (_, position) => (
                <Placeholder key={position} position={position} />
              ))}
            </div>
          ) : (
            feed.entries.map((entry, position) => (
              <Post
                key={entry.identifier}
                entry={entry}
                position={position + 1}
                total={feed.entries.length}
              />
            ))
          )}
          {feed.status === "ready" && !feed.entries.length && <Empty />}
          {feed.status === "loadingMore" && (
            <div className="grid place-items-center py-space-8">
              <Spinner label="Loading more posts" />
            </div>
          )}
        </div>
      </ScrollArea>
    </>
  );
}
