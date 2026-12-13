import { useMemo } from "react";
import { BookOpenText } from "lucide-react";
import type { Split as SplitView, PostSurface } from "@/host/arrangement";
import { useHost, usePane, useRouteValue } from "@/host/context";
import { Empty } from "@/screens/empty";
import { BesidePaneContext } from "@/timeline/pane";
import { useRegionFocus } from "./regions";
import { Screens, SurfaceView } from "./screens";
import { TitleBarActive, TitleBarAside } from "./titlebar";

export function Split({ split }: { split: SplitView }) {
  const host = useHost();
  const pane = usePane();
  const depth = useRouteValue((route) => route.stack.length);
  const destination = useRouteValue((route) => route.destination);
  const following = useMemo<PostSurface | null>(
    () => (pane === null ? null : { kind: "post", identifier: pane }),
    [pane],
  );
  const reading = split.reading ?? following;
  const isPaneFocused = split.reading !== null;
  const regions = useRegionFocus(isPaneFocused ? "pane" : "feed");
  const returnToFeed = () => {
    for (let step = split.depth; step < depth; step++) host.navigation.back();
  };
  return (
    <div ref={regions} className="absolute inset-0 flex gap-inset-gap">
      <div
        className="relative h-full w-split-feed shrink-0 overflow-hidden rounded-panel bg-surface shadow-ring outline-none"
        tabIndex={-1}
        data-region="feed"
        onPointerDownCapture={returnToFeed}
        onFocusCapture={returnToFeed}
      >
        <BesidePaneContext value>
          <TitleBarActive isActive={!isPaneFocused}>
            <Screens surface={split.base} depth={split.depth} />
          </TitleBarActive>
        </BesidePaneContext>
      </div>
      <section
        className="relative h-full min-w-split-pane flex-1 overflow-hidden rounded-panel bg-surface shadow-ring outline-none"
        aria-label="Reading pane"
        tabIndex={-1}
        data-region="pane"
      >
        {reading === null ? (
          <Empty
            icon={BookOpenText}
            heading="Pick a post to read it here"
            description="Move with j and k. Enter opens the replies, Escape comes back."
          />
        ) : (
          <TitleBarActive isActive={isPaneFocused}>
            <TitleBarAside>
              <SurfaceView
                surface={reading}
                destination={destination}
                depth={split.reading === null ? 0 : depth}
              />
            </TitleBarAside>
          </TitleBarActive>
        )}
      </section>
    </div>
  );
}
