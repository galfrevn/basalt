import type { Person } from "@basalt/sdk";
import type { ApplicationHost } from "../host/host";
import { scoreMatch } from "./match";

const glyph = {
  sun: "M12 16a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4",
  moon: "M12 3a6 6 0 0 0 9 9 9 9 0 1 1-9-9z",
  search: "M11 18a7 7 0 1 0 0-14 7 7 0 0 0 0 14zM20 20l-4-4",
  book: "M2 4h6a4 4 0 0 1 4 4v13a3 3 0 0 0-3-3H2zM22 4h-6a4 4 0 0 0-4 4v13a3 3 0 0 1 3-3h7z",
  down: "M12 5v14M19 12l-7 7-7-7",
  up: "M12 19V5M5 12l7-7 7 7",
  forward: "M5 12h14M12 5l7 7-7 7",
  backward: "M15 18l-6-6 6-6",
  heart:
    "M20.8 5.6a5.5 5.5 0 0 0-7.8 0L12 6.6l-1-1a5.5 5.5 0 0 0-7.8 7.8l8.8 8.8 8.8-8.8a5.5 5.5 0 0 0 0-7.8z",
  reply: "M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z",
  repost: "M17 2l4 4-4 4M3 11V9a4 4 0 0 1 4-4h14M7 22l-4-4 4-4M21 13v2a4 4 0 0 1-4 4H3",
  bookmark: "M19 21l-7-5-7 5V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2z",
  image: "M3 5h18v14H3zM8 11a2 2 0 1 0 0-4 2 2 0 0 0 0 4zM21 15l-5-5L5 21",
  eye: "M2 12s4-7 10-7 10 7 10 7-4 7-10 7-10-7-10-7zM12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6z",
  hidden:
    "M3 3l18 18M10.6 10.6a3 3 0 0 0 4.2 4.2M9.4 5.2A10 10 0 0 1 12 5c6 0 10 7 10 7a18 18 0 0 1-2.6 3.4M6.6 6.6A18 18 0 0 0 2 12s4 7 10 7c1 0 1.9-.2 2.8-.5",
  funnel: "M3 5h18l-7 8v6l-4 2v-8z",
  link: "M10 13a5 5 0 0 0 7 0l3-3a5 5 0 0 0-7-7l-1 1M14 11a5 5 0 0 0-7 0l-3 3a5 5 0 0 0 7 7l1-1",
  command: "M18 3a3 3 0 0 0-3 3v12a3 3 0 1 0 3-3H6a3 3 0 1 0 3 3V6a3 3 0 1 0-3 3h12a3 3 0 0 0 0-6z",
  bell: "M18 8a6 6 0 0 0-12 0c0 7-3 9-3 9h18s-3-2-3-9zM10.3 21a2 2 0 0 0 3.4 0",
  sliders: "M4 21v-7M4 10V3M12 21v-9M12 8V3M20 21v-5M20 12V3M1 14h6M9 8h6M17 16h6",
  panel: "M3 3h18v18H3zM9 3v18",
  clock: "M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM12 7v5l3 2",
  spark:
    "M12 3l1.8 4.9L19 9.7l-5.2 1.8L12 16l-1.8-4.5L5 9.7l5.2-1.8zM19 15l.9 2.3 2.1.7-2.1.7L19 21l-.9-2.3-2.1-.7 2.1-.7z",
  mute: "M11 5L6 9H2v6h4l5 4zM22 9l-6 6M16 9l6 6",
  outward: "M15 3h6v6M10 14L21 3M21 14v5a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h5",
  target: "M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM12 3v3M12 18v3M3 12h3M18 12h3",
  person: "M20 21a8 8 0 1 0-16 0M12 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8z",
  house: "M3 10l9-7 9 7v10a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z",
  list: "M8 6h13M8 12h13M8 18h13M3 6h.01M3 12h.01M3 18h.01",
  code: "M16 18l6-6-6-6M8 6l-6 6 6 6",
} as const;

