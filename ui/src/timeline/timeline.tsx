import { useRef, type UIEvent } from "react";
import { EmptyState } from "@/components/arc/empty-state/empty-state";
import { ScrollArea } from "@/components/arc/scroll-area/scroll-area";
import { Skeleton } from "@/components/arc/skeleton/skeleton";
import { LoaderCircle } from "lucide-react";
import { useHost, useSnapshot } from "@/host/context";
import { Post } from "./post";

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
  return (
    <main className="mx-auto flex min-h-0 w-full max-w-column flex-1 flex-col overflow-hidden border-x border-border bg-background">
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
          <header
            className="sticky top-0 z-10 flex h-column-header items-center border-b border-border bg-background/85 px-space-4 backdrop-blur-header"
            data-tauri-drag-region
          >
            <h1 className="text-xl font-bold text-foreground">Home</h1>
          </header>
          {feed.status === "loading" && !feed.entries.length
            ? Array.from({ length: 6 }, (_, position) => (
                <div className="border-b border-border px-space-4 py-space-3" key={position}>
                  <Skeleton className="gap-space-3!" avatar lines={3} label="Loading post" />
                </div>
              ))
            : feed.entries.map((entry, position) => (
                <Post
                  key={entry.identifier}
                  entry={entry}
                  position={position + 1}
                  total={feed.entries.length}
                />
              ))}
          {feed.status === "ready" && !feed.entries.length && (
            <EmptyState
              title="Nothing here yet"
              description="Posts from people you follow will appear here."
            />
          )}
          {feed.status === "loadingMore" && (
            <div className="grid place-items-center py-space-8 text-accent" role="status">
              <LoaderCircle
                className="size-space-8 motion-safe:animate-spin"
                strokeWidth={2.5}
                aria-hidden="true"
              />
              <span className="sr-only">Loading more posts</span>
            </div>
          )}
        </div>
      </ScrollArea>
    </main>
  );
}
