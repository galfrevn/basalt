import type { Context, Disposable, Plugin } from "@basalt/sdk";

import type { Commands } from "./commands";
import type { ApplicationHost } from "./host";
import type { Report } from "./report";
import type { Themes } from "./themes";

export interface Services {
  readonly host: ApplicationHost;
  readonly commands: Commands;
  readonly themes: Themes;
  readonly report: Report;
  publishWords(source: string, words: readonly string[]): void;
}

export interface Scope extends Disposable {
  readonly context: Context;
}

const inactive = (): Disposable => ({ dispose: () => {} });

export function createScope(plugin: Plugin, services: Services): Scope {
  const { host, commands, themes, report, publishWords } = services;
  const registrations = new Set<Disposable>();
  const contributions = new Set<readonly string[]>();
  let isStopped = false;

  const track = (registration: Disposable): Disposable => {
    if (isStopped) {
      registration.dispose();
      return { dispose: () => {} };
    }
    const tracked = {
      dispose: () => {
        if (registrations.delete(tracked)) registration.dispose();
      },
    };
    registrations.add(tracked);
    return tracked;
  };

  const publish = () => publishWords(plugin.identifier, [...new Set([...contributions].flat())]);

  const context: Context = {
    get snapshot() {
      return host.snapshot;
    },
    subscribe: (listener) =>
      isStopped
        ? inactive()
        : track(
            host.subscribe((snapshot) => {
              try {
                listener(snapshot);
              } catch (cause) {
                report(`A snapshot listener of the plugin "${plugin.identifier}" failed.`, cause);
              }
            }),
          ),
    commands: {
      register: (command) =>
        isStopped ? inactive() : track(commands.register(command, plugin.title)),
    },
    find: {
      open: () => {
        if (!isStopped) host.find.open();
      },
    },
    palette: {
      close: () => {
        if (!isStopped) host.palette.close();
      },
      toggle: () => {
        if (!isStopped) host.palette.toggle();
      },
    },
    themes: {
      get current() {
        return host.themes.current;
      },
      register: (theme) => (isStopped ? inactive() : track(themes.register(theme))),
      apply: async (identifier) => {
        if (!isStopped) await host.themes.apply(identifier);
      },
    },
    filter: {
      setHidden: async (post, isHidden) => {
        if (!isStopped) await host.filter.setHidden(post, isHidden);
      },
      setMuted: async (handle, isMuted) => {
        if (!isStopped) await host.filter.setMuted(handle, isMuted);
      },
      contribute(words) {
        if (isStopped) return inactive();
        const contribution = [...words];
        contributions.add(contribution);
        publish();
        return track({
          dispose: () => {
            contributions.delete(contribution);
            publish();
          },
        });
      },
    },
    actions: {
      like: async (post) => {
        if (!isStopped) await host.actions.like(post);
      },
      repost: async (post) => {
        if (!isStopped) await host.actions.repost(post);
      },
      bookmark: async (post) => {
        if (!isStopped) await host.actions.bookmark(post);
      },
      reply: async (post, text) => {
        if (!isStopped) await host.actions.reply(post, text);
      },
      compose: (post) => {
        if (!isStopped) host.actions.compose(post);
      },
    },
    feed: {
      loadMore: async () => {
        if (!isStopped) await host.feed.loadMore();
      },
      browse: async (post) => {
        if (!isStopped) await host.feed.browse(post);
      },
      toTop: () => {
        if (!isStopped) host.feed.toTop();
      },
      page: (direction) => {
        if (!isStopped) host.feed.page(direction);
      },
      toBottom: () => {
        if (!isStopped) host.feed.toBottom();
      },
    },
    media: {
      open: (...request) => {
        if (!isStopped) host.media.open(...request);
      },
    },
    share: {
      export: (identifiers, format) =>
        isStopped ? Promise.resolve("") : host.share.export(identifiers, format),
      copy: async (text) => {
        if (!isStopped) await host.share.copy(text);
      },
    },
    reader: {
      copy: async () => {
        if (!isStopped && !host.snapshot.preferences.disabledPlugins.includes("reader"))
          await host.reader.copy();
      },
      toggle: () => {
        if (!isStopped && !host.snapshot.preferences.disabledPlugins.includes("reader"))
          host.reader.toggle();
      },
    },
    conversation: {
      setCollapsed: async (post, isCollapsed) => {
        if (!isStopped) await host.conversation.setCollapsed(post, isCollapsed);
      },
    },
    inspector: {
      toggle: () => {
        if (!isStopped && !host.snapshot.preferences.disabledPlugins.includes("inspector"))
          host.inspector.toggle();
      },
    },
    history: {
      get isPaused() {
        return host.history.isPaused;
      },
      setPaused: async (isPaused) => {
        if (!isStopped && !host.snapshot.preferences.disabledPlugins.includes("history"))
          await host.history.setPaused(isPaused);
      },
      clear: async () => {
        if (!isStopped && !host.snapshot.preferences.disabledPlugins.includes("history"))
          await host.history.clear();
      },
    },
    links: {
      toggle: () => {
        if (!isStopped && !host.snapshot.preferences.disabledPlugins.includes("links"))
          host.links.toggle();
      },
      copy: async () => {
        if (!isStopped && !host.snapshot.preferences.disabledPlugins.includes("links"))
          await host.links.copy();
      },
    },
    assistant: {
      run: (task) => {
        if (!isStopped && !host.snapshot.preferences.disabledPlugins.includes("assistant"))
          void host.assistant.run(task);
      },
      write: async (task, signal) => {
        if (isStopped || host.snapshot.preferences.disabledPlugins.includes("assistant"))
          throw new Error("The assistant is not running.");
        return host.assistant.write(task, signal);
      },
      translate: async (post) => {
        if (!isStopped && !host.snapshot.preferences.disabledPlugins.includes("assistant"))
          await host.assistant.translate(post);
      },
    },
    hints: {
      toggle: () => {
        if (!isStopped) host.hints.toggle();
      },
    },
    hover: {
      start: () => (isStopped ? inactive() : track(host.hover.start())),
    },
    ...(plugin.identifier === "bridge"
      ? { bridge: { start: () => (isStopped ? inactive() : track(host.bridge.start())) } }
      : {}),
    selection: {
      get current() {
        return host.selection.current;
      },
      move: (offset) => {
        if (!isStopped) host.selection.move(offset);
      },
      set: (entry) => {
        if (!isStopped) host.selection.set(entry);
      },
      isExpanded: (entry) => host.selection.isExpanded(entry),
      toggleExpanded: (entry) => {
        if (!isStopped) host.selection.toggleExpanded(entry);
      },
    },
    panels: {
      toggle: (panel) => {
        if (!isStopped) host.panels.toggle(panel);
      },
    },
    navigation: {
      get current() {
        return host.navigation.current;
      },
      go: (destination, surface) => {
        if (!isStopped) host.navigation.go(destination, surface);
      },
      open: (surface) => {
        if (!isStopped) host.navigation.open(surface);
      },
      select: (surface) => {
        if (!isStopped) host.navigation.select(surface);
      },
      back: () => {
        if (!isStopped) host.navigation.back();
      },
    },
    layout: {
      update: async (change) => {
        if (!isStopped) await host.layout.update(change);
      },
    },
    app: {
      close: async () => {
        if (!isStopped) await host.app.close();
      },
    },
    accounts: {
      switchTo: async (identifier) => {
        if (!isStopped) await host.accounts.switchTo(identifier);
      },
      add: async () => {
        if (!isStopped) await host.accounts.add();
      },
      signOut: async (identifier) => {
        if (!isStopped) await host.accounts.signOut(identifier);
      },
    },
    digest: {
      markSeen: async () => {
        if (!isStopped && !host.snapshot.preferences.disabledPlugins.includes("digest"))
          await host.digest.markSeen();
      },
      summarize: (summarizer) =>
        isStopped ? inactive() : track(host.digest.summarize(summarizer)),
    },
  };

  return {
    context,
    dispose: () => {
      isStopped = true;
      for (const registration of registrations) registration.dispose();
    },
  };
}