const commandGlyphs: Readonly<Record<string, string>> = {
  "selection.next": glyph.down,
  "selection.previous": glyph.up,
  "post.open": glyph.forward,
  "post.browse": glyph.outward,
  "post.like": glyph.heart,
  "post.reply": glyph.reply,
  "post.repost": glyph.repost,
  "post.bookmark": glyph.bookmark,
  "feed.pageDown": glyph.down,
  "feed.pageUp": glyph.up,
  "feed.toBottom": glyph.down,
  "feed.toTop": glyph.up,
  "feed.newest": glyph.up,
  "theme.toggle": glyph.moon,
  "focus.toggle": glyph.target,
  "inspector.toggle": glyph.code,
  "layout.sidebar": glyph.panel,
  "layout.context": glyph.panel,
  "panel.settings": glyph.sliders,
  "panel.filtered": glyph.funnel,
  "panel.shortcuts": glyph.command,
  "quiet.hide": glyph.hidden,
  "quiet.mute": glyph.mute,
  "search.focus": glyph.search,
  "go.home": glyph.house,
  "go.search": glyph.search,
  "go.notifications": glyph.bell,
  "go.bookmarks": glyph.bookmark,
  "go.lists": glyph.list,
  "go.profile": glyph.person,
  "go.history": glyph.clock,
  "go.back": glyph.backward,
  "go.dismiss": glyph.backward,
  "digest.open": glyph.bell,
  "digest.seen": glyph.eye,
};

const groupGlyphs: Readonly<Record<string, string>> = {
  Navigation: glyph.down,
  Actions: glyph.heart,
  "Go to": glyph.forward,
  View: glyph.eye,
  Conversation: glyph.reply,
  Reader: glyph.book,
  Links: glyph.book,
  Media: glyph.image,
  Filter: glyph.funnel,
  Share: glyph.link,
  Columns: glyph.panel,
  Tabs: glyph.panel,
  Assistant: glyph.spark,
  History: glyph.clock,
  "What I missed": glyph.bell,
  Search: glyph.search,
};

function commandGlyph(identifier: string, group: string): string {
  return commandGlyphs[identifier] ?? groupGlyphs[group] ?? glyph.command;
}

const lightThemes = new Set(["light", "paper", "slate"]);
const paletteCommand = "palette.toggle";

export type PaletteMode = "all" | "people" | "commands" | "posts";

export const paletteModes: readonly { readonly prefix: string; readonly title: string }[] = [
  { prefix: "@", title: "people" },
  { prefix: ">", title: "commands" },
  { prefix: "/", title: "posts" },
];

const modeTitles: Readonly<Record<string, PaletteMode>> = {
  "@": "people",
  ">": "commands",
  "/": "posts",
};

export function paletteMode(query: string): PaletteMode {
  return modeTitles[query.slice(0, 1)] ?? "all";
}

export function paletteTerm(query: string): string {
  return (paletteMode(query) === "all" ? query : query.slice(1)).trim();
}

export interface PaletteResult {
  identifier: string;
  title: string;
  group: string;
  keys: readonly string[];
  icon: string;
  isCurrent?: boolean;
  person?: Person;
  isAction?: boolean;
}

function isHandle(text: string): boolean {
  return /^[a-z0-9_]+$/i.test(text);
}

function personResults(people: readonly Person[], chosen: string, term: string): PaletteResult[] {
  const results: PaletteResult[] = people.map((person) => ({
    identifier: `person:${person.handle}`,
    title: person.name,
    group: "People",
    keys: [],
    icon: glyph.person,
    person,
  }));
  const handle = people.some((person) => person.handle === chosen)
    ? chosen
    : (people[0]?.handle ?? "");
  if (handle === "") {
    if (term === "") return results;
    const unseen: PaletteResult[] = [
      {
        identifier: "search.people",
        title: `Search people for “${term}”`,
        group: "Actions",
        keys: [],
        icon: glyph.search,
        isAction: true,
      },
    ];
    if (isHandle(term))
      unseen.unshift({
        identifier: "search.profile",
        title: `Open profile @${term}`,
        group: "Actions",
        keys: [],
        icon: glyph.person,
        isAction: true,
      });
    return [...results, ...unseen];
  }
  return [
    ...results,
    {
      identifier: `person.posts:${handle}`,
      title: `Search posts from @${handle}`,
      group: "Actions",
      keys: [],
      icon: glyph.search,
      isAction: true,
    },
    {
      identifier: `person.mentions:${handle}`,
      title: `Notifications that mention @${handle}`,
      group: "Actions",
      keys: [],
      icon: glyph.bell,
      isAction: true,
    },
  ];
}

