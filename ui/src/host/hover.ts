import type { Disposable, Listener, Portrait } from "@basalt/sdk";

import { tokenDuration } from "./document";
import { createStore } from "./store";

type Subject =
  | { readonly kind: "person"; readonly handle: string }
  | { readonly kind: "link"; readonly address: string };

type Card =
  | { readonly kind: "person"; readonly handle: string; readonly portrait: Portrait | null }
  | { readonly kind: "link"; readonly address: string };

type Side = "above" | "below";

interface Placement {
  readonly x: number;
  readonly y: number;
  readonly side: Side;
}

export interface Hovercard {
  readonly revision: number;
  readonly card: Card;
  readonly placement: Placement;
}

interface Delays {
  readonly open: number;
  readonly grace: number;
}

export interface Anchor {
  readonly isConnected: boolean;
  closest(selectors: string): Anchor | null;
  getAttribute(name: string): string | null;
  setAttribute(name: string, value: string): void;
  removeAttribute(name: string): void;
  matches(selectors: string): boolean;
  getBoundingClientRect(): { readonly left: number; readonly top: number; readonly bottom: number };
}

export interface Hover {
  readonly current: Hovercard | null;
  readonly isArmed: boolean;
  subscribe(listener: Listener<Hovercard | null>): Disposable;
  subscribeArmed(listener: Listener<boolean>): Disposable;
  start(): Disposable;
  install(target: EventTarget, delays: Delays): Disposable;
  dismiss(): void;
}

type Region =
  | { readonly kind: "none" }
  | { readonly kind: "card" }
  | { readonly kind: "anchor"; readonly anchor: Anchor; readonly subject: Subject };

type Phase =
  | { readonly kind: "idle" }
  | { readonly kind: "waiting"; readonly anchor: Anchor }
  | { readonly kind: "shown"; readonly anchor: Anchor; readonly isLeaving: boolean };

export const hoverLayerIdentifier = "hovercard";

export const handleAttribute = "data-hover-handle";
const linkAttribute = "data-hover-link";
const cardAttribute = "data-hover-card";
const regions = `[${handleAttribute}], [${linkAttribute}], [${cardAttribute}]`;
const nowhere: Region = { kind: "none" };
const idle: Phase = { kind: "idle" };

export function personAnchor(handle: string) {
  return { [handleAttribute]: handle };
}

export function linkAnchor(address: string) {
  return { [linkAttribute]: address };
}

export const cardRegion = { [cardAttribute]: "" };

function isAnchor(value: unknown): value is Anchor {
  return (
    typeof value === "object" &&
    value !== null &&
    "closest" in value &&
    typeof value.closest === "function"
  );
}

function regionOf(target: unknown): Region {
  const found = isAnchor(target) ? target.closest(regions) : null;
  if (found === null) return nowhere;
  if (found.getAttribute(cardAttribute) !== null) return { kind: "card" };
  const handle = found.getAttribute(handleAttribute);
  if (handle) return { kind: "anchor", anchor: found, subject: { kind: "person", handle } };
  const address = found.getAttribute(linkAttribute);
  if (address) return { kind: "anchor", anchor: found, subject: { kind: "link", address } };
  return nowhere;
}

function isSameRegion(first: Region, second: Region): boolean {
  if (first.kind === "anchor" && second.kind === "anchor") return first.anchor === second.anchor;
  return first.kind === second.kind;
}

function isMouse(event: Event): boolean {
  return !("pointerType" in event) || event.pointerType === "mouse";
}

function viewportHeight(): number {
  return typeof window === "undefined" ? 0 : window.innerHeight;
}

export function place(
  bounds: { readonly left: number; readonly top: number; readonly bottom: number },
  height: number,
): Placement {
  const side: Side = bounds.top + bounds.bottom > height ? "above" : "below";
  return { x: bounds.left, y: side === "below" ? bounds.bottom : bounds.top, side };
}

