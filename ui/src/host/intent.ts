import type { Disposable, Media } from "@basalt/sdk";
import { avatarSize } from "@/styles/images";
import { fullSize } from "@/viewer/size";
import type { ApplicationHost } from "./host";
import { handleAttribute } from "./hover";
import { findEntry } from "./posts";

type Interest =
  | { readonly kind: "entry"; readonly identifier: string }
  | { readonly kind: "person"; readonly handle: string };

export interface IntentLoaders {
  readonly post: () => Promise<unknown>;
  readonly profile: () => Promise<unknown>;
  readonly viewer: () => Promise<unknown>;
}

interface Delays {
  readonly selection: number;
  readonly pointer: number;
}

const restingDelays: Delays = { selection: 150, pointer: 100 };
const rowAttribute = "data-row";

interface Dwell {
  enter(interest: Interest | null): void;
  cancel(): void;
}

function keyOf(interest: Interest): string {
  return interest.kind === "entry" ? `entry ${interest.identifier}` : `person ${interest.handle}`;
}

function createDwell(delay: number, rest: (interest: Interest) => void): Dwell {
  let current: string | null = null;
  let timer: ReturnType<typeof setTimeout> | undefined;
  const cancel = () => {
    clearTimeout(timer);
    current = null;
  };
  return {
    cancel,
    enter(interest) {
      const key = interest === null ? null : keyOf(interest);
      if (key === current) return;
      cancel();
      if (interest === null) return;
      current = key;
      timer = setTimeout(() => rest(interest), delay);
    },
  };
}

interface Located {
  closest(selectors: string): Located | null;
  getAttribute(name: string): string | null;
}

function isLocated(value: unknown): value is Located {
  return (
    typeof value === "object" &&
    value !== null &&
    "closest" in value &&
    typeof value.closest === "function"
  );
}

function interestAt(target: unknown): Interest | null {
  if (!isLocated(target)) return null;
  const handle = target.closest(`[${handleAttribute}]`)?.getAttribute(handleAttribute);
  if (handle) return { kind: "person", handle };
  const identifier = target.closest(`[${rowAttribute}]`)?.getAttribute(rowAttribute);
  return identifier ? { kind: "entry", identifier } : null;
}

function isMouse(event: Event): boolean {
  return !("pointerType" in event) || event.pointerType === "mouse";
}

function isPhoto(media: Media): media is Extract<Media, { kind: "photo" }> {
  return media.kind === "photo";
}

export function installIntent(
  host: ApplicationHost,
  loaders: IntentLoaders,
  target: EventTarget = window,
  delays: Delays = restingDelays,
): Disposable {
  let generation = 0;
  const rest = (interest: Interest) => {
    const current = ++generation;
    if (interest.kind === "person") {
      void loaders.profile().catch(() => {});
      void host.transport
        .portrait(interest.handle)
        .then((portrait) => {
          if (current !== generation || !portrait?.avatar) return;
          host.prefetch.intend([host.transport.image(portrait.avatar, avatarSize.profile)]);
        })
        .catch(() => {});
      return;
    }
    const entry = findEntry(host.snapshot, interest.identifier);
    if (entry?.kind !== "post") return;
    void loaders.post().catch(() => {});
    const photo = entry.post.media.find(isPhoto);
    if (photo) void loaders.viewer().catch(() => {});
    host.prefetch.intend(photo ? [host.transport.image(photo.original, fullSize(photo))] : []);
  };
  const selection = createDwell(delays.selection, rest);
  const pointer = createDwell(delays.pointer, rest);
  const subscription = host.selection.subscribe((identifier) =>
    selection.enter(identifier === null ? null : { kind: "entry", identifier }),
  );
  const listeners: [string, (event: Event) => void, AddEventListenerOptions][] = [
    [
      "pointerover",
      (event) => {
        if (isMouse(event)) pointer.enter(interestAt(event.target));
      },
      { passive: true },
    ],
    [
      "pointerout",
      (event) => {
        if (isMouse(event) && "relatedTarget" in event && event.relatedTarget === null)
          pointer.enter(null);
      },
      { passive: true },
    ],
    ["scroll", () => pointer.cancel(), { capture: true, passive: true }],
  ];
  for (const [type, listener, options] of listeners)
    target.addEventListener(type, listener, options);
  return {
    dispose() {
      subscription.dispose();
      selection.cancel();
      pointer.cancel();
      generation += 1;
      for (const [type, listener, options] of listeners)
        target.removeEventListener(type, listener, options);
    },
  };
}
