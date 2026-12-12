import { expect, test } from "bun:test";
import { createVirtualizer } from "./virtualizer";

function nothing() {}

test("the newest posts request scrolls smoothly from far away", () => {
  const previous = globalThis.ResizeObserver;
  globalThis.ResizeObserver = class {
    observe() {}
    disconnect() {}
    unobserve() {}
  } as unknown as typeof ResizeObserver;
  try {
    let onScroll = nothing;
    let request: ScrollToOptions | undefined;
    const scroller = {
      scrollTop: 5000,
      addEventListener: (_type: string, listener: () => void) => {
        onScroll = listener;
      },
      removeEventListener: () => {},
      scrollTo: (options: ScrollToOptions) => {
        request = options;
      },
    };
    const virtualizer = createVirtualizer(100, 1);
    virtualizer.setItems(["first", "second"], [5000, 5000]);
    virtualizer.attachScroller(scroller as unknown as HTMLElement);
    onScroll();
    virtualizer.reveal(0, false, true);
    expect(request).toEqual({ top: 0, behavior: "smooth" });
    virtualizer.reveal(0, true, true);
    expect(request).toEqual({ top: 0, behavior: "instant" });
  } finally {
    globalThis.ResizeObserver = previous;
  }
});
