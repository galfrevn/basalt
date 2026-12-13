import * as DialogPrimitive from "@radix-ui/react-dialog";
import { useState } from "react";
import { Button } from "@/components/arc/button/button";
import { useHost } from "@/host/context";
import { iconSize, stroke } from "@/styles/icons";
import { useReturnFocus } from "./focus";
import { Icon } from "@/components/icon";
import { glyph } from "@/styles/glyphs";

const TITLE = "expired-title";
const DETAIL = "expired-detail";

export function ExpiredPanel({ keepReading }: { keepReading(): void }) {
  const host = useHost();
  return (
    <>
      <span className="grid size-icon-control place-items-center rounded-media bg-surface shadow-ring">
        <Icon
          glyph={glyph.lock}
          className="text-foreground"
          size={iconSize.regular}
          strokeWidth={stroke.regular}
          aria-hidden="true"
        />
      </span>
      <h2 className="text-lg font-semibold text-foreground" id={TITLE}>
        Your session ended
      </h2>
      <p className="text-sm leading-body text-pretty text-secondary" id={DETAIL}>
        The site signed you out, so Basalt cannot load anything new. Sign in again on the site’s own
        page; your settings, filters and history stay on this Mac.
      </p>
      <div className="mt-snug flex w-full flex-col gap-space-2">
        <Button
          className="h-dialog-action! min-h-dialog-action! rounded-pill! px-control-inset! text-sm! font-semibold!"
          onClick={() =>
            void host.transport
              .signIn()
              .catch(() => host.failure.set("Sign in could not be started."))
          }
        >
          Sign in again
        </Button>
        <Button
          className="h-control! min-h-control! rounded-pill! px-control-inset! text-sm! font-semibold!"
          variant="ghost"
          onClick={keepReading}
        >
          Keep reading what is saved
        </Button>
      </div>
    </>
  );
}

export function Expired() {
  const focus = useReturnFocus();
  const [isDismissed, setDismissed] = useState(false);
  const keepReading = () => setDismissed(true);
  return (
    <DialogPrimitive.Root
      open={!isDismissed}
      onOpenChange={(isOpen) => {
        if (!isOpen) keepReading();
      }}
    >
      <DialogPrimitive.Portal>
        <DialogPrimitive.Overlay className="fixed inset-0 z-60 bg-scrim data-[state=closed]:animate-fade-out data-[state=open]:animate-fade-in" />
        <DialogPrimitive.Content
          aria-describedby={DETAIL}
          aria-labelledby={TITLE}
          className="fixed inset-x-0 top-expired-offset z-60 mx-auto flex w-expired max-w-[calc(100vw-var(--space-8))] flex-col items-center gap-space-3 rounded-dialog bg-surface-raised p-space-8 text-center shadow-dialog outline-none data-[state=closed]:animate-fade-out data-[state=open]:animate-appear"
          onCloseAutoFocus={focus.onCloseAutoFocus}
          onOpenAutoFocus={focus.onOpenAutoFocus}
        >
          <ExpiredPanel keepReading={keepReading} />
        </DialogPrimitive.Content>
      </DialogPrimitive.Portal>
    </DialogPrimitive.Root>
  );
}
