import type { CaughtUp as CaughtUpBoundary } from "@basalt/sdk";
import { memo, useId } from "react";
import { Button } from "@/components/arc/button/button";
import { useHost } from "@/host/context";
import { iconSize, stroke } from "@/styles/icons";
import { compactNumber } from "@/timeline/number";
import { dismissCaughtUp, useIsCaughtUpDismissed } from "./dismissed";
import { caughtUpSentence, readingTime, tabName } from "./labels";
import { Icon } from "@/components/icon";
import { glyph } from "@/styles/glyphs";

const action = "h-action! min-h-action! rounded-pill! px-caught-inset! text-sm! font-semibold!";

function Counter({ value, label }: { value: string; label: string }) {
  return (
    <div className="flex flex-col gap-badge-gap bg-surface px-space-2 py-caught-inset">
      <span className="text-stat font-semibold text-foreground tabular-nums">{value}</span>
      <span className="text-caption text-muted">{label}</span>
    </div>
  );
}

export const CaughtUp = memo(function CaughtUp({ caughtUp }: { caughtUp: CaughtUpBoundary }) {
  const host = useHost();
  const title = useId();
  const isDismissed = useIsCaughtUpDismissed(caughtUp.entry);
  const { readingMinutes, postsRead, filtered, saved } = caughtUp.counters;
  if (isDismissed) return null;
  return (
    <>
      <section
        aria-labelledby={title}
        className="flex flex-col items-center gap-caught-inset px-space-10 py-space-12 text-center"
      >
        <span className="grid size-caught-mark place-items-center rounded-pill bg-tone-green-faint">
          <Icon
            glyph={glyph.check}
            className="text-tone-green"
            size={iconSize.regular}
            strokeWidth={stroke.mark}
            aria-hidden="true"
          />
        </span>
        <h2 className="text-xl font-semibold tracking-title text-foreground" id={title}>
          You are caught up on {tabName(caughtUp.tab)}
        </h2>
        <p className="max-w-caught-text text-prose text-pretty text-secondary">
          {caughtUpSentence(caughtUp.tab, caughtUp.since)}
        </p>
        <div className="mt-space-2 grid w-full max-w-caught-stats grid-cols-4 gap-divider overflow-hidden rounded-media bg-border shadow-ring-outer">
          <Counter value={readingTime(readingMinutes)} label="reading today" />
          <Counter value={compactNumber(postsRead)} label="posts read" />
          <Counter value={compactNumber(filtered)} label="filtered for you" />
          <Counter value={compactNumber(saved)} label="saved" />
        </div>
        <div className="mt-space-2 flex gap-space-2">
          <Button
            className={action}
            onClick={() =>
              void host.app
                .close()
                .catch(() => host.failure.set("Basalt could not be closed just now."))
            }
          >
            Close Basalt for now
          </Button>
          <Button
            className={action}
            variant="secondary"
            onClick={() => dismissCaughtUp(caughtUp.entry)}
          >
            Keep reading
          </Button>
        </div>
      </section>
      <div
        className="flex items-center gap-cozy py-cozy text-caption font-semibold text-muted reading-padding"
        role="separator"
      >
        <span className="h-divider flex-1 bg-border" />
        <span>Older posts</span>
        <span className="h-divider flex-1 bg-border" />
      </div>
    </>
  );
});
