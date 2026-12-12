import { ArrowLeft } from "lucide-react";
import { useEffect, useRef, type ReactNode, type UIEvent } from "react";
import { ScrollArea } from "@/components/arc/scroll-area/scroll-area";
import { Tooltip } from "@/components/arc/tooltip/tooltip";
import { ScrollerContext } from "@/components/feed/scroller";
import { useHost, useLayout, useRouteValue } from "@/host/context";
import { iconSize, stroke } from "@/styles/icons";

function Back({ onBack }: { onBack?: () => void }) {
  const host = useHost();
  return (
    <Tooltip content="Back" side="bottom">
      <button
        className="-ml-space-2 grid size-control shrink-0 cursor-pointer place-items-center rounded-pill text-foreground transition-colors ease-standard hover:bg-control-hover motion-reduce:transition-none"
        type="button"
        aria-label="Back"
        onClick={onBack ?? host.navigation.back}
      >
        <ArrowLeft size={iconSize.regular} strokeWidth={stroke.strong} aria-hidden="true" />
      </button>
    </Tooltip>
  );
}

export function Screen({
  title,
  label,
  tabs,
  notice,
  actions,
  onBack,
  onScroll,
  children,
}: {
  title: string;
  label: string;
  tabs?: ReactNode;
  notice?: ReactNode;
  actions?: ReactNode;
  onBack?: () => void;
  onScroll?: (event: UIEvent<HTMLDivElement>) => void;
  children: ReactNode;
}) {
  const hasBack = useRouteValue((route) => route.stack.length > 0);
  const { isFocusMode } = useLayout();
  const viewport = useRef<HTMLDivElement>(null);
  const header = useRef<HTMLElement>(null);
  const previousScroll = useRef(0);
  useEffect(() => {
    if (isFocusMode) {
      header.current?.removeAttribute("data-hidden");
      previousScroll.current = viewport.current?.scrollTop ?? 0;
    }
  }, [isFocusMode]);
  return (
    <ScrollArea
      className="absolute! inset-0"
      viewportClassName="h-full [overflow-anchor:none]"
      viewportRef={viewport}
      label={label}
      fade={0}
      onScroll={(event) => {
        const scroll = event.currentTarget.scrollTop;
        if (isFocusMode && header.current) {
          header.current.toggleAttribute(
            "data-hidden",
            scroll > previousScroll.current && scroll > 0,
          );
        }
        previousScroll.current = scroll;
        onScroll?.(event);
      }}
    >
      <div className="pointer-events-none sticky top-0 z-10 h-0">
        <div className="pointer-events-auto h-titlebar" data-tauri-drag-region />
      </div>
      <div className="mx-auto flex min-h-full w-full max-w-column flex-col border-x border-border bg-background">
        <header
          ref={header}
          className="focus-header sticky top-0 z-20 shrink-0 border-b border-border bg-background"
        >
          <div
            className="flex h-column-header items-center gap-space-4 px-space-4"
            data-tauri-drag-region
          >
            {(hasBack || onBack) && <Back {...(onBack ? { onBack } : {})} />}
            <h1 className="pointer-events-none min-w-0 truncate text-xl font-bold text-foreground">
              {title}
            </h1>
            {actions && <div className="ml-auto">{actions}</div>}
          </div>
          {tabs}
        </header>
        <div className="pointer-events-none sticky top-0 z-30 flex h-0 justify-center px-space-4">
          <div className="-translate-y-1/2">{notice}</div>
        </div>
        <ScrollerContext value={viewport}>{children}</ScrollerContext>
      </div>
    </ScrollArea>
  );
}
