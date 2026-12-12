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
      track(
        host.subscribe((snapshot) => {
          try {
            listener(snapshot);
          } catch (cause) {
            report(`A snapshot listener of the plugin "${plugin.identifier}" failed.`, cause);
          }
        }),
      ),
    commands: {
      register: (command) => track(commands.register(command, plugin.title)),
    },
    palette: host.palette,
    themes: {
      get current() {
        return host.themes.current;
      },
      register: (theme) => track(themes.register(theme)),
      apply: host.themes.apply,
    },
    filter: {
      contribute(words) {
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
      like: host.actions.like,
      repost: host.actions.repost,
      bookmark: host.actions.bookmark,
      reply: host.actions.reply,
      compose: host.actions.compose,
    },
    feed: host.feed,
    media: { open: host.media.open },
    selection: {
      get current() {
        return host.selection.current;
      },
      move: host.selection.move,
      set: host.selection.set,
    },
    panels: { toggle: host.panels.toggle },
    navigation: {
      get current() {
        return host.navigation.current;
      },
      go: host.navigation.go,
      open: host.navigation.open,
      select: host.navigation.select,
      back: host.navigation.back,
    },
    layout: host.layout,
  };

  return {
    context,
    dispose: () => {
      isStopped = true;
      for (const registration of registrations) registration.dispose();
    },
  };
}
