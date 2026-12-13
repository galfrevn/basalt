import * as DialogPrimitive from "@radix-ui/react-dialog";
import { useRef, useState, type SVGProps } from "react";
import { CommandPalette, type CommandItem } from "@/components/arc/palette/palette";
import { useHost, useIsPaletteOpen } from "@/host/context";
import { useReturnFocus } from "./focus";
import { paletteResults, runPaletteResult } from "./results";

function Icon({ path, ...props }: SVGProps<SVGSVGElement> & { path: string }) {
  return (
    <svg
      width="15"
      height="15"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.75"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      {...props}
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
  const currentQuery = useRef("");
  const results = paletteResults(host, query, host.commands.recent);
  const text = query.trim();
  const totalCommands = host.commands.list().length - 1;
  const items: CommandItem[] = results.map((result) => ({
    id: result.identifier,
    label: text || result.title,
    ...(text ? { description: result.title } : {}),
    group: result.group,
    ...(result.icon ? { icon: <Icon path={result.icon} /> } : {}),
    ...(result.isCurrent ? { trailing: "check" as const } : {}),
    ...(result.keys[0] ? { shortcut: result.keys[0] } : {}),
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
        footer={
          <>
            <span>↑↓ to move</span>
            <span>↵ to run</span>
            <span style={{ flex: 1 }} />
            <span>{totalCommands} commands</span>
          </>
        }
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
        <DialogPrimitive.Overlay className="fixed inset-0 z-50 bg-[rgba(0,0,0,.55)] backdrop-blur-scrim data-[state=closed]:animate-fade-out data-[state=open]:animate-fade-in" />
        <DialogPrimitive.Content
          aria-describedby={undefined}
          className="fixed inset-x-0 top-palette-top z-50 mx-auto w-palette max-w-[calc(100vw-var(--space-16))] outline-none data-[state=closed]:animate-fade-out"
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
