import { createContext, useContext, useEffect, useRef, type RefObject } from "react";
import type { Virtualizer } from "@/components/feed/virtualizer";

export interface ReadingPosition {
  restore: { key: string; offset: number; scope: string } | null;
  report(rows: readonly { key: string; offset: number }[]): void;
  acknowledge(): void;
}

export const PositionContext = createContext<ReadingPosition | null>(null);

function rowStart(transform: string): number {
  return Number.parseFloat(transform.slice("translateY(".length)) || 0;
}

export function positionOffset(top: number, feedTop: number, transform: string): number {
  return Math.round(top - feedTop - rowStart(transform));
}

export function restoredTop(feedTop: number, transform: string, offset: number): number {
  return feedTop + rowStart(transform) + offset;
}

export function useReadingPosition<Item>(
  virtualizer: Virtualizer,
  scroller: RefObject<HTMLElement | null> | null,
  header: RefObject<HTMLDivElement | null>,
  stickyHeader: RefObject<HTMLElement | null> | null,
  items: readonly Item[],
  identify: (item: Item) => string,
  isActive: boolean,
) {
  const position = useContext(PositionContext);
  const feedTop = useRef(0);
  const restored = useRef<string | null>(null);

  useEffect(
    () =>
      virtualizer.attachScroller(scroller?.current ?? null, header.current, stickyHeader?.current),
    [virtualizer, scroller, header, stickyHeader],
  );

  useEffect(() => {
    const element = scroller?.current;
    const heading = header.current;
    if (!element || !heading || !position || !isActive) return;
    const measure = () => {
      feedTop.current =
        heading.getBoundingClientRect().bottom -
        element.getBoundingClientRect().top +
        element.scrollTop -
        (stickyHeader?.current?.offsetHeight ?? 0);
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(element);
    observer.observe(heading);
    if (stickyHeader?.current) observer.observe(stickyHeader.current);
    const request = position.restore;
    const key = request && JSON.stringify([request.scope, request.key, request.offset]);
    let frame = 0;
    const cancel = () => {
      if (!request) return;
      cancelAnimationFrame(frame);
      restored.current = key;
      position.acknowledge();
    };
    const cancelOnKey = (event: KeyboardEvent) => {
      if (["ArrowUp", "ArrowDown", "PageUp", "PageDown", "Home", "End", " "].includes(event.key))
        cancel();
    };
    const cancelOnPointer = (event: PointerEvent) => {
      if (event.target === element) cancel();
    };
    element.addEventListener("wheel", cancel, { passive: true });
    element.addEventListener("touchmove", cancel, { passive: true });
    element.addEventListener("keydown", cancelOnKey);
    element.addEventListener("pointerdown", cancelOnPointer);
    if (
      request &&
      restored.current !== key &&
      items.some((item) => identify(item) === request.key)
    ) {
      element.scrollTo({
        top: restoredTop(feedTop.current, virtualizer.positionOf(request.key), request.offset),
        behavior: "instant",
      });
      frame = requestAnimationFrame(() => {
        frame = requestAnimationFrame(() => {
          element.scrollTo({
            top: restoredTop(feedTop.current, virtualizer.positionOf(request.key), request.offset),
            behavior: "instant",
          });
          restored.current = key;
          position.acknowledge();
        });
      });
    }
    return () => {
      observer.disconnect();
      cancelAnimationFrame(frame);
      element.removeEventListener("wheel", cancel);
      element.removeEventListener("touchmove", cancel);
      element.removeEventListener("keydown", cancelOnKey);
      element.removeEventListener("pointerdown", cancelOnPointer);
    };
  }, [scroller, header, stickyHeader, position, isActive, items, identify, virtualizer]);

  useEffect(() => {
    const element = scroller?.current;
    if (!element || !position || !isActive) return;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const report = () => {
      if (position.restore) return;
      const { anchor, last } = virtualizer.span;
      const rows = items.slice(anchor, last + 1).map((item) => {
        const key = identify(item);
        return {
          key,
          offset: positionOffset(element.scrollTop, feedTop.current, virtualizer.positionOf(key)),
        };
      });
      if (rows.length > 0) position.report(rows);
    };
    const schedule = () => {
      clearTimeout(timer);
      timer = setTimeout(() => {
        timer = undefined;
        report();
      }, 200);
    };
    element.addEventListener("scroll", schedule, { passive: true });
    schedule();
    return () => {
      element.removeEventListener("scroll", schedule);
      if (timer !== undefined) {
        clearTimeout(timer);
        report();
      }
    };
  }, [scroller, position, isActive, virtualizer, items, identify]);
}
