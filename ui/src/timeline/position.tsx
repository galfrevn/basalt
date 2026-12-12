import {
  createContext,
  useContext,
  useEffect,
  useLayoutEffect,
  useRef,
  type RefObject,
} from "react";
import type { Virtualizer } from "@/components/feed/virtualizer";

export interface ReadingPosition {
  restore: { key: string; offset: number; scope: string } | null;
  report(key: string, offset: number): void;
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
  items: readonly Item[],
  identify: (item: Item) => string,
  isActive: boolean,
) {
  const position = useContext(PositionContext);
  const feedTop = useRef(0);
  const restored = useRef<string | null>(null);

  useLayoutEffect(() => {
    const element = scroller?.current;
    const heading = header.current;
    if (!element || !heading || !position || !isActive) return;
    const measure = () => {
      feedTop.current =
        heading.getBoundingClientRect().bottom -
        element.getBoundingClientRect().top +
        element.scrollTop;
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(element);
    observer.observe(heading);
    const request = position.restore;
    const key = request && JSON.stringify([request.scope, request.key, request.offset]);
    if (
      request &&
      restored.current !== key &&
      items.some((item) => identify(item) === request.key)
    ) {
      restored.current = key;
      element.scrollTo({
        top: restoredTop(feedTop.current, virtualizer.positionOf(request.key), request.offset),
        behavior: "instant",
      });
      position.acknowledge();
    }
    return () => observer.disconnect();
  }, [scroller, header, position, isActive, items, identify, virtualizer]);

  useEffect(() => {
    const element = scroller?.current;
    if (!element || !position || !isActive) return;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const report = () => {
      const item = items[virtualizer.span.anchor];
      if (item === undefined) return;
      const key = identify(item);
      position.report(
        key,
        positionOffset(element.scrollTop, feedTop.current, virtualizer.positionOf(key)),
      );
    };
    const schedule = () => {
      clearTimeout(timer);
      timer = setTimeout(report, 200);
    };
    element.addEventListener("scroll", schedule, { passive: true });
    schedule();
    return () => {
      element.removeEventListener("scroll", schedule);
      clearTimeout(timer);
    };
  }, [scroller, position, isActive, virtualizer, items, identify]);
}
