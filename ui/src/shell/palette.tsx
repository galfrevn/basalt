import { useState, useSyncExternalStore } from "react";
import { Dialog, DialogContent } from "@/components/arc/dialog/dialog";
import { Kbd } from "@/components/arc/kbd/kbd";
import { CommandPalette, type CommandItem } from "@/components/arc/palette/palette";
import { useHost } from "@/host/context";
import { useReturnFocus } from "./focus";
import { paletteResults, runPaletteResult } from "./results";

function PaletteContent({ close }: { close(): void }) {
  const host = useHost();
  const [query, setQuery] = useState("");
  const results = paletteResults(host, query, host.commands.recent);
  const keywords = query.trim().split(/\s+/).filter(Boolean);
  const items: CommandItem[] = results.map((result) => ({
    id: result.identifier,
    label: result.title,
    group: result.group,
    keywords,
    ...(result.keys[0]
      ? { shortcut: result.keys[0], icon: <Kbd keys={result.keys[0]} size="sm" /> }
      : {}),
  }));

  return (
    <div
      className="palette-shortcuts"
      onInputCapture={(event) => {
        if (event.target instanceof HTMLInputElement) setQuery(event.target.value);
      }}
      onClickCapture={(event) => {
        if (event.target instanceof Element && event.target.closest('[aria-label="Clear search"]'))
          setQuery("");
      }}
      onKeyDownCapture={(event) => {
        if (event.key === "Escape") {
          event.preventDefault();
          event.stopPropagation();
          close();
        }
      }}
    >
      <CommandPalette
        autoFocus
        items={items}
        onClose={close}
        onSelect={(item) => {
          close();
          runPaletteResult(host, item.id, query);
        }}
      />
    </div>
  );
}

export function Palette() {
  const host = useHost();
  const isOpen = useSyncExternalStore(
    (notify) => {
      const subscription = host.palette.subscribe(notify);
      return () => subscription.dispose();
    },
    () => host.palette.isOpen,
    () => false,
  );
  const focus = useReturnFocus();
  const close = host.palette.close;
  return (
    <Dialog
      open={isOpen}
      onOpenChange={(open) => {
        if (!open) close();
      }}
    >
      <DialogContent
        {...focus}
        title="Command palette"
        description="Find a command, search, or open a profile."
        onEscapeKeyDown={(event) => {
          event.preventDefault();
          close();
        }}
      >
        {isOpen && <PaletteContent close={close} />}
      </DialogContent>
    </Dialog>
  );
}
