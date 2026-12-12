import {
  createLayout,
  feedTop,
  firstFullyVisible,
  revealedTop,
  scrollerTop,
  type Reach,
  type Span,
} from "./layout";

const smoothDistanceRatio = 2;
const restingAfter = 150;

function documentOffset(element: HTMLElement): number {
  let offset = 0;
  let current: HTMLElement | null = element;
  while (current) {
    offset += current.offsetTop;
    current = current.offsetParent instanceof HTMLElement ? current.offsetParent : null;
  }
  return offset;
}

export interface ScrollerSurroundings {
  header: HTMLElement | null;
  sticky: HTMLElement | null;
  onDirectionChange: ((isDescending: boolean) => void) | null;
}

export interface Virtualizer {
  readonly span: Span;
  readonly top: number;
  positionOf(key: string): string;
  subscribe(listener: () => void): () => void;
  subscribeAhead(listener: (ahead: Reach | null) => void): () => void;
  setItems(keys: readonly string[], estimates: readonly number[]): void;
  attachScroller(
    element: HTMLElement | null,
    surroundings: ScrollerSurroundings,
  ): (() => void) | undefined;
  attachContainer(element: HTMLElement | null): void;
  attachRow(element: HTMLElement | null): (() => void) | undefined;
  place(): void;
  reveal(index: number, isMotionReduced: boolean, isTopRequest?: boolean): void;
  cancelReveal(): void;
  restoreRow(key: string, offsetWithinRow: number): void;
  page(direction: number, isMotionReduced: boolean): number;
  bottom(isMotionReduced: boolean): number;
  focusRow(key: string, isFocusRequired: boolean): void;
}

