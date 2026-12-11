import { Fragment, useId } from "react";
import { Dialog, DialogContent } from "@/components/arc/dialog/dialog";
import { Kbd } from "@/components/arc/kbd/kbd";
import type { ListedCommand } from "@/host/commands";
import { useHost, usePanel } from "@/host/context";
import { useReturnFocus } from "./focus";

function groupCommands(commands: readonly ListedCommand[]) {
  const groups = new Map<string, ListedCommand[]>();
  for (const command of commands) {
    if (!command.keys.length) continue;
    groups.set(command.group, [...(groups.get(command.group) ?? []), command]);
  }
  return [...groups].map(([title, grouped]) => ({ title, commands: grouped }));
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
                  <Kbd keys={key} />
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
        <div className="flex flex-col gap-space-6">
          {groupCommands(host.commands.list()).map((group) => (
            <ShortcutGroup key={group.title} title={group.title} commands={group.commands} />
          ))}
        </div>
      </DialogContent>
    </Dialog>
  );
}
