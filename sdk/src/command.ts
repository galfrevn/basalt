export interface Command {
  readonly identifier: string;
  readonly title: string;
  readonly group?: string;
  readonly keys?: readonly string[];
  run(): void | Promise<void>;
}
