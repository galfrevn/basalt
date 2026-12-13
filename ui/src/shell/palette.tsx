import * as DialogPrimitive from "@radix-ui/react-dialog";
import { FocusScope } from "@radix-ui/react-focus-scope";
import { hideOthers } from "@radix-ui/utils/aria-hidden";
import type { Person } from "@basalt/sdk";
import { type RefObject, useEffect, useRef, useState } from "react";
import { Avatar } from "@/components/arc/avatar/avatar";
import { Kbd } from "@/components/arc/kbd/kbd";
import { Icon } from "@/components/icon";
import { CommandPalette, type CommandItem } from "@/components/arc/palette/palette";
import { useHost, useIsPaletteOpen } from "@/host/context";
import { avatarSize } from "@/styles/images";
import { glyph } from "@/styles/glyphs";
import { iconSize, stroke } from "@/styles/icons";
import { useReturnFocus } from "./focus";
import {
  paletteChoice,
  type PaletteChoice,
  paletteCommandCount,
  type PaletteMode,
  paletteMode,
  paletteModes,
  paletteResults,
  paletteTerm,
  runPaletteResult,
} from "./results";

const peopleWanted = 3;
const warmFrames = 2;

const leaveFocusToTheDialog = (event: Event) => event.preventDefault();

function RestOfTheAppHidden({ dialog }: { dialog: RefObject<HTMLDivElement | null> }) {
  useEffect(() => {
    const opened = dialog.current;
    if (!opened) return;
    return hideOthers(new Set([opened]), opened.ownerDocument.body);
  }, [dialog]);
  return null;
}

function ModeChip({ mode }: { mode: PaletteMode }) {
  return (
    <span className="flex h-status shrink-0 items-center rounded-pill bg-accent-subtle px-space-2 text-key font-semibold text-accent">
      {mode.slice(0, 1).toUpperCase() + mode.slice(1)}
    </span>
  );
}

function Legend() {
  return (
    <>
      {paletteModes.map((mode) => (
        <span key={mode.prefix}>
          <Kbd size="sm">{mode.prefix}</Kbd> {mode.title}
        </span>
      ))}
      <span>
        <Kbd keys="enter" size="sm" /> open · <Kbd joined keys="mod+enter" size="sm" /> in browser
      </span>
    </>
  );
}

function usePeople(query: string): readonly Person[] {
  const host = useHost();
  const [found, setFound] = useState<{ term: string; people: readonly Person[] }>({
    term: "",
    people: [],
  });
  const term = paletteMode(query) === "people" ? paletteTerm(query) : null;
  useEffect(() => {
    if (term === null) return;
    let isWanted = true;
    void host.transport
      .people(term, peopleWanted)
      .then((people) => {
        if (isWanted) setFound({ term, people });
      })
      .catch(() => {});
    return () => {
      isWanted = false;
    };
  }, [host, term]);
  return term !== null && found.term === term ? found.people : [];
}

function PaletteContent({ close, select }: { close(): void; select(choice: PaletteChoice): void }) {
  const host = useHost();
  const [query, setQuery] = useState("");
  const [chosen, setChosen] = useState("");
  const people = usePeople(query);
  const mode = paletteMode(query);
  const items: CommandItem[] = paletteResults(
    host,
    query,
    host.commands.recent,
    people,
    chosen,
  ).map((result) => ({
    id: result.identifier,
    label: result.title,
    group: result.group,
    icon: result.person ? (
      <Avatar
        className="size-avatar-person! border-0! bg-placeholder! text-2xs! text-secondary!"
        name={result.person.name}
        {...(result.person.avatar
          ? { src: host.transport.image(result.person.avatar, avatarSize.person) }
          : {})}
      />
    ) : (
      <Icon
        glyph={result.icon}
        size={iconSize.item}
        strokeWidth={stroke.regular}
        aria-hidden="true"
      />
    ),
    ...(result.person ? { sublabel: `@${result.person.handle}`, height: "person" as const } : {}),
    ...(result.person?.followsReader ? { badge: "Follows you" } : {}),
    ...(result.person?.followsReader !== true && result.person?.isFollowed
      ? { badge: "You follow" }
      : {}),
    ...(result.isAction ? { height: "compact" as const } : {}),
    ...(result.person?.handle === chosen ? { shortcut: "enter" } : {}),
    ...(result.isCurrent
      ? {
          trailing: (
            <Icon
              glyph={glyph.check}
              size={iconSize.action}
              strokeWidth={stroke.notice}
              role="img"
              aria-label="Current"
            />
          ),
        }
      : {}),
    ...(result.keys[0] ? { shortcut: result.keys[0] } : {}),
  }));

  return (
    <CommandPalette
      items={items}
      emptyIcon={<Icon glyph={glyph.search} size={iconSize.regular} aria-hidden="true" />}
      fieldIcon={
        <Icon
          glyph={mode === "people" ? glyph.person : glyph.search}
          size={iconSize.small}
          strokeWidth={stroke.regular}
          aria-hidden="true"
        />
      }
      {...(mode === "all" ? {} : { field: <ModeChip mode={mode} /> })}
      footer={
        mode === "all" ? (
          <>
            <span>↑↓ to move</span>
            <span>↵ to run</span>
            <span>{paletteCommandCount(host)} commands</span>
          </>
        ) : (
          <Legend />
        )
      }
      onActiveChange={(item) => {
        if (item?.id.startsWith("person:")) setChosen(item.id.slice("person:".length));
      }}
      onClose={close}
      onQueryChange={setQuery}
      onSelect={(item, hasModifier) => select(paletteChoice(item.id, query, hasModifier, people))}
      query={query}
    />
  );
}

