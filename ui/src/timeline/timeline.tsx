import { useRef, type UIEvent } from "react";
import { EmptyState } from "@/components/arc/empty-state/empty-state";
import { ScrollArea } from "@/components/arc/scroll-area/scroll-area";
import { Skeleton } from "@/components/arc/skeleton/skeleton";
import { TextShimmer } from "@/components/arc/text-shimmer/text-shimmer";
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
    <main className="timeline">
      <ScrollArea
        className="scroll"
        viewportClassName="viewport"
        label="Timeline"
        fade={0}
        onScroll={scroll}
      >
        <div
          className="column"
          role="feed"
          aria-label="Timeline"
          aria-busy={feed.status !== "ready"}
        >
          {feed.status === "loading" && !feed.entries.length
            ? Array.from({ length: 6 }, (_, position) => (
                <div className="skeleton-post" key={position}>
                  <Skeleton avatar lines={3} label="Loading post" />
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
              title="No posts yet"
              description="Posts will appear here when your timeline is ready."
            />
          )}
          {feed.status === "loadingMore" && (
            <div className="loading-more" role="status">
              <TextShimmer>Loading more posts</TextShimmer>
            </div>
          )}
        </div>
      </ScrollArea>
    </main>
  );
}
