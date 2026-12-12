import type { ExportFormat, Layout, PostIdentifier, Snapshot, Surface } from "@basalt/sdk";

export interface Transport {
  snapshot(): Promise<Snapshot>;
  listen(listener: (snapshot: Snapshot) => void): Promise<() => void>;
  signIn(): Promise<void>;
  cancelSignIn(): Promise<void>;
  loadMore(): Promise<void>;
  open(surface: Surface): Promise<void>;
  browse(post: PostIdentifier): Promise<void>;
  export(identifiers: readonly PostIdentifier[], format: ExportFormat): Promise<string>;
  openLink(address: string): Promise<void>;
  setTheme(theme: string): Promise<void>;
  setLayout(layout: Layout): Promise<void>;
  setWords(source: string, words: readonly string[]): Promise<void>;
}
