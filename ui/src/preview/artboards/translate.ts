import type { Entry, Translation } from "@basalt/sdk";

import { photoImage, type Artboard } from "../artboard";
import { author, baitEntries, entry, post, snapshot, tally, words } from "./base";

const now = "2026-12-12T18:30:00Z";
const viewerLanguage = "English";

const theo = author("theo", "Theo Marsh", "theomarsh");
const haruto = author("haruto", "Haruto Mori", "harutomori");
const lucia = author("lucia", "Lucía Prado", "luciaprado");
const anais = author("anais", "Anaïs Fontaine", "anaisf");
const lena = author("lena", "Lena Ortiz", "lenaortiz");
const sam = author("sam", "Sam Okafor", "samokafor");

const translation =
  "Shipped a tiny map app that works fully offline. Tiles live on disk, search runs locally, and the battery barely notices.";

const entries: readonly Entry[] = [
  {
    kind: "post",
    ...entry(
      post(
        "trail",
        theo,
        "2026-12-12T18:26:00Z",
        [
          words(
            "Rain all week, so I finally printed the trail map and pinned it above the desk. Next stop is the north ridge.",
          ),
        ],
        tally(12, 31, 402, 9100),
      ),
    ),
  },
  {
    kind: "post",
    ...entry(
      post(
        "mapapp",
        haruto,
        "2026-12-12T17:30:00Z",
        [
          words(
            "オフラインで完全に動く小さな地図アプリを作りました。タイルはディスクに、検索はローカルで動きます。",
          ),
        ],
        tally(9, 44, 611, 18000),
      ),
    ),
  },
  {
    kind: "post",
    ...entry(
      post(
        "rendimiento",
        lucia,
        "2026-12-12T16:30:00Z",
        [
          words(
            "Hoy aprendí que la mitad de los bugs de rendimiento son trabajo que nadie pidió. La otra mitad también.",
          ),
        ],
        tally(31, 120, 2200, 44000),
      ),
    ),
  },
  {
    kind: "post",
    ...entry(
      post(
        "anonyme",
        anais,
        "2026-12-12T15:30:00Z",
        [words("Un petit rappel que le silence est aussi une fonctionnalité.")],
        tally(4, 12, 208, 6000),
      ),
    ),
  },
  {
    kind: "post",
    ...entry({
      ...post(
        "ridge",
        lena,
        "2026-12-12T14:30:00Z",
        [words("First light on the north ridge. Worth the 4 AM alarm.")],
        tally(18, 64, 1100, 30000),
      ),
      media: [
        {
          kind: "photo",
          source: photoImage("#1C2B38", 1600, 900),
          original: photoImage("#1C2B38", 1600, 900),
          width: 1600,
          height: 900,
          description: null,
        },
      ],
    }),
  },
  {
    kind: "post",
    ...entry(
      post(
        "feature",
        sam,
        "2026-12-12T13:30:00Z",
        [
          words(
            "Every feature request is a request to make the product slightly worse for everyone else.",
          ),
        ],
        tally(21, 96, 1400, 52000),
      ),
    ),
  },
];

const languages: Readonly<Record<string, string>> = {
  mapapp: "Japanese",
  rendimiento: "Spanish",
  anonyme: "French",
};

const translated: readonly Translation[] = [
  { post: "mapapp", source: "Japanese", text: translation, phase: "shown" },
  { post: "anonyme", source: null, text: "", phase: "translating" },
];

const withLanguage = entries.map((item) =>
  item.kind === "post"
    ? { ...item, post: { ...item.post, language: languages[item.post.identifier] ?? null } }
    : item,
);

const disabledPlugins = snapshot.preferences.disabledPlugins.filter(
  (plugin) => plugin !== "assistant",
);

export const translate: Artboard = {
  now,
  destination: "home",
  snapshot: {
    ...snapshot,
    feed: { status: "ready", entries: withLanguage, filtered: baitEntries() },
    unreadNotifications: 3,
    translations: [...translated],
    preferences: {
      ...snapshot.preferences,
      disabledPlugins,
      assistant: { ...snapshot.preferences.assistant, language: viewerLanguage },
    },
  },
};
