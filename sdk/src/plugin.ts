import type { Context } from "./context";

export interface Plugin {
  readonly identifier: string;
  readonly title: string;
  setup(context: Context): void | Promise<void>;
}

export function definePlugin(plugin: Plugin): Plugin {
  return plugin;
}
