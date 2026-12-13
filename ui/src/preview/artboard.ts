import type {
  Destination,
  Entry,
  FindMatch,
  FindRange,
  EntryIdentifier,
  Media,
  Panel,
  PostIdentifier,
  Snapshot,
} from "@basalt/sdk";

import type { ApplicationHost } from "@/host/host";
import { plainText } from "@/timeline/text";
import type { Transport } from "@/host/transport";

type SettingsSection = "appearance" | "layout" | "plugins";

export type Overlay =
  | { readonly kind: "palette"; readonly query: string }
  | { readonly kind: "find"; readonly query: string }
  | { readonly kind: "panel"; readonly panel: Panel }
  | { readonly kind: "composer"; readonly post: PostIdentifier }
  | { readonly kind: "viewer"; readonly media: readonly Media[]; readonly position: number }
  | { readonly kind: "settings"; readonly section: SettingsSection }
  | { readonly kind: "accounts" };

export interface Artboard {
  readonly now: string;
  readonly destination: Destination;
  readonly snapshot: Snapshot;
  readonly selected?: EntryIdentifier;
  readonly expanded?: readonly EntryIdentifier[];
  readonly revealed?: readonly EntryIdentifier[];
  readonly overlay?: Overlay;
  readonly arrivals?: number;
}

export function flatImage(tone: string, width: number, height: number): string {
  return svgImage(width, height, `<rect width="${width}" height="${height}" fill="${tone}"/>`);
}

export function photoImage(tone: string, width: number, height: number): string {
  return svgImage(
    width,
    height,
    `<rect width="${width}" height="${height}" fill="${tone}"/>` +
      `<g transform="scale(${width / 320} ${height / 180})">` +
      `<circle cx="236" cy="58" r="22" fill="rgba(255,255,255,.14)"/>` +
      `<path d="M0 180 90 92l52 46 44-34 134 76z" fill="rgba(0,0,0,.28)"/>` +
      `<path d="M0 180 70 128l60 52z" fill="rgba(0,0,0,.22)"/>` +
      `</g>`,
  );
}

function textOf(entry: Entry): string {
  if (entry.kind === "post") return plainText(entry.post.text).toLowerCase();
  if (entry.kind === "notification") return plainText(entry.notification.message).toLowerCase();
  return "";
}

function matchesOf(snapshot: Snapshot, query: string): FindMatch[] {
  const needle = query.trim().toLowerCase();
  if (needle === "") return [];
  return snapshot.feed.entries.flatMap((entry) => {
    const haystack = textOf(entry);
    const ranges: FindRange[] = [];
    for (
      let at = haystack.indexOf(needle);
      at >= 0;
      at = haystack.indexOf(needle, at + needle.length)
    )
      ranges.push({ start: at, end: at + needle.length });
    return ranges.length === 0 ? [] : [{ entry: entry.identifier, ranges, quoted: [] }];
  });
}

