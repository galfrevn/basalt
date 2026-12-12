import { describe, expect, test } from "bun:test";

import {
  aheadOf,
  createEndTracker,
  createLayout,
  feedTop,
  indexAt,
  firstFullyVisible,
  mountedSpan,
  pagingLead,
  revealedTop,
  scrollerTop,
  spanOf,
  startsOf,
} from "./layout";

const keys = ["a", "b", "c", "d", "e"];
const estimates = [100, 100, 100, 100, 100];

describe("layout", () => {
  test("paging selects the first fully visible row and falls back for oversized rows", () => {
    expect(firstFullyVisible([0, 100, 200, 300, 400], 150, 200)).toBe(2);
    expect(firstFullyVisible([0, 100, 500], 150, 200)).toBe(1);
    expect(firstFullyVisible([0], 0, 100)).toBe(-1);
  });
  test("the feed offset translates scrolling and revealing between coordinate systems", () => {
    expect(feedTop(500, 300)).toBe(200);
    expect(feedTop(100, 300)).toBe(-200);
    expect(scrollerTop(revealedTop([0, 100, 200, 300, 400], 3, feedTop(300, 300), 200), 300)).toBe(
      500,
    );
    expect(spanOf([0, 100, 200, 300, 400], feedTop(500, 300), 100, 0).first).toBe(2);
  });

  test("the end is reached again when entries grow without adding a grid row", () => {
    const reached = createEndTracker();
    expect(reached(true, 1, 0)).toBe(true);
    expect(reached(true, 1, 10)).toBe(false);
    expect(reached(true, 2, 20)).toBe(true);
    expect(reached(true, 3, 30)).toBe(true);
    expect(reached(false, 3, 2000)).toBe(false);
    expect(reached(true, 3, 2010)).toBe(true);
    expect(reached(true, 0, 4000)).toBe(false);
  });

  test("a near end that flickers loads the same page once until a second has passed", () => {
    const reached = createEndTracker();
    expect(reached(true, 5, 0)).toBe(true);
    expect(reached(false, 5, 100)).toBe(false);
    expect(reached(true, 5, 200)).toBe(false);
    expect(reached(false, 5, 600)).toBe(false);
    expect(reached(true, 5, 1100)).toBe(true);
  });

  test("a page that lands before the end is near loads the next one when it comes near", () => {
    const reached = createEndTracker();
    expect(reached(true, 5, 0)).toBe(true);
    expect(reached(false, 9, 300)).toBe(false);
    expect(reached(true, 9, 500)).toBe(true);
  });

  test("a new page reached at the end loads the next one at once", () => {
    const reached = createEndTracker();
    expect(reached(true, 5, 0)).toBe(true);
    expect(reached(true, 9, 50)).toBe(true);
  });
  test("starts use measured sizes before estimates", () => {
    expect(startsOf(keys, new Map([["b", 250]]), estimates)).toEqual([0, 100, 350, 450, 550, 650]);
  });

  test("the row under an offset is found by its start", () => {
    const starts = [0, 100, 350, 450];
    expect(indexAt(starts, -40)).toBe(0);
    expect(indexAt(starts, 99)).toBe(0);
    expect(indexAt(starts, 100)).toBe(1);
    expect(indexAt(starts, 400)).toBe(2);
    expect(indexAt(starts, 9000)).toBe(2);
  });

  test("the span covers the viewport and the overscan on both sides", () => {
    const starts = startsOf(keys, new Map(), estimates);
    expect(spanOf(starts, 200, 100, 0)).toEqual({
      first: 2,
      last: 3,
      isNearEnd: false,
      anchor: 2,
      lastVisible: 3,
      isAtTop: false,
    });
    expect(spanOf(starts, 200, 100, 100)).toEqual({
      first: 1,
      last: 4,
      isNearEnd: false,
      anchor: 2,
      lastVisible: 3,
      isAtTop: false,
    });
    expect(spanOf([0], 0, 100, 100)).toEqual({
      first: 0,
      last: -1,
      isNearEnd: false,
      anchor: 0,
      lastVisible: -1,
      isAtTop: true,
    });
  });

  test("rows entering the overscan may mount later, but a visible row never waits", () => {
    const starts = startsOf(keys, new Map(), estimates);
    const scrolled = { items: keys, span: spanOf(starts, 200, 100, 100) };
    const earlier = { items: keys, span: spanOf(starts, 150, 100, 100) };
    const behind = { items: keys, span: spanOf(starts, 0, 100, 100) };
    const replaced = { items: [...keys], span: earlier.span };
    expect(mountedSpan(scrolled, earlier)).toBe(earlier.span);
    expect(mountedSpan(scrolled, behind)).toBe(scrolled.span);
    expect(mountedSpan(scrolled, replaced)).toBe(scrolled.span);
  });

  test("the anchor is the row under the viewport top and the top is the very start", () => {
    const starts = startsOf(keys, new Map(), estimates);
    expect(spanOf(starts, 0, 100, 0).anchor).toBe(0);
    expect(spanOf(starts, 0, 100, 0).isAtTop).toBe(true);
    expect(spanOf(starts, 1, 100, 0).isAtTop).toBe(false);
    expect(spanOf(starts, 350, 100, 0).anchor).toBe(3);
  });

  test("the top notice remains until the scroller reaches the top above a feed header", () => {
    const layout = createLayout(100, 0);
    layout.setItems(keys, estimates);
    layout.scrolled(-50, 100);
    expect(layout.span.isAtTop).toBe(false);
    layout.scrolled(-100, 100);
    expect(layout.span.isAtTop).toBe(true);
  });

  test("the end is near once the overscan reaches past the last row", () => {
    const starts = startsOf(keys, new Map(), estimates);
    expect(spanOf(starts, 300, 100, 99).isNearEnd).toBe(false);
    expect(spanOf(starts, 300, 100, 100).isNearEnd).toBe(true);
  });

  test("revealing a row scrolls only as far as needed", () => {
    const starts = [0, 100, 200, 300, 400];
    expect(revealedTop(starts, 1, 0, 250)).toBe(0);
    expect(revealedTop(starts, 3, 0, 250)).toBe(150);
    expect(revealedTop(starts, 0, 150, 250)).toBe(0);
  });

  test("a row taller than the viewport is revealed from its top", () => {
    expect(revealedTop([0, 100, 600], 1, 0, 250)).toBe(100);
  });

  test("prepended rows keep the reader on the row they were reading", () => {
    const layout = createLayout(100, 0);
    layout.setItems(keys, estimates);
    layout.scrolled(230);
    layout.setItems(["new", ...keys], [80, ...estimates]);
    expect(layout.top).toBe(310);
    expect(layout.takeCorrectedTop()).toBe(310);
    expect(layout.takeCorrectedTop()).toBeNull();
  });

  test("prepended rows wait above a reader at the very top", () => {
    const layout = createLayout(100, 0);
    layout.setItems(keys, estimates);
    layout.setItems(["new", ...keys], [80, ...estimates]);
    expect(layout.top).toBe(80);
    expect(layout.takeCorrectedTop()).toBe(80);
    expect(layout.span.anchor).toBe(1);
    expect(layout.span.isAtTop).toBe(false);
  });

  test("prepended rows appear under a feed header that is still in view", () => {
    const layout = createLayout(100, 0);
    layout.setItems(keys, estimates);
    layout.scrolled(-60, 60);
    layout.setItems(["new", ...keys], [80, ...estimates]);
    expect(layout.top).toBe(-60);
    expect(layout.takeCorrectedTop()).toBeNull();
  });

  test("a branch folded above the viewport keeps the reader on the row they were reading", () => {
    const layout = createLayout(100, 0);
    layout.setItems(keys, estimates);
    layout.scrolled(330);
    const anchor = layout.span.anchor;
    layout.setItems(["a", "d", "e"], [100, 100, 100]);
    expect(layout.top).toBe(130);
    expect(layout.takeCorrectedTop()).toBe(130);
    expect(layout.span.anchor).toBe(anchor - 2);
    layout.setItems(keys, estimates);
    expect(layout.top).toBe(330);
    expect(layout.takeCorrectedTop()).toBe(330);
  });

  test("a branch folded below the viewport top leaves the scroll position alone", () => {
    const layout = createLayout(100, 0);
    layout.setItems(keys, estimates);
    layout.scrolled(130);
    layout.setItems(["a", "b", "e"], [100, 100, 100]);
    expect(layout.top).toBe(130);
    expect(layout.takeCorrectedTop()).toBeNull();
  });

  test("appended rows leave the scroll position alone", () => {
    const layout = createLayout(100, 0);
    layout.setItems(keys, estimates);
    layout.scrolled(230);
    layout.setItems([...keys, "f"], [...estimates, 100]);
    expect(layout.takeCorrectedTop()).toBeNull();
  });

  test("a first measurement above the viewport moves the scroll position by the difference", () => {
    const layout = createLayout(100, 0);
    layout.setItems(keys, estimates);
    layout.scrolled(250);
    layout.measured([
      { key: "a", size: 140 },
      { key: "d", size: 300 },
    ]);
    expect(layout.top).toBe(290);
    expect(layout.startOf("d")).toBe(340);
    expect(layout.takeCorrectedTop()).toBe(290);
  });

  test("a row that grows below the top of the viewport does not move the scroll position", () => {
    const layout = createLayout(100, 0);
    layout.setItems(keys, estimates);
    layout.measured([{ key: "c", size: 100 }]);
    layout.scrolled(250);
    layout.measured([{ key: "c", size: 180 }]);
    expect(layout.top).toBe(250);
    expect(layout.takeCorrectedTop()).toBeNull();
  });

  test("the span changes identity only when its rows change", () => {
    const layout = createLayout(100, 0);
    layout.setItems(keys, estimates);
    layout.scrolled(260);
    const before = layout.span;
    layout.scrolled(270);
    expect(layout.span).toBe(before);
    layout.scrolled(360);
    expect(layout.span).not.toBe(before);
    expect(layout.span).toEqual({
      first: 3,
      last: 4,
      isNearEnd: false,
      anchor: 3,
      lastVisible: 4,
      isAtTop: false,
    });
  });
});

