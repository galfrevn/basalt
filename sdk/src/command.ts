import type { Host } from "./host";

export interface Command {
  readonly identifier: string;
  readonly title: string;
  readonly keys?: readonly string[];
  run(host: Host): void | Promise<void>;
}
