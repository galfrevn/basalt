import { expect, test } from "bun:test";
import { createVirtualizer } from "./virtualizer";

test("a selected list row can take focus from outside the scroller", () => {
  const previousElement = Object.getOwnPropertyDescriptor(globalThis, "HTMLElement");
  const previousDocument = Object.getOwnPropertyDescriptor(globalThis, "document");
  const previousObserver = Object.getOwnPropertyDescriptor(globalThis, "ResizeObserver");
  class ElementDouble {
    dataset = { row: "list" };
    firstElementChild: ElementDouble | null = null;
    isFocused = false;
    contains() {
      return false;
    }
    querySelector() {
      return null;
    }
    focus() {
      this.isFocused = true;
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
