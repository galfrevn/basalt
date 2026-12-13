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
import {
  ScrollDirectionContext,
  ScrollerContext,
  StickyHeaderContext,
} from "@/components/feed/scroller";
import { useHost, useLayoutValue } from "@/host/context";
import { classes } from "@/styles/classes";
import { ScreenTitle, type Crumb } from "./titlebar";

export const DepthContext = createContext(0);

export function Screen({
  title,
  label,
  crumbs,
  subtitle,
  count,
  leading,
  tabs,
  notice,
  actions,
  onBack,
  onScroll,
  children,
}: {
  title: string;
  label: string;
  crumbs?: readonly Crumb[];
  subtitle?: string;
  count?: string;
  leading?: ReactNode;
  tabs?: ReactNode;
  notice?: ReactNode;
  actions?: ReactNode;
  onBack?: () => void;
  onScroll?: (event: UIEvent<HTMLDivElement>) => void;
  children: ReactNode;
}) {
  const host = useHost();
  const hasBack = useContext(DepthContext) > 0;
  const isFocusMode = useLayoutValue((layout) => layout.isFocusMode);
  const viewport = useRef<HTMLDivElement>(null);
  const stickyHeader = useRef<HTMLDivElement>(null);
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
      <ScreenTitle
        title={title}
        {...(crumbs ? { crumbs } : {})}
        {...(subtitle ? { subtitle } : {})}
        {...(count !== undefined ? { count } : {})}
        {...(leading ? { leading } : {})}
        {...(tabs ? { center: tabs } : {})}
        {...(actions ? { actions } : {})}
        {...(hasBack || onBack ? { onBack: onBack ?? host.navigation.back } : {})}
      />
      <ScrollArea
        className="absolute! inset-0"
        viewportClassName="h-full [overflow-anchor:none]"
        viewportRef={viewport}
        label={label}
        fade={0}
        {...(onScroll ? { onScroll } : {})}
      >
        <div className="screen-content @container flex min-h-full w-full flex-col">
          <div
            ref={stickyHeader}
            className={classes(
              "pointer-events-none sticky top-0 z-30 flex items-start justify-center px-space-4",
              notice ? "h-notice-band" : "h-0",
            )}
          >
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