describe("rows ahead", () => {
  const tenRows = Array.from({ length: 10 }, (_, index) => `row-${index}`);
  const tenEstimates = tenRows.map(() => 100);

  test("the rows ahead lie one viewport beyond the overscan in the direction of travel", () => {
    const starts = startsOf(tenRows, new Map(), tenEstimates);
    expect(aheadOf(starts, 300, 100, 100, true)).toEqual({ first: 6, last: 6 });
    expect(aheadOf(starts, 300, 200, 200, true)).toEqual({ first: 8, last: 9 });
    expect(aheadOf(starts, 600, 100, 100, false)).toEqual({ first: 4, last: 4 });
  });

  test("nothing lies ahead past either end of the feed", () => {
    const starts = startsOf(tenRows, new Map(), tenEstimates);
    expect(aheadOf(starts, 800, 100, 100, true)).toBeNull();
    expect(aheadOf(starts, 100, 100, 100, false)).toBeNull();
    expect(aheadOf([0], 0, 100, 100, true)).toBeNull();
  });

  test("nothing is ahead until the reader scrolls, then it follows the direction", () => {
    const layout = createLayout(100, 1);
    layout.setItems(tenRows, tenEstimates);
    layout.scrolled(0);
    expect(layout.ahead).toBeNull();
    layout.scrolled(300);
    expect(layout.ahead).toEqual({ first: 6, last: 6 });
    layout.scrolled(250);
    expect(layout.ahead).toEqual({ first: 0, last: 0 });
  });

  test("a scroll correction for a row measured above the viewport is not travel", () => {
    const layout = createLayout(100, 1);
    layout.setItems(tenRows, tenEstimates);
    layout.scrolled(600);
    layout.scrolled(500);
    const before = layout.ahead;
    layout.measured([{ key: "row-1", size: 300 }]);
    const corrected = layout.takeCorrectedTop();
    expect(corrected).toBe(700);
    layout.scrolled(corrected ?? 0);
    expect(layout.ahead).toEqual({ first: 3, last: 3 });
    expect(before).toEqual({ first: 3, last: 3 });
  });

  test("a header that grows moves the feed but is not travel", () => {
    const layout = createLayout(100, 1);
    layout.setItems(tenRows, tenEstimates);
    layout.scrolled(400, 0);
    expect(layout.ahead).toEqual({ first: 7, last: 7 });
    layout.scrolled(300, 100);
    expect(layout.ahead).toEqual({ first: 6, last: 6 });
  });
});

