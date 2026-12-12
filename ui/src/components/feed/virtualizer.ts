import { createLayout, revealedTop, type Span } from "./layout";

const smoothDistanceRatio = 2;

export interface Virtualizer {
  readonly span: Span;
  positionOf(key: string): string;
  subscribe(listener: () => void): () => void;
  setItems(keys: readonly string[], estimates: readonly number[]): void;
  attachScroller(element: HTMLElement | null): (() => void) | undefined;
  attachContainer(element: HTMLElement | null): void;
  attachRow(element: HTMLElement | null): (() => void) | undefined;
  place(): void;
  reveal(index: number, isMotionReduced: boolean, isTopRequest?: boolean): void;
  focusRow(key: string): void;
}

export function createVirtualizer(initialHeight: number, overscanRatio: number): Virtualizer {
  const layout = createLayout(initialHeight, overscanRatio);
  const rows = new Map<string, HTMLElement>();
  const listeners = new Set<() => void>();
  let scroller: HTMLElement | null = null;
  let container: HTMLElement | null = null;

  const notifyIfMoved = (before: Span) => {
    if (layout.span !== before) listeners.forEach((listener) => listener());
  };

  const positionOf = (key: string) => `translateY(${layout.startOf(key) ?? 0}px)`;

  const place = () => {
    if (container) container.style.height = `${layout.starts.at(-1) ?? 0}px`;
    for (const [key, element] of rows) element.style.transform = positionOf(key);
    const corrected = layout.takeCorrectedTop();
    if (corrected !== null && scroller) scroller.scrollTop = corrected;
  };

  const measurer =
    typeof ResizeObserver === "undefined"
      ? null
      : new ResizeObserver((entries) => {
          const before = layout.span;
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
    positionOf,
    subscribe(listener) {
      listeners.add(listener);
      return () => void listeners.delete(listener);
    },
    setItems: layout.setItems,
    place,
    attachScroller(element) {
      if (!element) return undefined;
      scroller = element;
      const scrolled = () => {
        const before = layout.span;
        layout.scrolled(element.scrollTop);
        notifyIfMoved(before);
      };
      const viewport = new ResizeObserver(([entry]) => {
        if (!entry || entry.contentRect.height <= 0) return;
        const inset = container
          ? container.getBoundingClientRect().top -
            element.getBoundingClientRect().top +
            element.scrollTop
          : 0;
        const before = layout.span;
        layout.resized(entry.contentRect.height - inset);
        notifyIfMoved(before);
      });
      element.addEventListener("scroll", scrolled, { passive: true });
      viewport.observe(element);
      return () => {
        element.removeEventListener("scroll", scrolled);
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
    reveal(index, isMotionReduced, isTopRequest = false) {
      if (!scroller) return;
      const target = isTopRequest
        ? 0
        : revealedTop(layout.starts, index, layout.top, layout.height);
      const distance = Math.abs(target - layout.top);
      if (distance === 0) return;
      const isNear = distance <= layout.height * smoothDistanceRatio;
      scroller.scrollTo({
        top: target,
        behavior: (isNear || isTopRequest) && !isMotionReduced ? "smooth" : "instant",
      });
    },
    focusRow(key) {
      const rowContainer = rows.get(key);
      const row =
        rowContainer?.querySelector<HTMLElement>("[data-selected]") ??
        rowContainer?.firstElementChild;
      const focused = document.activeElement;
      if (scroller?.contains(focused) && row instanceof HTMLElement && !row.contains(focused))
        row.focus({ preventScroll: true });
    },
  };
}
