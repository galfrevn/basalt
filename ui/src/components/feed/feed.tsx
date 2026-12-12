import {
  useContext,
  useEffect,
  useEffectEvent,
  useLayoutEffect,
  useRef,
  useState,
  useSyncExternalStore,
  type ReactNode,
} from "react";
import { prefersReducedMotion } from "@/host/document";
import { ScrollerContext } from "./scroller";
import { createVirtualizer } from "./virtualizer";

const overscanRatio = 1;

export interface FeedRow {
  position: number;
  total: number;
  isSelected: boolean;
}

export interface FeedProps<Item> {
  label: string;
  items: readonly Item[];
  identify: (item: Item) => string;
  estimate: (item: Item) => number;
  renderRow: (item: Item, row: FeedRow) => ReactNode;
  selected: string | null;
  isBusy: boolean;
  onEndReached: () => void;
  header?: ReactNode;
  isFocusRequired?: boolean;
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
  selected,
  isBusy,
  onEndReached,
  header,
  isFocusRequired = false,
  children,
}: FeedProps<Item>) {
  const [virtualizer] = useState(() =>
    createVirtualizer(typeof window === "undefined" ? 0 : window.innerHeight, overscanRatio),
  );
  const [laidOut, setLaidOut] = useState<readonly Item[] | null>(null);
  if (laidOut !== items) {
    setLaidOut(items);
    virtualizer.setItems(items.map(identify), items.map(estimate));
  }
  const { first, last, isNearEnd } = useSyncExternalStore(
    virtualizer.subscribe,
    () => virtualizer.span,
    () => virtualizer.span,
  );
  const [focused, setFocused] = useState<string | null>(null);
  const clicked = useRef<string | null>(null);
  const scroller = useContext(ScrollerContext);
  const headerElement = useRef<HTMLDivElement>(null);

  useLayoutEffect(
    () => virtualizer.attachScroller(scroller?.current ?? null, headerElement.current),
    [virtualizer, scroller],
  );

  useLayoutEffect(() => virtualizer.place());

  const selectedIndex =
    selected === null ? -1 : items.findIndex((item) => identify(item) === selected);
  const focusedIndex =
    focused === null ? -1 : items.findIndex((item) => identify(item) === focused);

  const reveal = useEffectEvent((key: string) => {
    const wasClicked = clicked.current === key;
    clicked.current = null;
    if (selectedIndex < 0 || wasClicked) return;
    virtualizer.reveal(selectedIndex, prefersReducedMotion());
    virtualizer.focusRow(key, isFocusRequired);
  });
  useLayoutEffect(() => {
    if (selected !== null) reveal(selected);
  }, [selected]);

  const reachEnd = useEffectEvent(() => onEndReached());
  useEffect(() => {
    if (isNearEnd && items.length > 0) reachEnd();
  }, [isNearEnd, items.length]);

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
