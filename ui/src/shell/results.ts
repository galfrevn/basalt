import type { ApplicationHost } from "../host/host";
import { scoreMatch } from "./match";

const sun =
  "M12 16a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4";
const moon = "M12 3a6 6 0 0 0 9 9 9 9 0 1 1-9-9z";
const search = "M11 18a7 7 0 1 0 0-14 7 7 0 0 0 0 14zM20 20l-4-4";

const lightThemes = new Set(["light", "paper", "slate"]);

export interface PaletteResult {
  identifier: string;
  title: string;
  group: string;
  keys: readonly string[];
  icon?: string;
  isCurrent?: boolean;
}

export function paletteResults(
  host: ApplicationHost,
  query: string,
  recent: readonly string[],
): PaletteResult[] {
  const text = query.trim();
  const currentTheme = host.themes.current;
  interface ScoredResult extends PaletteResult {
    score: number;
    recent: number;
  }
  const commands: ScoredResult[] = host.commands
    .list()
    .filter((command) => command.identifier !== "palette.toggle")
    .map((command) => ({
      identifier: `command:${command.identifier}`,
      title: command.title,
      group: recent.includes(command.identifier) ? "Recently used" : command.group,
      keys: command.keys,
      score: scoreMatch(command.title, command.group, text),
      recent: recent.indexOf(command.identifier),
    }));
  const themes: ScoredResult[] = host.themes.list().map((theme) => ({
    identifier: `theme.apply.${theme.identifier}`,
    title: theme.title,
    group: "Theme",
    keys: [],
    icon: lightThemes.has(theme.identifier) ? sun : moon,
    isCurrent: currentTheme?.identifier === theme.identifier,
    score: scoreMatch(theme.title, "Theme", text),
    recent: -1,
  }));
  const matched: ScoredResult[] = [...commands, ...themes]
    .filter((item) => item.score > 0)
    .toSorted((first, second) => {
      if (first.recent >= 0 || second.recent >= 0)
        return (
          (first.recent < 0 ? Infinity : first.recent) -
          (second.recent < 0 ? Infinity : second.recent)
        );
      return second.score - first.score;
    });
  if (text) {
    matched.push({
      identifier: "search.query",
      title: `Search for “${text}”`,
      group: "Search",
      keys: [],
      icon: search,
      score: 1,
      recent: -1,
    });
    if (/^@[a-z0-9_]+$/i.test(text)) {
      matched.push({
        identifier: "search.profile",
        title: `Open profile @${text.replace(/^@/, "")}`,
        group: "Search",
        keys: [],
        icon: search,
        score: 1,
        recent: -1,
      });
    }
  }
  return matched;
}

export function runPaletteResult(host: ApplicationHost, identifier: string, query: string): void {
  const text = query.trim();
  if (identifier === "search.query" && text) {
    host.navigation.go("search", { kind: "search", query: text, tab: "top" });
  } else if (identifier === "search.profile") {
    host.navigation.open({ kind: "profile", handle: text.replace(/^@/, ""), tab: "posts" });
  } else if (identifier.startsWith("theme.apply.")) {
    void host.themes.apply(identifier.slice("theme.apply.".length));
  } else if (identifier.startsWith("command:") && identifier !== "command:palette.toggle") {
    void host.commands.run(identifier.slice("command:".length));
  }
}
