import { LockKeyhole } from "lucide-react";
import { Button } from "@/components/arc/button/button";
import { useHost, useSnapshotValue } from "@/host/context";
import { iconSize, stroke } from "@/styles/icons";

function SigningIn() {
  const host = useHost();
  return (
    <div
      className="flex h-space-12 min-w-0 items-center gap-space-3 rounded-pill border border-border bg-glass py-space-1 pr-space-1 pl-space-4 shadow-resting backdrop-blur-glass"
      role="status"
      data-tauri-drag-region
    >
      <LockKeyhole
        className="shrink-0 text-secondary"
        size={iconSize.small}
        strokeWidth={stroke.regular}
        aria-hidden="true"
      />
      <span
        className="pointer-events-none min-w-0 truncate text-sm font-medium text-foreground"
        data-tauri-drag-region
      >
        Sign in on the page below. Basalt never sees your password.
      </span>
      <Button
        className="h-control! min-h-control! shrink-0 rounded-pill! px-space-4! font-bold!"
        variant="secondary"
        size="sm"
        onClick={() =>
          void host.transport
            .cancelSignIn()
            .catch(() => host.failure.set("Sign in could not be cancelled."))
        }
      >
        Cancel
      </Button>
    </div>
  );
}

export function Titlebar() {
  const session = useSnapshotValue((snapshot) => snapshot.session);
  if (session !== "signingIn") return null;
  return (
    <header
      className="absolute inset-x-0 top-0 z-20 flex h-titlebar items-center justify-center pr-space-2 pl-traffic"
      data-tauri-drag-region
    >
      <SigningIn />
    </header>
  );
}
