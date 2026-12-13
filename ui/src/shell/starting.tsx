import { LoaderCircle } from "lucide-react";
import { Spinner } from "@/components/spinner";
import { ScreenTitle } from "./titlebar";

function SkeletonRow({ firstWidth, secondWidth }: { firstWidth: string; secondWidth: string }) {
  return (
    <div aria-hidden="true" className="flex gap-space-4 p-space-4 border-b border-border">
      <span className="size-avatar shrink-0 rounded-pill bg-placeholder" />
      <span className="flex min-w-0 flex-1 flex-col gap-space-3 pt-space-1">
        <span className="h-space-3 rounded-control bg-placeholder" style={{ width: "34%" }} />
        <span className="h-space-3 rounded-control bg-placeholder" style={{ width: firstWidth }} />
        <span className="h-space-3 rounded-control bg-placeholder" style={{ width: secondWidth }} />
        <span className="mt-space-1 flex gap-[44px]">
          <span className="h-space-2 w-hint rounded-control bg-placeholder" />
          <span className="h-space-2 w-hint rounded-control bg-placeholder" />
          <span className="h-space-2 w-hint rounded-control bg-placeholder" />
          <span className="h-space-2 w-hint rounded-control bg-placeholder" />
          <span className="h-space-2 w-hint rounded-control bg-placeholder" />
        </span>
      </span>
    </div>
  );
}

const skeletonWidths = [
  { first: "92%", second: "78%" },
  { first: "88%", second: "48%" },
  { first: "64%", second: "62%" },
  { first: "96%", second: "72%" },
  { first: "84%", second: "48%" },
  { first: "72%", second: "62%" },
];

function StatusPill() {
  return (
    <div
      className="flex h-chip shrink-0 items-center gap-space-2 rounded-pill bg-surface px-space-3 text-xs text-muted shadow-ring"
      role="status"
    >
      <LoaderCircle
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
      <div className="flex min-h-0 flex-1 flex-col" role="feed" aria-label="Home">
        {skeletonWidths.map((widths, index) => (
          <SkeletonRow key={index} firstWidth={widths.first} secondWidth={widths.second} />
        ))}
      </div>
    </>
  );
}

export function Starting() {
  return (
    <div className="grid flex-1 place-items-center" data-tauri-drag-region>
      <Spinner className="animate-appear" label="Opening your session" />
    </div>
  );
}