export function paletteCommandCount(host: ApplicationHost): number {
  return host.commands.list().filter((command) => command.identifier !== paletteCommand).length;
}

export function paletteResults(
  host: ApplicationHost,
  query: string,
  recent: readonly string[],
  people: readonly Person[] = [],
  chosen = "",
): PaletteResult[] {
  const mode = paletteMode(query);
  const text = paletteTerm(query);
  if (mode === "people") return personResults(people, chosen, text);
  const currentTheme = host.themes.current;
  interface ScoredResult extends PaletteResult {
    score: number;
    recent: number;
  }
  const commands: ScoredResult[] = host.commands
    .list()
    .filter((command) => command.identifier !== paletteCommand)
    .map((command) => ({
      identifier: `command:${command.identifier}`,
      title: command.title,
      group: recent.includes(command.identifier) ? "Recently used" : command.group,
      keys: command.keys,
      icon: commandGlyph(command.identifier, command.group),
      score: scoreMatch(command.title, command.group, text),
      recent: recent.indexOf(command.identifier),
    }));
  const themes: ScoredResult[] = host.themes.list().map((theme) => ({
    identifier: `theme.apply.${theme.identifier}`,
    title: theme.title,
    group: "Theme",
    keys: [],
    icon: lightThemes.has(theme.identifier) ? glyph.sun : glyph.moon,
    isCurrent: currentTheme?.identifier === theme.identifier,
    score: scoreMatch(theme.title, "Theme", text),
    recent: -1,
  }));
  const matched: ScoredResult[] = [...commands, ...(mode === "commands" ? [] : themes)]
    .filter((item) => item.score > 0)
    .toSorted((first, second) => {
      if (first.recent >= 0 || second.recent >= 0)
        return (
          (first.recent < 0 ? Infinity : first.recent) -
          (second.recent < 0 ? Infinity : second.recent)
        );
      return second.score - first.score;
    });
  if (mode === "commands") return matched;
  if (text) {
    matched.push({
      identifier: "search.query",
      title: `Search for “${text}”`,
      group: "Search",
      keys: [],
      icon: glyph.search,
      score: 1,
      recent: -1,
    });
    if (text.startsWith("@") && isHandle(text.slice(1))) {
      matched.push({
        identifier: "search.profile",
        title: `Open profile @${text.replace(/^@/, "")}`,
        group: "Search",
        keys: [],
        icon: glyph.person,
        score: 1,
        recent: -1,
      });
    }
  }
  return matched;
}

export type PaletteChoice =
  | { kind: "result"; identifier: string; query: string }
  | { kind: "browser"; address: string };

export function paletteChoice(
  identifier: string,
  query: string,
  hasModifier: boolean,
  people: readonly Person[],
): PaletteChoice {
  const chosen = people.find((person) => identifier === `person:${person.handle}`);
  return hasModifier && chosen
    ? { kind: "browser", address: chosen.permalink }
    : { kind: "result", identifier, query };
}

export function runPaletteResult(host: ApplicationHost, identifier: string, query: string): void {
  const text = paletteTerm(query);
  if (identifier.startsWith("person:")) {
    host.navigation.open({
      kind: "profile",
      handle: identifier.slice("person:".length),
      tab: "posts",
    });
  } else if (identifier.startsWith("person.posts:")) {
    const handle = identifier.slice("person.posts:".length);
    host.navigation.go("search", { kind: "search", query: `from:${handle}`, tab: "latest" });
  } else if (identifier.startsWith("person.mentions:")) {
    const handle = identifier.slice("person.mentions:".length);
    host.navigation.go("notifications", {
      kind: "notifications",
      tab: "mentions",
      mentions: { kind: "author", handle },
    });
  } else if (identifier === "search.people" && text) {
    host.navigation.go("search", { kind: "search", query: text, tab: "people" });
  } else if (identifier === "search.query" && text) {
    host.navigation.go("search", { kind: "search", query: text, tab: "top" });
  } else if (identifier === "search.profile") {
    host.navigation.open({ kind: "profile", handle: text.replace(/^@/, ""), tab: "posts" });
  } else if (identifier.startsWith("theme.apply.")) {
    void host.themes.apply(identifier.slice("theme.apply.".length));
  } else if (identifier.startsWith("command:") && identifier !== "command:palette.toggle") {
    void host.commands.run(identifier.slice("command:".length));
  }
}
