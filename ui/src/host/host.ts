import type {
  Activation,
  Command,
  Disposable,
  EntryIdentifier,
  Host,
  Panel,
  Plugin,
  Snapshot,
  Theme,
} from "@basalt/sdk";

import { applyTheme, revealEntry } from "./document";
import { createRegistry } from "./registry";
import { createStore, type Store } from "./store";
import type { Transport } from "./transport";

export interface ApplicationHost extends Host {
  readonly links: { open(address: string): Promise<void> };
  readonly transport: Transport;
  readonly failure: Store<string | null>;
  start(): Promise<void>;
  activate(plugins: readonly Plugin[]): Disposable;
}

const initial: Snapshot = {
  session: "starting",
  feed: { status: "loading", entries: [], filtered: [] },
  preferences: { theme: "dark" },
};

function registrations(activation: Activation): readonly Disposable[] {
  if (!activation) return [];
  return "dispose" in activation ? [activation] : activation;
}

function clamp(position: number, length: number): number {
  return Math.max(0, Math.min(length - 1, position));
}

export function createHost(transport: Transport): ApplicationHost {
  const snapshot = createStore<Snapshot>(initial);
  const selection = createStore<EntryIdentifier | null>(null);
  const panel = createStore<Panel | null>(null);
  const failure = createStore<string | null>(null);
  const commands = createRegistry<Command>();
  const themes = createRegistry<Theme>();

  const attempt = async (action: () => Promise<void>, message: string) => {
    try {
      await action();
    } catch {
      failure.set(message);
    }
  };

  const host: ApplicationHost = {
    transport,
    failure,
    get snapshot() {
      return snapshot.value;
    },
    subscribe: snapshot.subscribe,
    commands: {
      register: commands.register,
      list: commands.list,
      async run(identifier) {
        const command = commands.find(identifier);
        if (command) await attempt(async () => command.run(host), "That command did not finish.");
      },
    },
    themes: {
      register: themes.register,
      list: themes.list,
      async apply(identifier) {
        const theme = themes.find(identifier);
        if (!theme) return;
        applyTheme(theme);
        await attempt(() => transport.setTheme(identifier), "The theme could not be saved.");
      },
    },
    filter: {
      contribute(source, words) {
        void attempt(() => transport.setWords(source, words), "The filter could not be updated.");
        return {
          dispose: () =>
            void attempt(() => transport.setWords(source, []), "The filter could not be updated."),
        };
      },
    },
    feed: {
      loadMore: () => attempt(() => transport.loadMore(), "More posts could not be loaded."),
      open: (post) => attempt(() => transport.open(post), "The post could not be opened."),
    },
    links: {
      open: (address) =>
        attempt(() => transport.openLink(address), "The link could not be opened."),
    },
    selection: {
      get current() {
        return selection.value;
      },
      set: selection.set,
      subscribe: selection.subscribe,
      move(offset) {
        const entries = snapshot.value.feed.entries;
        if (entries.length === 0) return;
        const current = entries.findIndex((entry) => entry.identifier === selection.value);
        const start = offset < 0 ? entries.length : -1;
        const target = entries[clamp((current < 0 ? start : current) + offset, entries.length)];
        if (!target) return;
        selection.set(target.identifier);
        revealEntry(target.identifier);
      },
    },
    panels: {
      get open() {
        return panel.value;
      },
      toggle: (next) => panel.set(panel.value === next ? null : next),
      subscribe: panel.subscribe,
    },
    activate(plugins) {
      const active = plugins.flatMap((plugin) => registrations(plugin.activate(host)));
      return { dispose: () => active.forEach((registration) => registration.dispose()) };
    },
    async start() {
      let received = false;
      await attempt(async () => {
        await transport.listen((next) => {
          received = true;
          snapshot.set(next);
        });
        const first = await transport.snapshot();
        if (!received) snapshot.set(first);
      }, "Basalt could not reach its core. Restart the app.");
    },
  };
  return host;
}
