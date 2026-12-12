import { ArrowLeft } from "lucide-react";
import {
  createContext,
  useContext,
  useEffect,
  useMemo,
  useRef,
  type ReactNode,
  type UIEvent,
} from "react";
import { ScrollArea } from "@/components/arc/scroll-area/scroll-area";
import { Tooltip } from "@/components/arc/tooltip/tooltip";
import {
  ScrollDirectionContext,
  ScrollerContext,
  StickyHeaderContext,
} from "@/components/feed/scroller";
import { useHost, useLayoutValue } from "@/host/context";
import { iconSize, stroke } from "@/styles/icons";

export const DepthContext = createContext(0);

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
  const hasBack = useContext(DepthContext) > 0;
  const isFocusMode = useLayoutValue((layout) => layout.isFocusMode);
  const viewport = useRef<HTMLDivElement>(null);
  const stickyHeader = useRef<HTMLElement>(null);
  useEffect(() => {
    if (isFocusMode) stickyHeader.current?.removeAttribute("data-hidden");
  }, [isFocusMode]);
  const onDirectionChange = useMemo(
    () =>
      isFocusMode
        ? (isDescending: boolean) =>
            void stickyHeader.current?.toggleAttribute("data-hidden", isDescending)
        : null,
    [isFocusMode],
  );
  return (
    <>
      <div className="absolute inset-x-0 top-0 h-titlebar">
        <div className="mx-auto h-full max-w-column border-x border-border bg-background" />
      </div>
      <ScrollArea
        className="absolute! inset-x-0 top-titlebar bottom-0"
        viewportClassName="h-full [overflow-anchor:none]"
        viewportRef={viewport}
        label={label}
        fade={0}
        {...(onScroll ? { onScroll } : {})}
      >
        <div className="mx-auto flex min-h-full w-full max-w-column flex-col border-x border-border bg-background">
          <header
            ref={stickyHeader}
            className="focus-header sticky top-0 z-20 shrink-0 border-b border-border bg-background"
          >
            <div
              className="@container flex h-column-header items-center gap-space-4 px-space-4"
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
          <div className="pointer-events-none sticky top-0 z-30 flex h-0 items-start justify-center px-space-4">
            {notice}
          </div>
          <ScrollerContext value={viewport}>
            <StickyHeaderContext value={stickyHeader}>
              <ScrollDirectionContext value={onDirectionChange}>{children}</ScrollDirectionContext>
            </StickyHeaderContext>
          </ScrollerContext>
        </div>
      </ScrollArea>
    </>
  );
}
