import type { Command } from "./command";
import type { Summarizer } from "./digest";
import type { Disposable } from "./disposable";
import type {
  AssistantTask,
  EntryIdentifier,
  Layout,
  Media,
  PostIdentifier,
  Snapshot,
  Surface,
} from "./model";
import type { Panel } from "./panel";
import type { Destination, Route } from "./route";
import type { Theme } from "./theme";

export type Listener<Value> = (value: Value) => void;
export type ExportFormat = "markdown" | "json";

export interface Context {
  readonly snapshot: Snapshot;
  subscribe(listener: Listener<Snapshot>): Disposable;
  readonly commands: {
    register(command: Command): Disposable;
  };
  readonly palette: {
    close(): void;
    toggle(): void;
  };
  readonly themes: {
    readonly current: Theme | undefined;
    register(theme: Theme): Disposable;
    apply(identifier: string): Promise<void>;
  };
  readonly filter: {
    contribute(words: readonly string[]): Disposable;
    setHidden(post: PostIdentifier, isHidden: boolean): Promise<void>;
    setMuted(handle: string, isMuted: boolean): Promise<void>;
  };
  readonly actions: {
    like(post: PostIdentifier): Promise<void>;
    repost(post: PostIdentifier): Promise<void>;
    bookmark(post: PostIdentifier): Promise<void>;
    reply(post: PostIdentifier, text: string): Promise<void>;
    compose(post: PostIdentifier): void;
  };
  readonly feed: {
    loadMore(): Promise<void>;
    browse(post: PostIdentifier): Promise<void>;
    toTop(): void;
    page(direction: "up" | "down"): void;
    toBottom(): void;
  };
  readonly share: {
    export(identifiers: readonly PostIdentifier[], format: ExportFormat): Promise<string>;
    copy(text: string | Promise<string>): Promise<void>;
  };
  readonly reader: {
    toggle(): void;
    copy(): Promise<void>;
  };
  readonly conversation: {
    setCollapsed(post: PostIdentifier, isCollapsed: boolean): Promise<void>;
  };
  readonly inspector: {
    toggle(): void;
  };
  readonly find: {
    open(): void;
  };
  readonly history: {
    readonly isPaused: boolean;
    setPaused(isPaused: boolean): Promise<void>;
    clear(): Promise<void>;
  };
  readonly links: {
    toggle(): void;
    copy(): Promise<void>;
  };
  readonly assistant: {
    run(task: AssistantTask): void;
    write(task: AssistantTask, signal: AbortSignal): Promise<string>;
    translate(post: PostIdentifier): Promise<void>;
  };
  readonly hints: {
    toggle(): void;
  };
  readonly bridge?: {
    start(): Disposable;
  };
  readonly hover: {
    start(): Disposable;
  };
  readonly selection: {
    readonly current: EntryIdentifier | null;
    move(offset: number): void;
    set(entry: EntryIdentifier | null): void;
    isExpanded(entry: EntryIdentifier): boolean;
    toggleExpanded(entry: EntryIdentifier): void;
  };
  readonly media: {
    open(items: Media[], position: number): void;
  };
  readonly panels: {
    toggle(panel: Panel): void;
  };
  readonly navigation: {
    readonly current: Route;
    go(destination: Destination, surface?: Surface): void;
    open(surface: Surface): void;
    select(surface: Surface): void;
    back(): void;
  };
  readonly layout: {
    update(change: Partial<Layout>): Promise<void>;
  };
  readonly app: {
    close(): Promise<void>;
  };
  readonly accounts: {
    switchTo(identifier: string): Promise<void>;
    add(): Promise<void>;
    signOut(identifier: string): Promise<void>;
  };
  readonly digest: {
    markSeen(): Promise<void>;
    summarize(summarizer: Summarizer): Disposable;
  };
}
