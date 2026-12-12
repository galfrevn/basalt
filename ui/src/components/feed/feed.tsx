import {
  useContext,
  useDeferredValue,
  useEffect,
  useEffectEvent,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
  type ReactNode,
} from "react";
import { prefersReducedMotion } from "@/host/document";
import { useHost, useLatest } from "@/host/context";
import { createEndTracker, mountedSpan, type Reach } from "./layout";
import { createReading } from "./reading";
import {
  CoveredContext,
  ScrollDirectionContext,
  ScrollerContext,
  StickyHeaderContext,
} from "./scroller";
import { createVirtualizer } from "./virtualizer";
import { useReadingPosition } from "@/timeline/position";

const overscanRatio = 1;

export interface FeedRow {
  position: number;
  total: number;
  isSelected: boolean;
}

export interface FeedAnchor {
  firstVisible: string | null;
  isAtTop: boolean;
}

export interface FeedProps<Item> {
  label: string;
  items: readonly Item[];
  identify: (item: Item) => string;
  estimate: (item: Item) => number;
  renderRow: (item: Item, row: FeedRow) => ReactNode;
  images?: (item: Item) => readonly string[];
  selected: string | null;
  selectionIndex?: (items: readonly Item[], selected: string) => number;
  entryCount?: number;
  isEndEnabled?: boolean;
  isBusy: boolean;
  isActive: boolean;
  onEndReached: () => void;
  header?: ReactNode;
  isFocusRequired?: boolean;
  onAnchorChange?: (anchor: FeedAnchor) => void;
  children?: ReactNode;
}

function rowKeyOf(target: EventTarget | null): string | null {
  if (!(target instanceof Element)) return null;
  return target.closest<HTMLElement>("[data-row]")?.dataset.row ?? null;
}

function mountedIndexes(first: number, last: number, pinned: readonly number[]): number[] {
  const indexes: number[] = [];
  for (let index = first; index <= last; index++) indexes.push(index);
  const outside = pinned.filter(
    (index, order) =>
      index >= 0 && (index < first || index > last) && pinned.indexOf(index) === order,
  );
  return outside.length
    ? [...indexes, ...outside].toSorted((left, right) => left - right)
    : indexes;
}