export function createHover(lookup: (handle: string) => Promise<Portrait | null>): Hover {
  const current = createStore<Hovercard | null>(null);
  const armed = createStore(false);
  let phase: Phase = idle;
  let timer: ReturnType<typeof setTimeout> | undefined;
  let revision = 0;
  let pointer: Region = nowhere;
  let focused: Region = nowhere;
  let delays: Delays = { open: 0, grace: 0 };

  const enter = (next: Phase) => {
    clearTimeout(timer);
    timer = undefined;
    phase = next;
  };

  const close = () => {
    if (phase.kind === "shown") phase.anchor.removeAttribute("aria-describedby");
    revision += 1;
    enter(idle);
    if (current.value !== null) current.set(null);
  };

  const show = async (anchor: Anchor, subject: Subject) => {
    const opening = revision;
    const card: Card =
      subject.kind === "link"
        ? subject
        : { ...subject, portrait: await lookup(subject.handle).catch(() => null) };
    if (opening !== revision) return;
    if (!anchor.isConnected) {
      close();
      return;
    }
    enter({ kind: "shown", anchor, isLeaving: false });
    anchor.setAttribute("aria-describedby", hoverLayerIdentifier);
    current.set({
      revision: opening,
      card,
      placement: place(anchor.getBoundingClientRect(), viewportHeight()),
    });
  };

  const dismiss = () => {
    if (phase.kind !== "idle") close();
  };

  const wanted = (): Region => {
    if (pointer.kind === "anchor") return pointer;
    if (pointer.kind === "card" && phase.kind === "shown") return pointer;
    return focused;
  };

  const reconcile = () => {
    const next = wanted();
    const isKept =
      next.kind === "card" ||
      (next.kind === "anchor" && phase.kind !== "idle" && phase.anchor === next.anchor);
    if (isKept) {
      if (phase.kind === "shown" && phase.isLeaving) enter({ ...phase, isLeaving: false });
      return;
    }
    if (next.kind === "none") {
      if (phase.kind === "waiting") close();
      if (phase.kind === "shown" && !phase.isLeaving) {
        enter({ ...phase, isLeaving: true });
        timer = setTimeout(close, delays.grace);
      }
      return;
    }
    close();
    if (!armed.value) armed.set(true);
    enter({ kind: "waiting", anchor: next.anchor });
    timer = setTimeout(() => void show(next.anchor, next.subject), delays.open);
  };

  const hover: Hover = {
    get current() {
      return current.value;
    },
    get isArmed() {
      return armed.value;
    },
    subscribe: current.subscribe,
    subscribeArmed: armed.subscribe,
    dismiss,
    start: () =>
      typeof window === "undefined"
        ? { dispose: () => {} }
        : hover.install(window, {
            open: tokenDuration("--duration-hover-open", 500),
            grace: tokenDuration("--duration-hover-grace", 200),
          }),
    install(target, chosen) {
      delays = chosen;
      const listeners: [string, (event: Event) => void, AddEventListenerOptions][] = [
        [
          "pointerover",
          (event) => {
            if (!isMouse(event)) return;
            const next = regionOf(event.target);
            if (isSameRegion(next, pointer)) return;
            pointer = next;
            reconcile();
          },
          { passive: true },
        ],
        [
          "pointerout",
          (event) => {
            if (!isMouse(event) || ("relatedTarget" in event && event.relatedTarget !== null))
              return;
            pointer = nowhere;
            reconcile();
          },
          { passive: true },
        ],
        [
          "focusin",
          (event) => {
            const next = regionOf(event.target);
            focused =
              next.kind === "anchor" && next.anchor.matches(":focus-visible") ? next : nowhere;
            reconcile();
          },
          {},
        ],
        [
          "focusout",
          () => {
            focused = nowhere;
            reconcile();
          },
          {},
        ],
        [
          "keydown",
          (event) => {
            if (phase.kind !== "shown" || !("key" in event) || event.key !== "Escape") return;
            event.preventDefault();
            event.stopPropagation();
            close();
          },
          { capture: true },
        ],
        [
          "pointerdown",
          (event) => {
            if (regionOf(event.target).kind !== "card") dismiss();
          },
          { capture: true, passive: true },
        ],
        ["scroll", dismiss, { capture: true, passive: true }],
        ["blur", dismiss, {}],
      ];
      for (const [type, listener, options] of listeners)
        target.addEventListener(type, listener, options);
      return {
        dispose: () => {
          for (const [type, listener, options] of listeners)
            target.removeEventListener(type, listener, options);
          pointer = nowhere;
          focused = nowhere;
          dismiss();
        },
      };
    },
  };
  return hover;
}
