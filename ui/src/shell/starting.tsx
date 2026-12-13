import { ScrollArea } from "@/components/arc/scroll-area/scroll-area";
import { ScreenTitle } from "./titlebar";
import { Icon } from "@/components/icon";
import { glyph } from "@/styles/glyphs";

const bar = "h-cozy rounded-chip bg-surface-raised";

function SkeletonRow({ firstWidth, secondWidth }: { firstWidth: string; secondWidth: string }) {
  return (
    <div aria-hidden="true" className="flex gap-space-3 border-b border-border-subtle p-space-4">
      <span className="size-avatar shrink-0 rounded-pill bg-surface-raised" />
      <span className="flex min-w-0 flex-1 flex-col gap-cozy pt-space-1">
        <span className={bar} style={{ width: "34%" }} />
        <span className={bar} style={{ width: firstWidth }} />
        <span className={bar} style={{ width: secondWidth }} />
        <span className="mt-space-1 flex gap-[44px]">
          <span className="h-space-2 w-hint rounded-chip bg-surface-muted" />
          <span className="h-space-2 w-hint rounded-chip bg-surface-muted" />
          <span className="h-space-2 w-hint rounded-chip bg-surface-muted" />
          <span className="h-space-2 w-hint rounded-chip bg-surface-muted" />
          <span className="h-space-2 w-hint rounded-chip bg-surface-muted" />
        </span>
      </span>
    </div>
  );
}

const skeletonWidths = ["92%", "78%", "88%", "64%", "96%", "72%", "84%"];

function StatusPill() {
  return (
    <div
      className="flex h-chip shrink-0 items-center gap-space-2 rounded-pill bg-surface px-cozy text-xs text-secondary shadow-ring"
      role="status"
    >
      <Icon
        glyph={glyph.loader}
        className="motion-safe:animate-spin"
        size={12}
        strokeWidth={3}
        strokeLinecap="round"
        aria-hidden="true"
      />
      <span>Opening your session</span>
    </div>
  );
}

export function StartingView() {
  return (
    <>
      <ScreenTitle title="Home" actions={<StatusPill />} />
      <ScrollArea className="absolute! inset-0" viewportClassName="h-full" label="Home" fade={0}>
        {skeletonWidths.map((width, index) => (
          <SkeletonRow key={width} firstWidth={width} secondWidth={index % 2 ? "48%" : "62%"} />
        ))}
      </ScrollArea>
    </>
  );
}
