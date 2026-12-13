import type { Person } from "@basalt/sdk";
import type { ApplicationHost } from "../host/host";
import { glyph, type Glyph } from "@/styles/glyphs";
import { scoreMatch } from "./match";

const commandGlyphs: Readonly<Record<string, Glyph>> = {
  "selection.next": glyph.arrowDown,
  "selection.previous": glyph.arrowUp,
  "post.open": glyph.arrowRight,
  "post.browse": glyph.outward,
  "post.like": glyph.like,
  "post.reply": glyph.reply,
  "post.repost": glyph.repost,
  "post.bookmark": glyph.bookmark,
  "feed.pageDown": glyph.arrowDown,
  "feed.pageUp": glyph.arrowUp,
  "feed.toBottom": glyph.arrowDown,
  "feed.toTop": glyph.arrowUp,
  "feed.newest": glyph.arrowUp,
  "theme.toggle": glyph.moon,
  "focus.toggle": glyph.target,
  "inspector.toggle": glyph.code,
  "layout.sidebar": glyph.panelLeft,
  "layout.context": glyph.panelRight,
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
  "go.back": glyph.chevronLeft,
  "go.dismiss": glyph.chevronLeft,
  "digest.open": glyph.bell,
  "digest.seen": glyph.eye,
};

const groupGlyphs: Readonly<Record<string, Glyph>> = {
  Navigation: glyph.arrowDown,
  Actions: glyph.like,
  "Go to": glyph.arrowRight,
  View: glyph.eye,
  Conversation: glyph.reply,
  Reader: glyph.book,
  Links: glyph.book,
  Media: glyph.picture,
  Filter: glyph.funnel,
  Share: glyph.link,
  Columns: glyph.panelLeft,
  Tabs: glyph.panelLeft,
  Assistant: glyph.sparkle,
  History: glyph.clock,
  "What I missed": glyph.bell,
  Search: glyph.search,
};

function commandGlyph(identifier: string, group: string): Glyph {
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
  icon: Glyph;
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
