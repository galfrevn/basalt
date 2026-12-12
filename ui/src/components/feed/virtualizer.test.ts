import { expect, test } from "bun:test";
import { createVirtualizer, type ScrollerSurroundings } from "./virtualizer";

test("a selected list row can take focus from outside the scroller", () => {
  const previousElement = Object.getOwnPropertyDescriptor(globalThis, "HTMLElement");
  const previousDocument = Object.getOwnPropertyDescriptor(globalThis, "document");
  const previousObserver = Object.getOwnPropertyDescriptor(globalThis, "ResizeObserver");
  class ElementDouble {
    dataset = { row: "list" };
    firstElementChild: ElementDouble | null = null;
    isFocused = false;
    focusOptions: FocusOptions | undefined;
    attributes = new Set<string>();
    onBlur: (() => void) | undefined;
    setAttribute(name: string) {
      this.attributes.add(name);
    }
    removeAttribute(name: string) {
      this.attributes.delete(name);
    }
    addEventListener(name: string, listener: () => void) {
      if (name === "blur") this.onBlur = listener;
    }
    contains(element: unknown) {
      return element === this;
    }
    querySelector() {
      return null;
    }
    focus(options?: FocusOptions) {
      this.isFocused = true;
      this.focusOptions = options;
    }
  }
  Object.defineProperty(globalThis, "HTMLElement", { configurable: true, value: ElementDouble });
  Object.defineProperty(globalThis, "document", {
    configurable: true,
    value: { activeElement: null },
  });
  Object.defineProperty(globalThis, "ResizeObserver", { configurable: true, value: undefined });
  try {
    const row = new ElementDouble();
    const container = new ElementDouble();
    container.firstElementChild = row;
    const virtualizer = createVirtualizer(100, 0);
    virtualizer.attachRow(container as unknown as HTMLElement);
    virtualizer.focusRow("list", false);
    expect(row.isFocused).toBe(false);
    virtualizer.focusRow("list", true);
    expect(row.isFocused).toBe(true);
    expect(row.focusOptions).toEqual({ preventScroll: true });
    expect(row.attributes.has("data-shortcut-focus")).toBe(true);
    row.onBlur?.();
    expect(row.attributes.has("data-shortcut-focus")).toBe(false);
    Object.defineProperty(globalThis, "document", {
      configurable: true,
      value: { activeElement: row },
    });
    virtualizer.focusRow("list", false);
    expect(row.attributes.has("data-shortcut-focus")).toBe(true);
  } finally {
    for (const [key, descriptor] of [
      ["HTMLElement", previousElement],
      ["document", previousDocument],
      ["ResizeObserver", previousObserver],
    ] as const) {
      if (descriptor) Object.defineProperty(globalThis, key, descriptor);
      else Reflect.deleteProperty(globalThis, key);
    }
  }
});

function nothing() {}

const unsurrounded: ScrollerSurroundings = { header: null, sticky: null, onDirectionChange: null };

test("the virtualizer reports scroll direction using its own offset", () => {
  const previous = globalThis.ResizeObserver;
  globalThis.ResizeObserver = class {
    observe() {}
    disconnect() {}
    unobserve() {}
  } as unknown as typeof ResizeObserver;
  try {
    let onScroll = nothing;
    const scroller = {
      scrollTop: 30,
      clientHeight: 100,
      addEventListener: (_type: string, listener: () => void) => {
        onScroll = listener;
      },
      removeEventListener: nothing,
    };
    const movements: boolean[] = [];
    const virtualizer = createVirtualizer(100, 0);
    virtualizer.attachScroller(scroller as unknown as HTMLElement, {
      ...unsurrounded,
      onDirectionChange: (isDescending) => {
        movements.push(isDescending);
      },
    });
    scroller.scrollTop = 60;
    onScroll();
    scroller.scrollTop = 20;
    onScroll();
    expect(movements).toEqual([true, false]);
  } finally {
    globalThis.ResizeObserver = previous;
  }
});

test("the anchor excludes rows obscured by the sticky screen header", () => {
  const previous = globalThis.ResizeObserver;
  globalThis.ResizeObserver = class {
    observe() {}
    disconnect() {}
    unobserve() {}
  } as unknown as typeof ResizeObserver;
  try {
    const scroller = {
      scrollTop: 60,
      clientHeight: 200,
      addEventListener: nothing,
      removeEventListener: nothing,
    };
    const sticky = { offsetHeight: 60 };
    const virtualizer = createVirtualizer(200, 0);
    virtualizer.setItems(["first", "second", "third"], [100, 100, 100]);
    virtualizer.attachScroller(scroller as unknown as HTMLElement, {
      ...unsurrounded,
      sticky: sticky as HTMLElement,
    });
    expect(virtualizer.span.anchor).toBe(1);
    expect(virtualizer.span.isAtTop).toBe(false);
  } finally {
    globalThis.ResizeObserver = previous;
  }
});