export function Feed<Item>({
  label,
  items,
  identify,
  estimate,
  renderRow,
  images,
  selected,
  selectionIndex,
  entryCount = items.length,
  isEndEnabled = true,
  isBusy,
  isActive,
  onEndReached,
  header,
  isFocusRequired = false,
  onAnchorChange,
  children,
}: FeedProps<Item>) {
  const [virtualizer] = useState(() =>
    createVirtualizer(typeof window === "undefined" ? 0 : window.innerHeight, overscanRatio),
  );
  const [endReached] = useState(createEndTracker);
  const [laidOut, setLaidOut] = useState<readonly Item[] | null>(null);
  if (laidOut !== items) {
    setLaidOut(items);
    virtualizer.setItems(items.map(identify), items.map(estimate));
  }
  const span = useSyncExternalStore(
    virtualizer.subscribe,
    () => virtualizer.span,
    () => virtualizer.span,
  );
  const { isNearEnd, anchor, isAtTop } = span;
  const laidOutSpan = useMemo(() => ({ items, span }), [items, span]);
  const { first, last } = mountedSpan(laidOutSpan, useDeferredValue(laidOutSpan));
  const [focused, setFocused] = useState<string | null>(null);
  const clicked = useRef<string | null>(null);
  const keyboardFocus = useRef(false);
  const revealTop = useLatest();
  const [reading] = useState(() => createReading(revealTop));
  const scroller = useContext(ScrollerContext);
  const stickyHeader = useContext(StickyHeaderContext);
  const onDirectionChange = useContext(ScrollDirectionContext);
  const isCovered = useContext(CoveredContext);
  const isReading = isActive && !isCovered;
  const host = useHost();
  const headerElement = useRef<HTMLDivElement>(null);

  useEffect(
    () =>
      virtualizer.attachScroller(scroller?.current ?? null, {
        header: headerElement.current,
        sticky: stickyHeader?.current ?? null,
        onDirectionChange,
      }),
    [virtualizer, scroller, stickyHeader, onDirectionChange],
  );

  useLayoutEffect(() => virtualizer.place());

  const imagesAhead = useEffectEvent((reach: Reach | null) =>
    reach === null || images === undefined
      ? []
      : items.slice(reach.first, reach.last + 1).flatMap(images),
  );
  const isWarming = images !== undefined;
  useEffect(() => {
    if (!isWarming) return;
    let release = () => {};
    const unsubscribe = virtualizer.subscribeAhead((reach) => {
      release = host.prefetch.ahead(imagesAhead(reach));
    });
    return () => {
      unsubscribe();
      release();
    };
  }, [virtualizer, host, isWarming]);

  useReadingPosition(virtualizer, scroller, items, identify, isActive);

  const selectedIndex =
    selected === null
      ? -1
      : (selectionIndex?.(items, selected) ??
        items.findIndex((item) => identify(item) === selected));
  const focusedIndex =
    focused === null ? -1 : items.findIndex((item) => identify(item) === focused);

  const reveal = useEffectEvent(() => {
    const rowKey = items[selectedIndex] === undefined ? null : identify(items[selectedIndex]);
    const wasClicked = clicked.current === rowKey;
    clicked.current = null;
    if (selectedIndex < 0 || wasClicked) {
      virtualizer.cancelReveal();
      return;
    }
    if (!keyboardFocus.current) virtualizer.reveal(selectedIndex, prefersReducedMotion());
    if (rowKey !== null) virtualizer.focusRow(rowKey, isFocusRequired || keyboardFocus.current);
    keyboardFocus.current = false;
  });
  useLayoutEffect(() => {
    if (selected !== null) reveal();
    else virtualizer.cancelReveal();
  }, [selected, virtualizer]);

  const reachEnd = useEffectEvent(() => onEndReached());
  useEffect(() => {
    if (!isBusy && isEndEnabled && endReached(isNearEnd, entryCount, performance.now())) reachEnd();
  });

  useEffect(() => {
    if (!onAnchorChange) return;
    const item = items[anchor];
    onAnchorChange({ firstVisible: item === undefined ? null : identify(item), isAtTop });
  }, [onAnchorChange, items, identify, anchor, isAtTop]);

  useEffect(() => {
    reading.top(revealTop, isReading, () => virtualizer.reveal(0, prefersReducedMotion(), true));
  }, [revealTop, isReading, virtualizer, reading]);

  const readPage = useEffectEvent((request: "up" | "down" | "bottom") => {
    if (!isReading) return;
    reading.page(request, {
      page: (direction) => virtualizer.page(direction, prefersReducedMotion()),
      bottom: () => virtualizer.bottom(prefersReducedMotion()),
      select: (index, source) => {
        const item = items[index];
        if (item === undefined) return;
        const key = identify(item);
        clicked.current = null;
        keyboardFocus.current = source === "keyboard";
        if (selected === key) {
          virtualizer.focusRow(key, true);
          keyboardFocus.current = false;
        } else host.selection.set(key);
      },
      reachEnd: onEndReached,
    });
  });
  useEffect(() => {
    const subscription = host.feed.subscribeReading((request) => readPage(request));
    return () => subscription.dispose();
  }, [host]);

  return (
    <div
      className="flex-1"
      role="feed"
      aria-label={label}
      aria-busy={isBusy}
      onClickCapture={(event) => {
        clicked.current = rowKeyOf(event.target);
        setTimeout(() => {
          clicked.current = null;
        });
      }}
      onFocus={(event) => {
        const key = rowKeyOf(event.target);
        if (key !== focused) setFocused(key);
      }}
      onBlur={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget)) setFocused(null);
      }}
    >
      <div ref={headerElement}>{header}</div>
      <div ref={virtualizer.attachContainer} className="relative">
        {mountedIndexes(first, Math.min(last, items.length - 1), [selectedIndex, focusedIndex]).map(
          (index) => {
            const item = items[index];
            if (item === undefined) return null;
            const key = identify(item);
            return (
              <div
                key={key}
                ref={virtualizer.attachRow}
                className="absolute inset-x-0 top-0 contain-content"
                style={{ transform: virtualizer.positionOf(key) }}
                data-row={key}
              >
                {renderRow(item, {
                  position: index + 1,
                  total: items.length,
                  isSelected: index === selectedIndex,
                })}
              </div>
            );
          },
        )}
      </div>
      {children}
    </div>
  );
}
