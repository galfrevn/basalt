import type { Disposable, Theme } from "@basalt/sdk";

import type { Report } from "./report";

export interface Themes {
  register(theme: Theme): Disposable;
  find(identifier: string): Theme | undefined;
  list(): readonly Theme[];
}

export function createThemes(report: Report): Themes {
  const themes = new Map<string, Theme>();
  return {
    register(theme) {
      if (themes.has(theme.identifier)) {
        report(`The theme "${theme.identifier}" was ignored: that identifier is already taken.`);
        return { dispose: () => {} };
      }
      themes.set(theme.identifier, theme);
      return {
        dispose: () => {
          if (themes.get(theme.identifier) === theme) themes.delete(theme.identifier);
        },
      };
    },
    find: (identifier) => themes.get(identifier),
    list: () => [...themes.values()],
  };
}
