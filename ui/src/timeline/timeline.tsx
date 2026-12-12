import { isSameSurface, type Feed, type Surface } from "@basalt/sdk";
import { memo, useRef, type ReactNode, type UIEvent } from "react";
import { Spinner } from "@/components/spinner";
import { useHost, useSurfaceFeed } from "@/host/context";
import { Screen } from "@/shell/screen";
import { Placeholder } from "./placeholder";
import { Post } from "./post";

const placeholders = 8;

const loading: Feed = { status: "loading", entries: [], filtered: [] };

export const Timeline = memo(function Timeline({
  surface,
  title,
  tabs,
  empty,
}: {
  surface: Surface;
  title: string;
  tabs?: ReactNode;
  empty: ReactNode;
}) {
  const host = useHost();
  const feed = useSurfaceFeed(surface) ?? loading;
  const pending = useRef(false);
  function scroll(event: UIEvent<HTMLDivElement>) {
    const viewport = event.currentTarget;
    if (
      !isSameSurface(surface, host.snapshot.surface) ||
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
    <Screen title={title} label={title} tabs={tabs} onScroll={scroll}>
      <div className="flex-1" role="feed" aria-label={title} aria-busy={feed.status !== "ready"}>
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
        {feed.status === "ready" && !feed.entries.length && empty}
        {feed.status === "loadingMore" && (
          <div className="grid place-items-center py-space-8">
            <Spinner label="Loading more posts" />
          </div>
        )}
      </div>
    </Screen>
  );
});