export function createVirtualizer(initialHeight: number, overscanRatio: number): Virtualizer {
  const layout = createLayout(initialHeight, overscanRatio);
  const rows = new Map<string, HTMLElement>();
  const listeners = new Set<() => void>();
  const aheadListeners = new Set<(ahead: Reach | null) => void>();
  let scroller: HTMLElement | null = null;
  let container: HTMLElement | null = null;
  let offset = 0;
  let keys: readonly string[] = [];
  let pendingReveal: { key: string; isMotionReduced: boolean; isTopRequest: boolean } | null = null;

  const moment = () => ({ span: layout.span, ahead: layout.ahead });
  const notifyIfMoved = (before: ReturnType<typeof moment>) => {
    if (layout.span !== before.span) listeners.forEach((listener) => listener());
    const { ahead } = layout;
    if (ahead !== before.ahead) aheadListeners.forEach((listener) => listener(ahead));
  };

  const rested = () => {
    const before = moment();
    layout.rested();
    notifyIfMoved(before);
  };

  const positionOf = (key: string) => `translateY(${layout.startOf(key) ?? 0}px)`;

  const place = () => {
    if (container) container.style.height = `${layout.starts.at(-1) ?? 0}px`;
    for (const [key, element] of rows) element.style.transform = positionOf(key);
    const corrected = layout.takeCorrectedTop();
    if (corrected !== null && scroller) scroller.scrollTop = scrollerTop(corrected, offset);
  };

  const reveal = (index: number, isMotionReduced: boolean, isTopRequest = false) => {
    if (!scroller) {
      const key = keys[index];
      pendingReveal = key === undefined ? null : { key, isMotionReduced, isTopRequest };
      return;
    }
    pendingReveal = null;
    const target = isTopRequest
      ? 0
      : scrollerTop(revealedTop(layout.starts, index, layout.top, layout.height), offset);
    const distance = Math.abs(target - scroller.scrollTop);
    if (distance === 0) return;
    const isNear = distance <= layout.height * smoothDistanceRatio;
    scroller.scrollTo({
      top: target,
      behavior: (isNear || isTopRequest) && !isMotionReduced ? "smooth" : "instant",
    });
  };

  const measurer =
    typeof ResizeObserver === "undefined"
      ? null
      : new ResizeObserver((entries) => {
          const before = moment();
          layout.measured(
            entries.flatMap(({ target, borderBoxSize, contentRect }) => {
              const key = target instanceof HTMLElement ? target.dataset.row : undefined;
              const size = borderBoxSize[0]?.blockSize ?? contentRect.height;
              return key === undefined || size <= 0 ? [] : [{ key, size }];
            }),
          );
          place();
          notifyIfMoved(before);
        });

  return {
    get span() {
      return layout.span;
    },
    get top() {
      return layout.top;
    },
    positionOf,
    subscribe(listener) {
      listeners.add(listener);
      return () => void listeners.delete(listener);
    },
    subscribeAhead(listener) {
      aheadListeners.add(listener);
      return () => void aheadListeners.delete(listener);
    },
    setItems(next, estimates) {
      keys = next;
      layout.setItems(next, estimates);
    },
    place,
    attachScroller(element, { header, sticky, onDirectionChange }) {
      if (!element) return undefined;
      scroller = element;
      let previousScroll = element.scrollTop;
      let resting: ReturnType<typeof setTimeout> | undefined;
      const scrolled = () => {
        const before = moment();
        const scroll = element.scrollTop;
        layout.scrolled(feedTop(scroll, offset), offset, performance.now());
        clearTimeout(resting);
        resting = setTimeout(rested, restingAfter);
        if (onDirectionChange && scroll !== previousScroll)
          onDirectionChange(scroll > previousScroll && scroll > 0);
        previousScroll = scroll;
        notifyIfMoved(before);
      };
      const measureViewport = () => {
        const padding = sticky?.offsetHeight ?? 0;
        offset = (container ? documentOffset(container) - documentOffset(element) : 0) - padding;
        const before = moment();
        layout.scrolled(feedTop(element.scrollTop, offset), offset);
        layout.resized(Math.max(0, element.clientHeight - padding));
        notifyIfMoved(before);
      };
      const viewport = new ResizeObserver(measureViewport);
      element.addEventListener("scroll", scrolled, { passive: true, capture: true });
      viewport.observe(element);
      if (header) viewport.observe(header);
      if (sticky) viewport.observe(sticky);
      measureViewport();
      if (pendingReveal) {
        const request = pendingReveal;
        const index = keys.indexOf(request.key);
        pendingReveal = null;
        if (index >= 0) reveal(index, request.isMotionReduced, request.isTopRequest);
      }
      return () => {
        element.removeEventListener("scroll", scrolled, { capture: true });
        clearTimeout(resting);
        viewport.disconnect();
        if (scroller === element) scroller = null;
      };
    },
    attachContainer(element) {
      container = element;
    },
    attachRow(element) {
      const key = element?.dataset.row;
      if (!element || key === undefined) return undefined;
      rows.set(key, element);
      measurer?.observe(element);
      return () => {
        measurer?.unobserve(element);
        if (rows.get(key) === element) rows.delete(key);
      };
    },
    reveal,
    cancelReveal() {
      pendingReveal = null;
    },
    restoreRow(key, offsetWithinRow) {
      scroller?.scrollTo({
        top: scrollerTop((layout.startOf(key) ?? 0) + offsetWithinRow, offset),
        behavior: "instant",
      });
    },
    page(direction, isMotionReduced) {
      if (!scroller) return -1;
      const target = Math.max(
        0,
        Math.min(
          scroller.scrollHeight - layout.height,
          scroller.scrollTop + direction * layout.height,
        ),
      );
      scroller.scrollTo({ top: target, behavior: isMotionReduced ? "instant" : "smooth" });
      return firstFullyVisible(layout.starts, feedTop(target, offset), layout.height);
    },
    bottom(isMotionReduced) {
      if (!scroller) return -1;
      const target = Math.max(0, scroller.scrollHeight - layout.height);
      scroller.scrollTo({ top: target, behavior: isMotionReduced ? "instant" : "smooth" });
      return firstFullyVisible(layout.starts, feedTop(target, offset), layout.height);
    },
    focusRow(key, isFocusRequired) {
      const rowContainer = rows.get(key);
      const row =
        rowContainer?.querySelector<HTMLElement>("[data-selected]") ??
        rowContainer?.firstElementChild;
      const focused = document.activeElement;
      if (
        (isFocusRequired || scroller?.contains(focused) || row === focused) &&
        row instanceof HTMLElement &&
        (!row.contains(focused) || row === focused)
      ) {
        row.setAttribute("data-shortcut-focus", "");
        row.addEventListener("blur", () => row.removeAttribute("data-shortcut-focus"), {
          once: true,
        });
        if (row !== focused) row.focus({ preventScroll: true });
      }
    },
  };
}
