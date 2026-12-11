import type { Session, Snapshot } from "@basalt/sdk";
import { sampleSnapshot } from "../preview/snapshot";
import type { Transport } from "./transport";

export function createPreview(session: Session = "signedIn"): Transport {
  let current = { ...sampleSnapshot(), session };
  const listeners = new Set<(snapshot: Snapshot) => void>();
  let page = 0;
  const update = (next: Snapshot) => {
    current = next;
    listeners.forEach((listener) => listener(current));
  };
  return {
    snapshot: async () => current,
    listen: async (listener) => {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
    signIn: async () => update({ ...current, session: "signingIn" }),
    cancelSignIn: async () => update({ ...current, session: "signedOut" }),
    loadMore: async () => {
      if (current.feed.status !== "ready") return;
      update({ ...current, feed: { ...current.feed, status: "loadingMore" } });
      await new Promise<void>((resolve) => setTimeout(resolve, 600));
      page += 1;
      const more = current.feed.entries
        .slice(0, 4)
        .map((item) => ({ ...item, identifier: `${item.identifier}-${page}` }));
      update({
        ...current,
        feed: { ...current.feed, status: "ready", entries: [...current.feed.entries, ...more] },
      });
    },
    open: async (post) => {
      const entry = current.feed.entries.find((item) => item.post.identifier === post);
      if (entry && typeof window !== "undefined")
        window.open(entry.post.permalink, "_blank", "noopener,noreferrer");
    },
    openLink: async (address) => {
      window.open(address, "_blank", "noopener,noreferrer");
    },
    setTheme: async (theme) => update({ ...current, preferences: { theme } }),
    setWords: async () => {},
  };
}
