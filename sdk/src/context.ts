import type { Command } from "./command";
import type { Disposable } from "./disposable";
import type { EntryIdentifier, PostIdentifier, Snapshot } from "./model";
import type { Panel } from "./panel";
import type { Theme } from "./theme";

export type Listener<Value> = (value: Value) => void;

export interface Context {
  readonly snapshot: Snapshot;
  subscribe(listener: Listener<Snapshot>): Disposable;
  readonly commands: {
    register(command: Command): Disposable;
  };
  readonly themes: {
    readonly current: Theme | undefined;
    register(theme: Theme): Disposable;
    apply(identifier: string): Promise<void>;
  };
  readonly filter: {
    contribute(words: readonly string[]): Disposable;
  };
  readonly feed: {
    loadMore(): Promise<void>;
    open(post: PostIdentifier): Promise<void>;
  };
  readonly selection: {
    readonly current: EntryIdentifier | null;
    move(offset: number): void;
    set(entry: EntryIdentifier | null): void;
  };
  readonly panels: {
    toggle(panel: Panel): void;
  };
}
