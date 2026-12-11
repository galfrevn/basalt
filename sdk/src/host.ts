import type { Command } from "./command";
import type { Disposable } from "./disposable";
import type { EntryIdentifier, PostIdentifier, Snapshot } from "./model";
import type { Panel } from "./panel";
import type { Theme } from "./theme";

export type Listener<Value> = (value: Value) => void;

export interface Host {
  readonly snapshot: Snapshot;
  subscribe(listener: Listener<Snapshot>): Disposable;
  readonly commands: {
    register(command: Command): Disposable;
    run(identifier: string): Promise<void>;
    list(): readonly Command[];
  };
  readonly themes: {
    register(theme: Theme): Disposable;
    apply(identifier: string): Promise<void>;
    list(): readonly Theme[];
  };
  readonly filter: {
    contribute(source: string, words: readonly string[]): Disposable;
  };
  readonly feed: {
    loadMore(): Promise<void>;
    open(post: PostIdentifier): Promise<void>;
  };
  readonly selection: {
    readonly current: EntryIdentifier | null;
    move(offset: number): void;
    set(entry: EntryIdentifier | null): void;
    subscribe(listener: Listener<EntryIdentifier | null>): Disposable;
  };
  readonly panels: {
    readonly open: Panel | null;
    toggle(panel: Panel): void;
    subscribe(listener: Listener<Panel | null>): Disposable;
  };
}
