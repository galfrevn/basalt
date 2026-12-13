import type { Artboard } from "../artboard";
import { home } from "./home";

const explanation =
  "“Cold start” is the time an app needs to show something useful after it is launched from " +
  "scratch, with nothing in memory.\n\n" +
  "Mara says most of the gain came from not doing work early: the app now paints the last " +
  "screen it saved and loads the rest afterwards";

const disabledPlugins = home.snapshot.preferences.disabledPlugins.filter(
  (plugin) => plugin !== "assistant",
);

const entries = home.snapshot.feed.entries.map((entry) =>
  entry.kind === "post" ? { ...entry, post: { ...entry.post, language: "English" } } : entry,
);

export const assistant: Artboard = {
  ...home,
  overlay: { kind: "assistant", task: { kind: "explain", post: "coldstart" }, text: explanation },
  snapshot: {
    ...home.snapshot,
    feed: { ...home.snapshot.feed, entries },
    preferences: {
      ...home.snapshot.preferences,
      disabledPlugins,
      assistant: { ...home.snapshot.preferences.assistant, localModel: "llama3.2" },
    },
  },
};
