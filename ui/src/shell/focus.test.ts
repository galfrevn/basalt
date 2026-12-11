import { expect, test } from "bun:test";
import { createFocusReturn } from "./focus";

test("closing a panel restores the previously focused element", () => {
  const previousDocument = globalThis.document;
  const previousElement = globalThis.HTMLElement;
  let focused = false;
  class Element {
    isConnected = true;
    focus() {
      focused = true;
    }
  }
  Object.defineProperty(globalThis, "HTMLElement", { configurable: true, value: Element });
  Object.defineProperty(globalThis, "document", {
    configurable: true,
    value: { activeElement: new Element() },
  });
  try {
    const focus = createFocusReturn();
    focus.onOpenAutoFocus();
    const event = new Event("close", { cancelable: true });
    focus.onCloseAutoFocus(event);
    expect(focused).toBe(true);
    expect(event.defaultPrevented).toBe(true);
  } finally {
    Object.defineProperty(globalThis, "HTMLElement", {
      configurable: true,
      value: previousElement,
    });
    Object.defineProperty(globalThis, "document", { configurable: true, value: previousDocument });
  }
});
