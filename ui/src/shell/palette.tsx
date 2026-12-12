import * as DialogPrimitive from "@radix-ui/react-dialog";
import { useRef, useState, useSyncExternalStore } from "react";
import { Kbd } from "@/components/arc/kbd/kbd";
import { CommandPalette, type CommandItem } from "@/components/arc/palette/palette";
import { useHost } from "@/host/context";
import { useReturnFocus } from "./focus";
import { paletteResults, runPaletteResult } from "./results";

function PaletteContent({
  close,
  select,
}: {
  close(): void;
  select(identifier: string, query: string): void;
}) {
  const host = useHost();
  const [query, setQuery] = useState("");
  const currentQuery = useRef("");
  const results = paletteResults(host, query, host.commands.recent);
  const text = query.trim();
  const items: CommandItem[] = results.map((result) => ({
    id: result.identifier,
    label: text || result.title,
    ...(text ? { description: result.title } : {}),
    group: "Results",
    ...(result.keys[0]
      ? { shortcut: result.keys[0], icon: <Kbd keys={result.keys[0]} size="sm" /> }
      : {}),
  }));

  return (
    <div
      className="palette-shortcuts"
      data-query={text ? "true" : undefined}
      onInputCapture={(event) => {
        if (event.target instanceof HTMLInputElement) {
          const value = event.target.value;
          currentQuery.current = value;
          setTimeout(() => setQuery(value), 0);
        }
      }}
      onClickCapture={(event) => {
        if (
          event.target instanceof Element &&
          event.target.closest('[aria-label="Clear search"]')
        ) {
          currentQuery.current = "";
          setQuery("");
        }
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
          select(item.id, currentQuery.current);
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
  const pending = useRef<{ identifier: string; query: string } | null>(null);
  const close = host.palette.close;
  return (
    <DialogPrimitive.Root
      open={isOpen}
      onOpenChange={(open) => {
        if (!open) close();
      }}
    >
      <DialogPrimitive.Portal>
        <DialogPrimitive.Overlay className="fixed inset-0 z-50 bg-scrim backdrop-blur-scrim data-[state=closed]:animate-fade-out data-[state=open]:animate-fade-in" />
        <DialogPrimitive.Content
          aria-describedby={undefined}
          className="fixed inset-x-0 top-palette-offset z-50 mx-auto w-palette max-w-[calc(100vw-var(--space-8))] outline-none data-[state=closed]:animate-fade-out"
          onOpenAutoFocus={focus.onOpenAutoFocus}
          onCloseAutoFocus={(event) => {
            const result = pending.current;
            pending.current = null;
            focus.onCloseAutoFocus(event);
            if (!result) return;
            event.preventDefault();
            queueMicrotask(() => runPaletteResult(host, result.identifier, result.query));
          }}
          onEscapeKeyDown={(event) => {
            event.preventDefault();
            close();
          }}
        >
          <DialogPrimitive.Title className="sr-only">Command palette</DialogPrimitive.Title>
          {isOpen && (
            <PaletteContent
              close={close}
              select={(identifier, query) => {
                if (identifier.startsWith("command:share.")) {
                  runPaletteResult(host, identifier, query);
                } else {
                  pending.current = { identifier, query };
                }
                close();
              }}
            />
          )}
        </DialogPrimitive.Content>
      </DialogPrimitive.Portal>
    </DialogPrimitive.Root>
  );
}
