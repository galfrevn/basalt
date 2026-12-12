import type { Portrait } from "@basalt/sdk";
import { describe, expect, test } from "bun:test";

import {
  cardRegion,
  createHover,
  hoverLayerIdentifier,
  linkAnchor,
  personAnchor,
  place,
  type Anchor,
} from "./hover";

const delays = { open: 20, grace: 20 };
const settled = () => Bun.sleep(50);

class Node implements Anchor {
  isConnected = true;
  isFocusVisible = false;
  private readonly attributes: Map<string, string>;

  constructor(
    readonly parent: Node | null = null,
    attributes: Record<string, string> = {},
  ) {
    this.attributes = new Map(Object.entries(attributes));
  }

  closest(selectors: string): Node | null {
    const names = [...selectors.matchAll(/\[([^\]]+)\]/g)].map((match) => match[1] ?? "");
    if (names.some((name) => this.attributes.has(name))) return this;
    return this.parent?.closest(selectors) ?? null;
  }

  getAttribute(name: string): string | null {
    return this.attributes.get(name) ?? null;
  }

  setAttribute(name: string, value: string): void {
    this.attributes.set(name, value);
  }

  removeAttribute(name: string): void {
    this.attributes.delete(name);
  }

  matches(selectors: string): boolean {
    return selectors === ":focus-visible" && this.isFocusVisible;
  }

  getBoundingClientRect() {
    return { left: 24, top: 100, bottom: 120 };
  }
}

function portrait(handle: string): Portrait {
  return {
    identifier: `${handle}-identifier`,
    name: `${handle} name`,
    handle,
    avatar: null,
    banner: null,
    isVerified: false,
    bio: [],
    location: null,
    followers: 10,
    following: 2,
    isFollowingReader: true,
  };
}

function setup(
  lookup: (handle: string) => Promise<Portrait | null> = async (handle) => portrait(handle),
) {
  const asked: string[] = [];
  const hover = createHover((handle) => {
    asked.push(handle);
    return lookup(handle);
  });
  const window = new EventTarget();
  const installation = hover.install(window, delays);
  const send = (type: string, target: unknown, fields: Record<string, unknown> = {}) => {
    const event = new Event(type, { cancelable: true });
    Object.defineProperty(event, "target", { value: target });
    for (const [field, value] of Object.entries({
      pointerType: "mouse",
      relatedTarget: target,
      ...fields,
    }))
      Object.defineProperty(event, field, { value });
    window.dispatchEvent(event);
    return event;
  };
  const row = new Node();
  return {
    hover,
    asked,
    installation,
    send,
    row,
    person: (handle: string) => new Node(row, personAnchor(handle)),
    link: (address: string) => new Node(row, linkAnchor(address)),
    card: new Node(null, cardRegion),
  };
}