test("a selected row is revealed when its scroller attaches after the request", () => {
  const previous = globalThis.ResizeObserver;
  globalThis.ResizeObserver = class {
    observe() {}
    disconnect() {}
    unobserve() {}
  } as unknown as typeof ResizeObserver;
  try {
    let request: ScrollToOptions | undefined;
    const scroller = {
      scrollTop: 0,
      clientHeight: 100,
      scrollHeight: 500,
      addEventListener: nothing,
      removeEventListener: nothing,
      scrollTo: (options: ScrollToOptions) => {
        request = options;
      },
    };
    const virtualizer = createVirtualizer(100, 0);
    virtualizer.setItems(["first", "second", "third"], [100, 100, 100]);
    virtualizer.reveal(2, true);
    virtualizer.attachScroller(scroller as unknown as HTMLElement, unsurrounded);
    expect(request).toEqual({ top: 200, behavior: "instant" });
    request = undefined;
    const cancelled = createVirtualizer(100, 0);
    cancelled.setItems(["first", "second", "third"], [100, 100, 100]);
    cancelled.reveal(2, true);
    cancelled.cancelReveal();
    cancelled.attachScroller(scroller as unknown as HTMLElement, unsurrounded);
    expect(request).toBeUndefined();
  } finally {
    globalThis.ResizeObserver = previous;
  }
});

test("paging scrolls a viewport and selects the first fully visible row", () => {
  const previous = globalThis.ResizeObserver;
  globalThis.ResizeObserver = class {
    observe() {}
    disconnect() {}
    unobserve() {}
  } as unknown as typeof ResizeObserver;
  try {
    let request: ScrollToOptions | undefined;
    const scroller = {
      scrollTop: 50,
      clientHeight: 200,
      scrollHeight: 500,
      addEventListener: nothing,
      removeEventListener: nothing,
      scrollTo: (options: ScrollToOptions) => {
        request = options;
      },
    };
    const virtualizer = createVirtualizer(200, 0);
    virtualizer.setItems(["a", "b", "c", "d", "e"], [100, 100, 100, 100, 100]);
    virtualizer.attachScroller(scroller as unknown as HTMLElement, unsurrounded);
    expect(virtualizer.page(1, false)).toBe(3);
    expect(request).toEqual({ top: 250, behavior: "smooth" });
    expect(virtualizer.page(-1, true)).toBe(0);
    expect(request).toEqual({ top: 0, behavior: "instant" });
  } finally {
    globalThis.ResizeObserver = previous;
  }
});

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
    virtualizer.attachScroller(scroller as unknown as HTMLElement, unsurrounded);
    onScroll();
    virtualizer.reveal(0, false, true);
    expect(request).toEqual({ top: 0, behavior: "smooth" });
    virtualizer.reveal(0, true, true);
    expect(request).toEqual({ top: 0, behavior: "instant" });
  } finally {
    globalThis.ResizeObserver = previous;
  }
});

test("the newest posts request reaches the scroller top above a feed header", () => {
  const previousElement = Object.getOwnPropertyDescriptor(globalThis, "HTMLElement");
  const previousObserver = Object.getOwnPropertyDescriptor(globalThis, "ResizeObserver");
  class ElementDouble {
    offsetTop = 0;
    offsetParent: ElementDouble | null = null;
    scrollTop = 500;
    clientHeight = 100;
    request: ScrollToOptions | undefined;
    addEventListener() {}
    removeEventListener() {}
    scrollTo(options: ScrollToOptions) {
      this.request = options;
    }
  }
  Object.defineProperty(globalThis, "HTMLElement", { configurable: true, value: ElementDouble });
  Object.defineProperty(globalThis, "ResizeObserver", {
    configurable: true,
    value: class {
      observe() {}
      disconnect() {}
      unobserve() {}
    },
  });
  try {
    const scroller = new ElementDouble();
    const container = new ElementDouble();
    container.offsetTop = 120;
    container.offsetParent = scroller;
    const virtualizer = createVirtualizer(100, 0);
    virtualizer.setItems(["first", "second"], [500, 500]);
    virtualizer.attachContainer(container as unknown as HTMLElement);
    virtualizer.attachScroller(scroller as unknown as HTMLElement, unsurrounded);
    virtualizer.reveal(0, false, true);
    expect(scroller.request).toEqual({ top: 0, behavior: "smooth" });
  } finally {
    for (const [key, descriptor] of [
      ["HTMLElement", previousElement],
      ["ResizeObserver", previousObserver],
    ] as const) {
      if (descriptor) Object.defineProperty(globalThis, key, descriptor);
      else Reflect.deleteProperty(globalThis, key);
    }
  }
});