describe("paging lead", () => {
  const longFeed = Array.from({ length: 100 }, (_, index) => `row-${index}`);
  const evenSizes = longFeed.map(() => 100);

  test("a slow reader starts loading one viewport before the end, a fast one earlier", () => {
    expect(pagingLead(800, 0)).toBe(800);
    expect(pagingLead(800, 0.2)).toBe(800);
    expect(pagingLead(800, 2)).toBe(4000);
    expect(pagingLead(800, -3)).toBe(800);
  });

  test("scrolling fast reaches the end sooner than scrolling slowly", () => {
    const slow = createLayout(800, 1);
    slow.setItems(longFeed, evenSizes);
    const fast = createLayout(800, 1);
    fast.setItems(longFeed, evenSizes);
    for (let frame = 0; frame <= 10; frame++) {
      slow.scrolled(6000 + frame * 2, 0, frame * 8);
      fast.scrolled(6000 + frame * 24, 0, frame * 8);
    }
    expect(slow.span.isNearEnd).toBe(false);
    expect(fast.span.isNearEnd).toBe(true);
  });

  test("the lead falls back to one viewport once the reader stops", () => {
    const layout = createLayout(800, 1);
    layout.setItems(longFeed, evenSizes);
    for (let frame = 0; frame <= 10; frame++) layout.scrolled(6000 + frame * 24, 0, frame * 8);
    expect(layout.span.isNearEnd).toBe(true);
    layout.rested();
    expect(layout.span.isNearEnd).toBe(false);
  });

  test("a pause resets the speed so a single jump after it is not a fast scroll", () => {
    const layout = createLayout(800, 1);
    layout.setItems(longFeed, evenSizes);
    layout.scrolled(1000, 0, 0);
    layout.scrolled(6200, 0, 1000);
    expect(layout.span.isNearEnd).toBe(false);
  });

  test("a scroll correction for a measured row adds no speed", () => {
    const layout = createLayout(800, 1);
    layout.setItems(longFeed, evenSizes);
    layout.scrolled(6000, 0, 0);
    layout.scrolled(6010, 0, 8);
    layout.measured([{ key: "row-1", size: 2000 }]);
    layout.scrolled(layout.takeCorrectedTop() ?? 0, 0, 16);
    expect(layout.top).toBe(7910);
    expect(layout.span.isNearEnd).toBe(false);
  });
});
