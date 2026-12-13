import * as DialogPrimitive from "@radix-ui/react-dialog";
import { Fragment, useId, useRef, useState } from "react";
import { Kbd } from "@/components/arc/kbd/kbd";
import type { ListedCommand } from "@/host/commands";
import { useHost, usePanel } from "@/host/context";
import { iconSize, stroke } from "@/styles/icons";
import { useReturnFocus } from "./focus";

const groupRename: Record<string, string> = {
  Navigation: "Navigation",
  Tabs: "Navigation",
  Actions: "Actions",
  Media: "Actions",
  Assistant: "Actions",
  "Go to": "Go to",
  History: "Go to",
  "What I missed": "Go to",
  View: "View",
  Commands: "View",
  Columns: "View",
  Conversation: "Conversation",
  Reader: "Conversation",
  Links: "Conversation",
  Filter: "Filter and share",
  Share: "Filter and share",
};

const groupOrder = ["Navigation", "Actions", "Go to", "View", "Conversation", "Filter and share"];

function designGroup(command: ListedCommand): string {
  return groupRename[command.group] ?? command.group;
}

export function shortcutGroups(commands: readonly ListedCommand[], query: string) {
  const groups = new Map<string, ListedCommand[]>();
  const search = query.trim().toLowerCase();
  for (const command of commands) {
    if (!command.keys.length) continue;
    if (
      ![command.title, command.group, ...command.keys].some((value) =>
        value.toLowerCase().includes(search),
      )
    )
      continue;
    const group = designGroup(command);
    groups.set(group, [...(groups.get(group) ?? []), command]);
  }
  const named = groupOrder.filter((name) => groups.has(name));
  const rest = [...groups.keys()].filter((name) => !named.includes(name));
  return [...named, ...rest].map((name) => ({ title: name, commands: groups.get(name)! }));
}

export function ShortcutKeys({ shortcut }: { shortcut: string }) {
  return shortcut.split(" ").map((chord, position) => (
    <Fragment key={`${position}:${chord}`}>
      {position > 0 && <span className="text-chip text-muted">then</span>}
      <Kbd keys={chord} size="sm" />
    </Fragment>
  ));
}

function ShortcutGroup({ title, commands }: { title: string; commands: readonly ListedCommand[] }) {
  const heading = useId();
  return (
    <section aria-labelledby={heading} className="flex flex-col">
      <h3 className="mb-space-1 text-key leading-metric font-semibold text-muted" id={heading}>
        {title}
      </h3>
      {commands.map((command) => (
        <div
          className="box-content flex h-shortcut-row items-center gap-space-2 border-b border-border-subtle"
          key={command.identifier}
        >
          <span className="min-w-0 flex-1 truncate text-sm text-item">{command.title}</span>
          <span className="flex shrink-0 items-center gap-space-2 whitespace-nowrap">
            {command.keys.map((key, position) => (
              <Fragment key={key}>
                {position > 0 && <span className="text-chip text-muted">or</span>}
                <ShortcutKeys shortcut={key} />
              </Fragment>
            ))}
          </span>
        </div>
      ))}
    </section>
  );
}

export function Shortcuts() {
  const host = useHost();
  const focus = useReturnFocus();
  const filter = useRef<HTMLInputElement>(null);
  const panel = usePanel();
  const isOpen = panel === "shortcuts";
  const [query, setQuery] = useState("");
  return (
    <DialogPrimitive.Root
      open={isOpen}
      onOpenChange={(open) => {
        if (!open && host.panels.open === "shortcuts") host.panels.toggle("shortcuts");
      }}
    >
      <DialogPrimitive.Portal>
        <DialogPrimitive.Overlay className="fixed inset-0 z-50 bg-scrim data-[state=closed]:animate-fade-out data-[state=open]:animate-fade-in" />
        <DialogPrimitive.Content
          aria-describedby={undefined}
          className="fixed top-shortcuts-top right-space-8 bottom-space-8 left-space-8 z-50 overflow-hidden rounded-dialog bg-surface-raised shadow-ring shadow-floating outline-none data-[state=closed]:animate-fade-out"
          onOpenAutoFocus={(event) => {
            focus.onOpenAutoFocus();
            event.preventDefault();
            filter.current?.focus();
          }}
          onEscapeKeyDown={(event) => {
            event.preventDefault();
            host.panels.toggle("shortcuts");
          }}
          onCloseAutoFocus={focus.onCloseAutoFocus}
        >
          <DialogPrimitive.Title className="sr-only">Shortcuts</DialogPrimitive.Title>
          {isOpen && (
            <div className="flex h-full flex-col">
              <div className="flex items-center gap-space-3 border-b border-border pt-space-4 pr-space-4 pb-context pl-space-6">
                <div className="flex flex-1 flex-col gap-0.5">
                  <h2 className="text-heading leading-metric font-semibold">Shortcuts</h2>
                  <span className="text-xs leading-metric text-secondary">
                    Move through your timeline without leaving the keyboard.
                  </span>
                </div>
                <label className="box-content flex h-field-compact w-title-field items-center gap-space-2 rounded-control bg-surface shadow-ring px-cozy">
                  <svg
                    width={iconSize.action}
                    height={iconSize.action}
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth={stroke.regular}
                    strokeLinecap="round"
                    aria-hidden="true"
                    className="shrink-0 text-secondary"
                  >
                    <path d="M11 18a7 7 0 1 0 0-14 7 7 0 0 0 0 14zM20 20l-4-4" />
                  </svg>
                  <input
                    ref={filter}
                    aria-label="Filter shortcuts"
                    placeholder="Filter shortcuts"
                    value={query}
                    onChange={(event) => setQuery(event.target.value)}
                    className="min-w-0 flex-1 border-0 bg-transparent text-xs text-foreground outline-none placeholder:text-muted"
                  />
                </label>
              </div>
              <div className="grid min-h-0 flex-1 content-start gap-x-7 gap-y-space-5 overflow-auto px-space-6 py-space-4 sm:grid-cols-2">
                {shortcutGroups(host.commands.list(), query).map((group) => (
                  <ShortcutGroup key={group.title} title={group.title} commands={group.commands} />
                ))}
              </div>
            </div>
          )}
        </DialogPrimitive.Content>
      </DialogPrimitive.Portal>
    </DialogPrimitive.Root>
  );
}
