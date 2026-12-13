import * as DialogPrimitive from "@radix-ui/react-dialog";
import { Fragment, useId, useRef, useState } from "react";
import { Kbd } from "@/components/arc/kbd/kbd";
import type { ListedCommand } from "@/host/commands";
import { useHost, usePanel } from "@/host/context";
import { useReturnFocus } from "./focus";

const groupRename: Record<string, string> = {
  Navigation: "Navigation",
  Actions: "Actions",
  "Go to": "Go to",
  View: "View",
  Conversation: "Conversation",
  Filter: "Filter and share",
  Share: "Filter and share",
  Media: "Actions",
  Reader: "Conversation",
  Commands: "View",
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
  return groupOrder
    .filter((name) => groups.has(name))
    .map((name) => ({ title: name, commands: groups.get(name)! }));
}

export function ShortcutKeys({ shortcut }: { shortcut: string }) {
  return shortcut.split(" ").map((chord, position) => (
    <Fragment key={`${position}:${chord}`}>
      {position > 0 && <span className="text-2xs text-muted">then</span>}
      <Kbd keys={chord} />
    </Fragment>
  ));
}

function ShortcutGroup({ title, commands }: { title: string; commands: readonly ListedCommand[] }) {
  const heading = useId();
  return (
    <section aria-labelledby={heading} className="flex flex-col">
      <h3 className="mb-space-1 text-2xs font-semibold text-muted" id={heading}>
        {title}
      </h3>
      {commands.map((command) => (
        <div
          className="flex h-shortcut-row items-center gap-space-2 border-b border-border-subtle last:border-b-0"
          key={command.identifier}
        >
          <span className="min-w-0 flex-1 truncate text-label text-foreground/80">
            {command.title}
          </span>
          <span className="flex shrink-0 items-center gap-space-2 whitespace-nowrap text-muted">
            {command.keys.map((key, position) => (
              <Fragment key={key}>
                {position > 0 && <span className="text-2xs text-muted">or</span>}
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
        <DialogPrimitive.Overlay className="fixed inset-0 z-50 bg-scrim backdrop-blur-scrim data-[state=closed]:animate-fade-out data-[state=open]:animate-fade-in" />
        <DialogPrimitive.Content
          aria-describedby={undefined}
          className="fixed inset-space-6 z-50 overflow-hidden rounded-surface bg-surface-raised shadow-ring shadow-floating outline-none data-[state=closed]:animate-fade-out"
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
              <div className="flex items-center gap-space-3 border-b border-border px-space-5 py-space-4">
                <div className="flex flex-1 flex-col gap-space-1">
                  <h2 className="text-lg font-semibold">Shortcuts</h2>
                  <span className="text-sm text-muted">
                    Move through your timeline without leaving the keyboard.
                  </span>
                </div>
                <label className="flex h-7 w-50 items-center gap-space-2 rounded-control bg-surface shadow-ring px-space-3">
                  <svg
                    width="14"
                    height="14"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="#8B9096"
                    strokeWidth="1.75"
                    strokeLinecap="round"
                    aria-hidden="true"
                  >
                    <path d="M11 18a7 7 0 1 0 0-14 7 7 0 0 0 0 14zM20 20l-4-4" />
                  </svg>
                  <input
                    ref={filter}
                    aria-label="Filter shortcuts"
                    placeholder="Filter shortcuts"
                    value={query}
                    onChange={(event) => setQuery(event.target.value)}
                    className="min-w-0 flex-1 border-0 bg-transparent text-sm text-foreground outline-none placeholder:text-muted"
                  />
                </label>
              </div>
              <div className="flex-1 overflow-auto px-space-5 py-space-4">
                <div className="grid grid-cols-1 gap-x-7 gap-y-space-5 sm:grid-cols-2">
                  {shortcutGroups(host.commands.list(), query).map((group) => (
                    <ShortcutGroup
                      key={group.title}
                      title={group.title}
                      commands={group.commands}
                    />
                  ))}
                </div>
              </div>
            </div>
          )}
        </DialogPrimitive.Content>
      </DialogPrimitive.Portal>
    </DialogPrimitive.Root>
  );
}
