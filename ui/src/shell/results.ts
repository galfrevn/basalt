import type { ApplicationHost } from "../host/host";
import { scoreMatch } from "./match";

export interface PaletteResult {
  identifier: string;
  title: string;
  group: string;
  keys: readonly string[];
}

export function paletteResults(
  host: ApplicationHost,
  query: string,
  recent: readonly string[],
): PaletteResult[] {
  const text = query.trim();
  const commands = host.commands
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
  const themes = host.themes.list().map((theme) => ({
    identifier: `theme.apply.${theme.identifier}`,
    title: theme.title,
    group: "Theme",
    keys: [],
    score: scoreMatch(theme.title, "Theme", text),
    recent: -1,
  }));
  const matched = [...commands, ...themes]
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
      score: 1,
      recent: -1,
    });
    if (/^@[a-z0-9_]+$/i.test(text)) {
      matched.push({
        identifier: "search.profile",
        title: `Open profile @${text.replace(/^@/, "")}`,
        group: "Search",
        keys: [],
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
