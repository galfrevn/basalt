import type { Article, Inline } from "@basalt/sdk";

import type { Artboard } from "../artboard";
import { snapshot } from "./base";

function text(value: string): Inline {
  return { kind: "text", text: value };
}

const article: Article = {
  address: "https://mara.dev/notes/cold-start",
  title: "Cold start in 380 milliseconds",
  byline: "Mara Ellison",
  published: "2026-12-12",
  site: "mara.dev",
  image: null,
  minutes: 9,
  blocks: [
    {
      kind: "paragraph",
      inlines: [
        text(
          "Our desktop app took 2.4 seconds to show anything. Users did not complain about it, which is the worst kind of slow: the kind people have learned to live with.",
        ),
      ],
    },
    { kind: "heading", level: 2, inlines: [text("Open from the last snapshot")] },
    {
      kind: "paragraph",
      inlines: [
        text(
          "The first change was to stop waiting for the network before painting. We keep the last screen the user saw and show it at once.",
        ),
      ],
    },
    {
      kind: "quote",
      paragraphs: [[text("The fastest work is the work you do not have to do yet.")]],
    },
    {
      kind: "code",
      text: 'const snapshot = await cache.read("home");\nrender(snapshot ?? placeholder);\nrefresh("home").then(reconcile);',
    },
  ],
};

export const linked: Artboard = {
  now: "2026-12-12T18:30:00Z",
  destination: "home",
  article,
  snapshot: {
    ...snapshot,
    surface: { kind: "home", tab: "forYou" },
    feed: { status: "ready", entries: [], filtered: [] },
  },
};
