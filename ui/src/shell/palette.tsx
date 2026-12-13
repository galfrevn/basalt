import * as DialogPrimitive from "@radix-ui/react-dialog";
import { useRef, useState } from "react";
import { CommandPalette, type CommandItem } from "@/components/arc/palette/palette";
import { useHost, useIsPaletteOpen } from "@/host/context";
import { iconSize, stroke } from "@/styles/icons";
import { useReturnFocus } from "./focus";
import { paletteCommandCount, paletteResults, runPaletteResult } from "./results";

function Glyph({ path }: { path: string }) {
  return (
    <svg
      width={iconSize.item}
      height={iconSize.item}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={stroke.regular}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d={path} />
    </svg>
  );
}

function PaletteContent({
  close,
  select,
}: {
  close(): void;
  select(identifier: string, query: string): void;
}) {
  const host = useHost();
  const [query, setQuery] = useState("");
  const items: CommandItem[] = paletteResults(host, query, host.commands.recent).map((result) => ({
    id: result.identifier,
    label: result.title,
    group: result.group,
    icon: <Glyph path={result.icon} />,
    ...(result.isCurrent ? { trailing: "check" as const } : {}),
    ...(result.keys[0] ? { shortcut: result.keys[0] } : {}),
  }));

  return (
    <CommandPalette
      autoFocus
      items={items}
      footer={
        <>
          <span>↑↓ to move</span>
          <span>↵ to run</span>
          <span>{paletteCommandCount(host)} commands</span>
        </>
      }
      onClose={close}
      onQueryChange={setQuery}
      onSelect={(item) => select(item.id, query)}
      query={query}
    />
  );
}

export function Palette() {
  const host = useHost();
  const isOpen = useIsPaletteOpen();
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
        <DialogPrimitive.Overlay className="fixed inset-0 z-50 bg-scrim data-[state=closed]:animate-fade-out data-[state=open]:animate-fade-in" />
        <DialogPrimitive.Content
          aria-describedby={undefined}
          className="fixed inset-x-0 top-palette-top z-50 mx-auto w-palette max-w-[calc(100vw-var(--space-24))] outline-none data-[state=closed]:animate-fade-out"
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
