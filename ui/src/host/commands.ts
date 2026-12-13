import type { Command, Disposable } from "@basalt/sdk";

import { parseKeys } from "./keys";
import type { Report } from "./report";

export interface ListedCommand extends Command {
  readonly group: string;
  readonly keys: readonly string[];
}

export interface Commands {
  register(command: Command, group: string): Disposable;
  find(identifier: string): ListedCommand | undefined;
  bound(chord: string): ListedCommand | undefined;
  hasPrefix(prefix: string): boolean;
  list(): readonly ListedCommand[];
}

function problem(cause: unknown): string {
  return cause instanceof Error ? cause.message : String(cause);
}

export function createCommands(report: Report): Commands {
  const commands = new Map<string, ListedCommand>();
  const bindings = new Map<string, string>();

  const bind = (command: Command): Map<string, string> => {
    const accepted = new Map<string, string>();
    for (const key of command.keys ?? []) {
      const ignore = (reason: string) =>
        report(`The key "${key}" of the command "${command.identifier}" was ignored: ${reason}.`);
      let chord: string;
      try {
        chord = parseKeys(key);
      } catch (cause) {
        ignore(problem(cause));
        continue;
      }
      const conflict = (existing: string) =>
        existing === chord || existing.startsWith(`${chord} `) || chord.startsWith(`${existing} `);
      const holder = [...accepted.keys()].some(conflict)
        ? command.identifier
        : [...bindings].find(([existing]) => conflict(existing))?.[1];
      if (holder === undefined) accepted.set(chord, key);
      else ignore(`it already runs "${holder}"`);
    }
    return accepted;
  };

  return {
    register(command, group) {
      if (commands.has(command.identifier)) {
        report(
          `The command "${command.identifier}" was ignored: that identifier is already taken.`,
        );
        return { dispose: () => {} };
      }
      const accepted = bind(command);
      const isAvailable = command.isAvailable?.bind(command);
      const listed: ListedCommand = {
        identifier: command.identifier,
        title: command.title,
        group: command.group ?? group,
        keys: [...accepted.values()],
        ...(isAvailable ? { isAvailable } : {}),
        run: () => command.run(),
      };
      commands.set(listed.identifier, listed);
      for (const chord of accepted.keys()) bindings.set(chord, listed.identifier);
      return {
        dispose: () => {
          if (commands.get(listed.identifier) !== listed) return;
          commands.delete(listed.identifier);
          for (const chord of accepted.keys()) bindings.delete(chord);
        },
      };
    },
    find: (identifier) => commands.get(identifier),
    bound: (chord) => {
      const identifier = bindings.get(chord);
      return identifier === undefined ? undefined : commands.get(identifier);
    },
    hasPrefix: (prefix) => [...bindings.keys()].some((binding) => binding.startsWith(`${prefix} `)),
    list: () => [...commands.values()].filter((command) => command.isAvailable?.() ?? true),
  };
}
