export interface Span {
  first: number;
  last: number;
  isNearEnd: boolean;
  anchor: number;
  lastVisible: number;
  isAtTop: boolean;
}

export interface Reach {
  first: number;
  last: number;
}

export interface LaidOutSpan<Item> {
  items: readonly Item[];
  span: Span;
}

const empty: Span = {
  first: 0,
  last: -1,
  isNearEnd: false,
  anchor: 0,
  lastVisible: -1,
  isAtTop: true,
};
const negligible = 0.01;
const pagingWindow = 2000;
const motionSmoothing = 100;
const pauseBetweenMotions = 150;
const endRetryInterval = 1000;

export function feedTop(top: number, offset: number): number {
  return top - offset;
}

export function scrollerTop(top: number, offset: number): number {
  return top + offset;
}

export function createEndTracker(): (isNearEnd: boolean, count: number, now: number) => boolean {
  let previousCount = 0;
  let wasNearEnd = false;
  let reachedCount = 0;
  let reachedAt = -Infinity;
  return (isNearEnd, count, now) => {
    const isApproached = isNearEnd && (!wasNearEnd || count !== previousCount);
    const isRetry = count === reachedCount;
    const reached = isApproached && count > 0 && (!isRetry || now - reachedAt >= endRetryInterval);
    wasNearEnd = isNearEnd;
    previousCount = count;
    if (reached) {
      reachedCount = count;
      reachedAt = now;
    }
    return reached;
  };
}

export function pagingLead(overscan: number, velocity: number): number {
  return Math.max(overscan, velocity * pagingWindow);
}

export function startsOf(
  keys: readonly string[],
  measured: ReadonlyMap<string, number>,
  estimates: readonly number[],
): number[] {
  const starts = [0];
  let offset = 0;
  keys.forEach((key, index) => {
    offset += measured.get(key) ?? estimates[index] ?? 0;
    starts.push(offset);
  });
  return starts;
}

export function indexAt(starts: readonly number[], offset: number): number {
  let low = 0;
  let high = starts.length - 2;
  while (low < high) {
    const middle = Math.ceil((low + high) / 2);
    if ((starts[middle] ?? 0) <= offset) low = middle;
    else high = middle - 1;
  }
  return Math.max(0, low);
}

export function firstFullyVisible(starts: readonly number[], top: number, height: number): number {
  if (starts.length < 2) return -1;
  const anchor = indexAt(starts, top);
  const first = (starts[anchor] ?? 0) < top ? anchor + 1 : anchor;
  for (let index = first; index < starts.length - 1; index++) {
    if ((starts[index + 1] ?? Infinity) <= top + height) return index;
    if ((starts[index] ?? Infinity) >= top + height) break;
  }
  return anchor;
}

export function spanOf(
  starts: readonly number[],
  top: number,
  height: number,
  overscan: number,
  offset = 0,
  lead = overscan,
): Span {
  if (starts.length < 2) return empty;
  const bottom = top + height + overscan;
  return {
    first: indexAt(starts, top - overscan),
    last: indexAt(starts, bottom),
    isNearEnd: top + height + lead >= (starts.at(-1) ?? 0),
    anchor: indexAt(starts, top),
    lastVisible: indexAt(starts, top + height),
    isAtTop: top + offset <= negligible,
  };
}

export function aheadOf(
  starts: readonly number[],
  top: number,
  height: number,
  overscan: number,
  isDescending: boolean,
): Reach | null {
  const count = starts.length - 1;
  if (count < 1) return null;
  const reach = isDescending
    ? {
        first: indexAt(starts, top + height + overscan) + 1,
        last: indexAt(starts, top + height * 2 + overscan),
      }
    : {
        first: indexAt(starts, top - overscan - height),
        last: indexAt(starts, top - overscan) - 1,
      };
  return reach.first <= reach.last && reach.first < count && reach.last >= 0 ? reach : null;
}

export function mountedSpan<Item>(current: LaidOutSpan<Item>, deferred: LaidOutSpan<Item>): Span {
  const isVisibleCovered =
    deferred.items === current.items &&
    deferred.span.first <= current.span.anchor &&
    deferred.span.last >= current.span.lastVisible;
  return isVisibleCovered ? deferred.span : current.span;
}

export function revealedTop(
  starts: readonly number[],
  index: number,
  top: number,
  height: number,
): number {
  const start = starts[index] ?? 0;
  const end = starts[index + 1] ?? start;
  if (start < top || end - start > height) return start;
  if (end > top + height) return end - height;
  return top;
}

