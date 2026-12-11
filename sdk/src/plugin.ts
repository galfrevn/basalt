import type { Disposable } from "./disposable";
import type { Host } from "./host";

export interface Plugin {
  readonly identifier: string;
  readonly title: string;
  activate(host: Host): void | Disposable;
}

export function definePlugin(plugin: Plugin): Plugin {
  return plugin;
}
