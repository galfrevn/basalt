import { Dialog, DialogContent } from "@/components/arc/dialog/dialog";
import { Kbd } from "@/components/arc/kbd/kbd";
import { useHost, usePanel } from "@/host/context";
import { useReturnFocus } from "./focus";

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
        <ul>
          {host.commands.list().map((command) => (
            <li
              className="flex items-center justify-between gap-space-4 border-b border-border-subtle py-space-3 last:border-b-0"
              key={command.identifier}
            >
              <span>{command.title}</span>
              <span>
                {command.keys?.map((key) => (
                  <Kbd key={key}>{key}</Kbd>
                ))}
              </span>
            </li>
          ))}
        </ul>
      </DialogContent>
    </Dialog>
  );
}