test("restoring a row scrolls its saved offset below its start under a feed header", () => {
  const previousElement = Object.getOwnPropertyDescriptor(globalThis, "HTMLElement");
  const previousObserver = Object.getOwnPropertyDescriptor(globalThis, "ResizeObserver");
  class ElementDouble {
    offsetTop = 0;
    offsetParent: ElementDouble | null = null;
    scrollTop = 0;
    clientHeight = 100;
    request: ScrollToOptions | undefined;
    addEventListener() {}
    removeEventListener() {}
    scrollTo(options: ScrollToOptions) {
      this.request = options;
    }
  }
  Object.defineProperty(globalThis, "HTMLElement", { configurable: true, value: ElementDouble });
  Object.defineProperty(globalThis, "ResizeObserver", {
    configurable: true,
    value: class {
      observe() {}
      disconnect() {}
      unobserve() {}
    },
  });
  try {
    const scroller = new ElementDouble();
    const container = new ElementDouble();
    container.offsetTop = 120;
    container.offsetParent = scroller;
    const virtualizer = createVirtualizer(100, 0);
    virtualizer.setItems(["first", "second", "third"], [300, 200, 400]);
    virtualizer.attachContainer(container as unknown as HTMLElement);
    virtualizer.attachScroller(scroller as unknown as HTMLElement, unsurrounded);
    virtualizer.restoreRow("third", -40);
    expect(scroller.request).toEqual({ top: 580, behavior: "instant" });
  } finally {
    for (const [key, descriptor] of [
      ["HTMLElement", previousElement],
      ["ResizeObserver", previousObserver],
    ] as const) {
      if (descriptor) Object.defineProperty(globalThis, key, descriptor);
      else Reflect.deleteProperty(globalThis, key);
    }
  }
});

test("the last scroll position outlives a scroller that is detached when a screen is left", () => {
  const previous = globalThis.ResizeObserver;
  globalThis.ResizeObserver = class {
    observe() {}
    disconnect() {}
    unobserve() {}
  } as unknown as typeof ResizeObserver;
  try {
    let onScroll = nothing;
    const scroller = {
      scrollTop: 0,
      clientHeight: 100,
      addEventListener: (_type: string, listener: () => void) => {
        onScroll = listener;
      },
      removeEventListener: nothing,
    };
    const virtualizer = createVirtualizer(100, 0);
    virtualizer.setItems(["first", "second", "third"], [300, 200, 400]);
    const detach = virtualizer.attachScroller(scroller as unknown as HTMLElement, unsurrounded);
    scroller.scrollTop = 340;
    onScroll();
    detach?.();
    scroller.scrollTop = 0;
    expect(virtualizer.top).toBe(340);
    expect(virtualizer.span.anchor).toBe(1);
  } finally {
    globalThis.ResizeObserver = previous;
  }
});

test("the rows ahead are announced when scrolling moves them and not otherwise", () => {
  const previous = globalThis.ResizeObserver;
  globalThis.ResizeObserver = class {
    observe() {}
    disconnect() {}
    unobserve() {}
  } as unknown as typeof ResizeObserver;
  try {
    let onScroll = nothing;
    const scroller = {
      scrollTop: 0,
      clientHeight: 100,
      addEventListener: (_type: string, listener: () => void) => {
        onScroll = listener;
      },
      removeEventListener: nothing,
    };
    const virtualizer = createVirtualizer(100, 1);
    virtualizer.setItems(
      Array.from({ length: 20 }, (_, index) => `row-${index}`),
      Array.from({ length: 20 }, () => 100),
    );
    virtualizer.attachScroller(scroller as unknown as HTMLElement, unsurrounded);
    const announced: unknown[] = [];
    const unsubscribe = virtualizer.subscribeAhead((ahead) => announced.push(ahead));
    scroller.scrollTop = 300;
    onScroll();
    scroller.scrollTop = 350;
    onScroll();
    scroller.scrollTop = 250;
    onScroll();
    unsubscribe();
    scroller.scrollTop = 900;
    onScroll();
    expect(announced).toEqual([
      { first: 6, last: 6 },
      { first: 0, last: 0 },
    ]);
  } finally {
    globalThis.ResizeObserver = previous;
  }
});

test("a fast scroll nears the end early and the lead shrinks once scrolling rests", async () => {
  const previous = globalThis.ResizeObserver;
  globalThis.ResizeObserver = class {
    observe() {}
    disconnect() {}
    unobserve() {}
  } as unknown as typeof ResizeObserver;
  try {
    let onScroll = nothing;
    const scroller = {
      scrollTop: 0,
      clientHeight: 100,
      addEventListener: (_type: string, listener: () => void) => {
        onScroll = listener;
      },
      removeEventListener: nothing,
    };
    const virtualizer = createVirtualizer(100, 1);
    virtualizer.setItems(
      Array.from({ length: 40 }, (_, index) => `row-${index}`),
      Array.from({ length: 40 }, () => 100),
    );
    const detach = virtualizer.attachScroller(scroller as unknown as HTMLElement, unsurrounded);
    for (let step = 1; step <= 6; step++) {
      scroller.scrollTop = 2000 + step * 50;
      onScroll();
      await Bun.sleep(16);
    }
    expect(virtualizer.span.isNearEnd).toBe(true);
    await Bun.sleep(250);
    expect(virtualizer.span.isNearEnd).toBe(false);
    detach?.();
  } finally {
    globalThis.ResizeObserver = previous;
  }
});
