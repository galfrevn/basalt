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
        title="Keyboard shortcuts"
        description="Move through your timeline without leaving the keyboard."
      >
        <ul className="shortcuts">
          {host.commands.list().map((command) => (
            <li key={command.identifier}>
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
