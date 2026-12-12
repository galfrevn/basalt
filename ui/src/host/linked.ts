import type { Article, Post } from "@basalt/sdk";

import { createStore, type Store } from "./store";
import type { Transport } from "./transport";

export type LinkedArticle =
  | { readonly status: "loading"; readonly address: string }
  | { readonly status: "ready"; readonly address: string; readonly article: Article }
  | { readonly status: "failed"; readonly address: string; readonly reason: string };

export interface Linked {
  readonly current: Store<LinkedArticle | null>;
  read(address: string): Promise<void>;
  close(): void;
}

const unexplained = "The page could not be read here.";
const webAddress = /^https?:\/\//i;

export function readableLink(post: Post): string | null {
  if (post.preview !== null) return post.preview.target;
  for (const fragment of post.text)
    if (fragment.kind === "link" && webAddress.test(fragment.target)) return fragment.target;
  return null;
}

export function createLinked(transport: Transport): Linked {
  const current = createStore<LinkedArticle | null>(null);
  let request = 0;
  return {
    current,
    async read(address) {
      const shown = current.value;
      if (shown?.address === address && shown.status !== "failed") return;
      const own = ++request;
      current.set({ status: "loading", address });
      try {
        const article = await transport.readArticle(address);
        if (own === request) current.set({ status: "ready", address, article });
      } catch (cause) {
        if (own === request)
          current.set({
            status: "failed",
            address,
            reason: typeof cause === "string" && cause ? cause : unexplained,
          });
      }
    },
    close() {
      request += 1;
      if (current.value !== null) current.set(null);
    },
  };
}