function svgImage(width: number, height: number, body: string): string {
  const source = `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}">${body}</svg>`;
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(source)}`;
}

export interface ArtboardPreview {
  readonly transport: Transport;
  arrive(): void;
}

const nothing = async () => {};

export function createArtboardPreview(artboard: Artboard): ArtboardPreview {
  const snapshot = artboard.snapshot;
  const arrivals = artboard.arrivals ?? 0;
  const held: Snapshot =
    arrivals === 0
      ? snapshot
      : {
          ...snapshot,
          feed: { ...snapshot.feed, entries: snapshot.feed.entries.slice(arrivals) },
        };
  let publish: ((next: Snapshot) => void) | null = null;
  const transport: Transport = {
    snapshot: async () => held,
    listen: async (listener) => {
      publish = listener;
      listener(held);
      return () => {
        publish = null;
      };
    },
    signIn: nothing,
    cancelSignIn: nothing,
    retryConnection: nothing,
    loadMore: nothing,
    open: nothing,
    keep: nothing,
    act: nothing,
    browse: nothing,
    portrait: async () => null,
    find: async (query) => ({
      loaded: snapshot.feed.entries.length,
      matches: matchesOf(snapshot, query),
    }),
    people: async () => [],
    export: async () => "",
    exportThread: async () => "",
    openLink: nothing,
    image: (address) => address,
    video: (video) => video.source,
    prefetchImages: nothing,
    readArticle: () =>
      Promise.reject(new Error("An artboard preview does not read linked articles")),
    exportArticle: async () => "",
    setTheme: nothing,
    setAccent: nothing,
    setFont: nothing,
    setCodeFont: nothing,
    fonts: async () => ({
      body: { curated: [], installed: [] },
      code: { curated: [], installed: [] },
    }),
    setTextSize: nothing,
    setDisabledPlugins: nothing,
    bridgeStatus: async () => null,
    setBridgeEnabled: nothing,
    regenerateBridgeToken: nothing,
    setLayout: nothing,
    rememberPosition: nothing,
    acknowledgeRestore: nothing,
    openDigest: nothing,
    closeDigest: nothing,
    setDigestRules: nothing,
    markDigestSeen: nothing,
    setFilters: nothing,
    filterPreview: async () => ({ examined: 0, total: 0, counts: [] }),
    setWords: nothing,
    setHidden: nothing,
    setMuted: nothing,
    recordArticle: nothing,
    filterHistory: nothing,
    clearHistory: nothing,
    setHistoryPaused: nothing,
    finishOnboarding: nothing,
    setCollapsed: nothing,
    setAssistant: nothing,
    consentAssistant: nothing,
    assistantKey: async () => false,
    saveAssistantKey: nothing,
    deleteAssistantKey: nothing,
    runAssistant: nothing,
    translatePost: nothing,
    cancelAssistant: nothing,
    switchAccount: nothing,
    addAccount: nothing,
    signOutAccount: nothing,
    closeApp: nothing,
    painted: nothing,
  };
  return {
    transport,
    arrive() {
      if (arrivals > 0) publish?.(snapshot);
    },
  };
}

const framesAwaited = 240;
const framesAfterRows = 20;

function whenPossible(attempt: () => boolean): void {
  let remaining = framesAwaited;
  const again = () => {
    if (attempt() || remaining-- <= 0) return;
    requestAnimationFrame(again);
  };
  requestAnimationFrame(again);
}

function type(text: string): boolean {
  const field = document.querySelector('[role="dialog"] input');
  if (!(field instanceof HTMLInputElement)) return false;
  const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")?.set;
  setter?.call(field, text);
  field.dispatchEvent(new Event("input", { bubbles: true }));
  return true;
}

function clickWhenPossible(finder: () => HTMLElement | null): void {
  whenPossible(() => {
    const element = finder();
    if (element === null) return false;
    element.click();
    return true;
  });
}

function accountTrigger(): HTMLElement | null {
  return document.querySelector<HTMLElement>('[aria-label$=", switch account"]');
}

const sectionTitles: Readonly<Record<SettingsSection, string>> = {
  appearance: "Appearance",
  layout: "Layout",
  plugins: "Plugins",
};

function settingsSection(section: SettingsSection): HTMLElement | null {
  for (const button of document.querySelectorAll('[role="dialog"] nav button'))
    if (button instanceof HTMLElement && button.textContent.trim() === sectionTitles[section])
      return button;
  return null;
}

function openOverlay(host: ApplicationHost, overlay: Overlay): void {
  switch (overlay.kind) {
    case "palette":
      host.palette.toggle();
      return;
    case "find":
      host.find.open();
      host.find.ask(overlay.query);
      return;
    case "panel":
      host.panels.toggle(overlay.panel);
      return;
    case "composer":
      host.actions.compose(overlay.post);
      return;
    case "viewer":
      host.media.open([...overlay.media], overlay.position);
      return;
    case "settings":
      host.panels.toggle("settings");
      return;
    case "accounts":
      clickWhenPossible(accountTrigger);
  }
}

export function applyArtboard(
  host: ApplicationHost,
  artboard: Artboard,
  preview: ArtboardPreview,
): void {
  const surface = artboard.snapshot.surface;
  host.navigation.go(artboard.destination, surface);
  if (artboard.expanded) host.expanded.set(new Set(artboard.expanded));
  if (artboard.revealed) host.revealed.set(new Set(artboard.revealed));
  if (artboard.selected !== undefined) host.selection.set(artboard.selected);
  if (artboard.overlay) openOverlay(host, artboard.overlay);
  const overlay = artboard.overlay;
  if (overlay?.kind === "palette") whenPossible(() => type(overlay.query));
  if (overlay?.kind === "settings" && overlay.section !== "appearance")
    clickWhenPossible(() => settingsSection(overlay.section));
  const arrivals = artboard.arrivals ?? 0;
  if (arrivals === 0) return;
  let framesSinceRows = 0;
  whenPossible(() => {
    if (document.querySelector("[data-row]") === null) return false;
    if (framesSinceRows++ < framesAfterRows) return false;
    const firstVisible = artboard.snapshot.feed.entries[arrivals]?.identifier;
    if (firstVisible !== undefined) host.notice.report({ surface, firstVisible, isAtTop: false });
    preview.arrive();
    return true;
  });
}