export interface Layout {
  readonly span: Span;
  readonly ahead: Reach | null;
  readonly starts: readonly number[];
  readonly top: number;
  readonly height: number;
  startOf(key: string): number | undefined;
  setItems(keys: readonly string[], estimates: readonly number[]): void;
  scrolled(top: number, offset?: number, time?: number): void;
  rested(): void;
  resized(height: number): void;
  measured(sizes: readonly { key: string; size: number }[]): void;
  takeCorrectedTop(): number | null;
}

export function createLayout(initialHeight: number, overscanRatio: number): Layout {
  let keys: readonly string[] = [];
  let estimates: readonly number[] = [];
  let indexes = new Map<string, number>();
  let starts = [0];
  let top = 0;
  let offset = 0;
  let height = initialHeight;
  let span = empty;
  let isDescending: boolean | null = null;
  let velocity = 0;
  let movedAt: number | null = null;
  let ahead: Reach | null = null;
  let correctedTop: number | null = null;
  const measured = new Map<string, number>();

  const refresh = () => {
    const overscan = height * overscanRatio;
    const next = spanOf(starts, top, height, overscan, offset, pagingLead(overscan, velocity));
    if (
      next.first !== span.first ||
      next.last !== span.last ||
      next.isNearEnd !== span.isNearEnd ||
      next.anchor !== span.anchor ||
      next.lastVisible !== span.lastVisible ||
      next.isAtTop !== span.isAtTop
    )
      span = next;
    const reach =
      isDescending === null
        ? null
        : aheadOf(starts, top, height, height * overscanRatio, isDescending);
    if (reach?.first !== ahead?.first || reach?.last !== ahead?.last) ahead = reach;
  };

  return {
    get span() {
      return span;
    },
    get ahead() {
      return ahead;
    },
    get starts() {
      return starts;
    },
    get top() {
      return top;
    },
    get height() {
      return height;
    },
    startOf(key) {
      const index = indexes.get(key);
      return index === undefined ? undefined : starts[index];
    },
    takeCorrectedTop() {
      const taken = correctedTop;
      correctedTop = null;
      return taken;
    },
    setItems(nextKeys, nextEstimates) {
      if (
        nextKeys.length === keys.length &&
        nextKeys.every(
          (key, index) => key === keys[index] && nextEstimates[index] === estimates[index],
        )
      )
        return;
      const anchor = keys.length && top >= -negligible ? indexAt(starts, top) : -1;
      const anchorKey = keys[anchor];
      const anchorOffset = top - (starts[anchor] ?? 0);
      keys = nextKeys;
      estimates = nextEstimates;
      indexes = new Map(keys.map((key, index) => [key, index]));
      starts = startsOf(keys, measured, estimates);
      const moved = anchorKey === undefined ? undefined : indexes.get(anchorKey);
      const anchoredTop = moved === undefined ? top : (starts[moved] ?? 0) + anchorOffset;
      if (Math.abs(anchoredTop - top) > negligible) correctedTop = anchoredTop;
      top = anchoredTop;
      refresh();
    },
    scrolled(nextTop, nextOffset = 0, time) {
      const travel = nextTop + nextOffset - (top + offset);
      if (Math.abs(travel) > negligible) isDescending = travel > 0;
      if (time !== undefined) {
        const elapsed = movedAt === null ? Infinity : time - movedAt;
        if (elapsed > pauseBetweenMotions) velocity = 0;
        else if (elapsed > 0)
          velocity += (travel / elapsed - velocity) * Math.min(1, elapsed / motionSmoothing);
        movedAt = time;
      }
      top = nextTop;
      offset = nextOffset;
      refresh();
    },
    rested() {
      velocity = 0;
      movedAt = null;
      refresh();
    },
    resized(nextHeight) {
      height = nextHeight;
      refresh();
    },
    measured(sizes) {
      let adjustment = 0;
      let isChanged = false;
      for (const { key, size } of sizes) {
        const index = indexes.get(key);
        if (index === undefined) continue;
        const known = measured.get(key);
        const previous = known ?? estimates[index] ?? 0;
        if (known !== undefined && Math.abs(size - previous) < negligible) continue;
        measured.set(key, size);
        isChanged = true;
        const start = starts[index] ?? 0;
        const isAbove = known === undefined ? start < top : start + previous <= top;
        if (isAbove) adjustment += size - previous;
      }
      if (!isChanged) return;
      starts = startsOf(keys, measured, estimates);
      if (Math.abs(adjustment) > negligible) {
        top += adjustment;
        correctedTop = top;
      }
      refresh();
    },
  };
}
