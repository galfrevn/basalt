import type { Disposable } from "./disposable";
import type { Host } from "./host";

export type Activation = void | Disposable | readonly Disposable[];

export interface Plugin {
  readonly identifier: string;
  readonly title: string;
  activate(host: Host): Activation;
}

export function definePlugin(plugin: Plugin): Plugin {
  return plugin;
}