function useWarmOnce(isCold: boolean): boolean {
  const [framesLeft, setFramesLeft] = useState(isCold ? warmFrames : 0);
  useEffect(() => {
    if (framesLeft === 0) return;
    const handle = requestAnimationFrame(() => setFramesLeft(framesLeft - 1));
    return () => cancelAnimationFrame(handle);
  }, [framesLeft]);
  return framesLeft > 0;
}

export function Palette() {
  const host = useHost();
  const isOpen = useIsPaletteOpen();
  const focus = useReturnFocus();
  const pending = useRef<PaletteChoice | null>(null);
  const dialog = useRef<HTMLDivElement>(null);
  const close = host.palette.close;
  const isWarming = useWarmOnce(!isOpen);
  return (
    <>
      {isWarming && (
        <div
          aria-hidden="true"
          inert
          className="invisible fixed top-0 left-0 w-palette [contain:strict]"
        >
          <PaletteContent close={close} select={close} />
        </div>
      )}
      <DialogPrimitive.Root
        modal={false}
        open={isOpen}
        onOpenChange={(open) => {
          if (!open) close();
        }}
      >
        <DialogPrimitive.Portal>
          <div
            data-state={isOpen ? "open" : "closed"}
            className="fixed inset-0 z-50 bg-scrim data-[state=closed]:animate-fade-out data-[state=open]:animate-fade-in"
          />
          <FocusScope
            asChild
            loop
            trapped={isOpen}
            onMountAutoFocus={leaveFocusToTheDialog}
            onUnmountAutoFocus={leaveFocusToTheDialog}
          >
            <DialogPrimitive.Content
              ref={dialog}
              aria-describedby={undefined}
              className="fixed inset-x-0 top-palette-top z-50 mx-auto w-palette max-w-[calc(100vw-var(--space-24))] outline-none data-[state=closed]:animate-fade-out"
              onOpenAutoFocus={focus.onOpenAutoFocus}
              onCloseAutoFocus={(event) => {
                const choice = pending.current;
                pending.current = null;
                focus.onCloseAutoFocus(event);
                if (!choice) return;
                event.preventDefault();
                queueMicrotask(() => {
                  if (choice.kind === "browser") void host.links.open(choice.address);
                  else runPaletteResult(host, choice.identifier, choice.query);
                });
              }}
              onEscapeKeyDown={(event) => {
                event.preventDefault();
                close();
              }}
              onFocusOutside={(event) => event.preventDefault()}
            >
              <RestOfTheAppHidden dialog={dialog} />
              <DialogPrimitive.Title className="sr-only">Command palette</DialogPrimitive.Title>
              {isOpen && (
                <PaletteContent
                  close={close}
                  select={(choice) => {
                    if (
                      choice.kind === "result" &&
                      choice.identifier.startsWith("command:share.")
                    ) {
                      runPaletteResult(host, choice.identifier, choice.query);
                    } else {
                      pending.current = choice;
                    }
                    close();
                  }}
                />
              )}
            </DialogPrimitive.Content>
          </FocusScope>
        </DialogPrimitive.Portal>
      </DialogPrimitive.Root>
    </>
  );
}