describe("hover cards", () => {
  test("pointing at an author shows their portrait after the open delay and not before", async () => {
    const { hover, send, person } = setup();
    const name = person("mara");
    send("pointerover", name);
    expect(hover.current).toBeNull();
    await settled();
    expect(hover.current?.card).toEqual({
      kind: "person",
      handle: "mara",
      portrait: portrait("mara"),
    });
    expect(hover.current?.placement).toEqual({ x: 24, y: 100, side: "above" });
    expect(name.getAttribute("aria-describedby")).toBe(hoverLayerIdentifier);
  });

  test("sweeping across several people before the delay looks up only the last one", async () => {
    const { hover, asked, send, person } = setup();
    for (const handle of ["mara", "noa", "ari"]) send("pointerover", person(handle));
    await settled();
    expect(asked).toEqual(["ari"]);
    expect(hover.current?.card).toMatchObject({ kind: "person", handle: "ari" });
  });

  test("a person nobody cached shows a card with only the handle", async () => {
    const unknown = setup(async () => null);
    unknown.send("pointerover", unknown.person("stranger"));
    await settled();
    expect(unknown.hover.current?.card).toEqual({
      kind: "person",
      handle: "stranger",
      portrait: null,
    });
    const failing = setup(() => Promise.reject(new Error("core unavailable")));
    failing.send("pointerover", failing.person("stranger"));
    await settled();
    expect(failing.hover.current?.card).toEqual({
      kind: "person",
      handle: "stranger",
      portrait: null,
    });
  });

  test("a link shows its full address without asking the core", async () => {
    const { hover, asked, send, link } = setup();
    send("pointerover", link("https://example.org/notes/2-4"));
    await settled();
    expect(hover.current?.card).toEqual({ kind: "link", address: "https://example.org/notes/2-4" });
    expect(asked).toEqual([]);
  });

  test("leaving the anchor closes the card after the grace period unless the pointer reaches the card", async () => {
    const { hover, send, person, row, card } = setup();
    const name = person("mara");
    send("pointerover", name);
    await settled();
    send("pointerover", row);
    send("pointerover", card);
    await settled();
    expect(hover.current?.card).toMatchObject({ handle: "mara" });
    send("pointerover", row);
    expect(hover.current).not.toBeNull();
    await settled();
    expect(hover.current).toBeNull();
    expect(name.getAttribute("aria-describedby")).toBeNull();
  });

  test("leaving before the delay opens nothing", async () => {
    const { hover, asked, send, person, row } = setup();
    send("pointerover", person("mara"));
    send("pointerover", row);
    await settled();
    expect(hover.current).toBeNull();
    expect(asked).toEqual([]);
  });

  test("escape closes an open card and keeps the key from other shortcuts", async () => {
    const { hover, send, person } = setup();
    const idle = send("keydown", null, { key: "Escape" });
    expect(idle.defaultPrevented).toBe(false);
    send("pointerover", person("mara"));
    await settled();
    const escape = send("keydown", null, { key: "Escape" });
    expect(escape.defaultPrevented).toBe(true);
    expect(hover.current).toBeNull();
  });

  test("a dismissed card stays closed while the pointer moves within the same anchor", async () => {
    const { hover, send, person } = setup();
    const avatar = person("mara");
    const picture = new Node(avatar);
    send("pointerover", avatar);
    await settled();
    send("keydown", null, { key: "Escape" });
    send("pointerover", picture);
    await settled();
    expect(hover.current).toBeNull();
  });

  test("scrolling closes an open card and cancels a pending one", async () => {
    const { hover, asked, send, person } = setup();
    send("pointerover", person("mara"));
    await settled();
    send("scroll", null);
    expect(hover.current).toBeNull();
    send("pointerover", person("noa"));
    send("scroll", null);
    await settled();
    expect(hover.current).toBeNull();
    expect(asked).toEqual(["mara"]);
  });

  test("a click outside the card closes it and a click inside keeps it", async () => {
    const { hover, send, person, card, row } = setup();
    send("pointerover", person("mara"));
    await settled();
    send("pointerdown", card);
    expect(hover.current).not.toBeNull();
    send("pointerdown", row);
    expect(hover.current).toBeNull();
  });

  test("keyboard focus opens a card and pointer focus from a click does not", async () => {
    const { hover, send, person } = setup();
    const clicked = person("mara");
    send("focusin", clicked);
    await settled();
    expect(hover.current).toBeNull();
    const tabbed = person("noa");
    tabbed.isFocusVisible = true;
    send("focusout", clicked);
    send("focusin", tabbed);
    await settled();
    expect(hover.current?.card).toMatchObject({ handle: "noa" });
    send("focusout", tabbed);
    await settled();
    expect(hover.current).toBeNull();
  });

  test("touch and pen pointers never open a card", async () => {
    const { hover, send, person } = setup();
    send("pointerover", person("mara"), { pointerType: "touch" });
    send("pointerover", person("noa"), { pointerType: "pen" });
    await settled();
    expect(hover.current).toBeNull();
  });

  test("an anchor that left the document during the delay shows nothing", async () => {
    const { hover, send, person } = setup();
    const name = person("mara");
    send("pointerover", name);
    name.isConnected = false;
    await settled();
    expect(hover.current).toBeNull();
  });

  test("a stale answer does not open a card for an anchor the pointer already left", async () => {
    let answer!: (value: Portrait | null) => void;
    const { hover, send, person, row } = setup(() => new Promise((resolve) => (answer = resolve)));
    send("pointerover", person("mara"));
    await settled();
    send("pointerover", row);
    answer(portrait("mara"));
    await settled();
    expect(hover.current).toBeNull();
  });

  test("the layer is armed by the first hover, before any card opens", () => {
    const { hover, send, person } = setup();
    const armed: boolean[] = [];
    hover.subscribeArmed((isArmed) => armed.push(isArmed));
    expect(hover.isArmed).toBe(false);
    send("pointerover", person("mara"));
    expect(hover.isArmed).toBe(true);
    expect(hover.current).toBeNull();
    send("pointerover", person("noa"));
    expect(armed).toEqual([true]);
  });

  test("disposing stops listening and closes the card", async () => {
    const { hover, send, person, installation } = setup();
    send("pointerover", person("mara"));
    await settled();
    installation.dispose();
    expect(hover.current).toBeNull();
    send("pointerover", person("noa"));
    await settled();
    expect(hover.current).toBeNull();
  });

  test("a card opens below an anchor in the upper half of the window and above one in the lower half", () => {
    expect(place({ left: 24, top: 100, bottom: 120 }, 800)).toEqual({
      x: 24,
      y: 120,
      side: "below",
    });
    expect(place({ left: 24, top: 600, bottom: 620 }, 800)).toEqual({
      x: 24,
      y: 600,
      side: "above",
    });
  });
});
