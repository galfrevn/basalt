import { Fragment, useId, useState } from "react";
import { Dialog, DialogContent } from "@/components/arc/dialog/dialog";
import { Input } from "@/components/arc/input/input";
import { Kbd } from "@/components/arc/kbd/kbd";
import type { ListedCommand } from "@/host/commands";
import { useHost, usePanel } from "@/host/context";
import { useReturnFocus } from "./focus";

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
    groups.set(command.group, [...(groups.get(command.group) ?? []), command]);
  }
  return [...groups].map(([title, grouped]) => ({ title, commands: grouped }));
}

export function ShortcutKeys({ shortcut }: { shortcut: string }) {
  return shortcut.split(" ").map((chord, position) => (
    <Fragment key={`${position}:${chord}`}>
      {position > 0 && <span className="text-xs text-muted">then</span>}
      <Kbd keys={chord} />
    </Fragment>
  ));
}

function ShortcutGroup({ title, commands }: { title: string; commands: readonly ListedCommand[] }) {
  const heading = useId();
  return (
    <section aria-labelledby={heading}>
      <h3 className="pb-space-1 font-medium text-secondary" id={heading}>
        {title}
      </h3>
      <dl>
        {commands.map((command) => (
          <div
            className="flex min-h-shortcut-row items-center justify-between gap-space-4 border-b border-border-subtle last:border-b-0"
            key={command.identifier}
          >
            <dt className="min-w-0 truncate text-base text-foreground">{command.title}</dt>
            <dd className="flex shrink-0 items-center gap-space-2 text-muted">
              {command.keys.map((key, position) => (
                <Fragment key={key}>
                  {position > 0 && <span>or</span>}
                  <ShortcutKeys shortcut={key} />
                </Fragment>
              ))}
            </dd>
          </div>
        ))}
      </dl>
    </section>
  );
}

export function Shortcuts() {
  const host = useHost();
  const focus = useReturnFocus();
  const panel = usePanel();
  const [query, setQuery] = useState("");
  return (
    <Dialog
      open={panel === "shortcuts"}
      onOpenChange={(open) => {
        if (!open && host.panels.open === "shortcuts") host.panels.toggle("shortcuts");
      }}
    >
      <DialogContent
        {...focus}
        title="Shortcuts"
        description="Move through your timeline without leaving the keyboard."
      >
        <Input
          label="Filter shortcuts"
          value={query}
          onChange={(event) => setQuery(event.target.value)}
        />
        <div className="mt-space-6 grid grid-cols-1 gap-space-6 sm:grid-cols-2">
          {shortcutGroups(host.commands.list(), query).map((group) => (
            <ShortcutGroup key={group.title} title={group.title} commands={group.commands} />
          ))}
        </div>
      </DialogContent>
    </Dialog>
  );
}
