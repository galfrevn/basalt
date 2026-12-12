import { Keyboard, ListFilter, LockKeyhole } from "lucide-react";
import { Button } from "@/components/arc/button/button";
import { SlotText } from "@/components/arc/slot-text/slot-text";
import { ThemeSwitch } from "@/components/arc/theme-switch/theme-switch";
import { Tooltip } from "@/components/arc/tooltip/tooltip";
import { useHost, useSnapshotValue } from "@/host/context";
import { classes } from "@/styles/classes";
import { iconSize, stroke } from "@/styles/icons";

const control =
  "h-control! min-h-control! min-w-control! rounded-pill! border-transparent! bg-transparent! px-space-2! text-secondary! shadow-none! hover:bg-control-hover! hover:text-foreground! active:bg-control-hover!";

function filteredLabel(count: number): string {
  if (count === 0) return "No posts filtered";
  return `${count} ${count === 1 ? "post" : "posts"} filtered`;
}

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
  const host = useHost();
  const session = useSnapshotValue((snapshot) => snapshot.session);
  const themeIdentifier = useSnapshotValue((snapshot) => snapshot.preferences.theme);
  const filtered = useSnapshotValue((snapshot) => snapshot.feed.filtered.length);
  const theme = host.themes.list().find((item) => item.identifier === themeIdentifier);
  const appearance = theme?.appearance ?? "light";
  const isSigningIn = session === "signingIn";
  return (
    <header
      className={classes(
        "absolute inset-x-0 top-0 z-20 flex h-titlebar items-center pl-traffic",
        isSigningIn
          ? "justify-center pr-space-2"
          : "pointer-events-none justify-end gap-space-1 pr-space-3 *:pointer-events-auto",
      )}
      data-tauri-drag-region
    >
      {isSigningIn ? (
        <SigningIn />
      ) : (
        <>
          {session === "signedIn" && (
            <>
              <Tooltip content="Filtered posts" side="bottom">
                <Button
                  className={classes(control, filtered > 0 && "gap-space-1! pr-space-3!")}
                  variant="ghost"
                  size="sm"
                  aria-label={filteredLabel(filtered)}
                  onClick={() => host.panels.toggle("filtered")}
                >
                  <ListFilter
                    size={iconSize.small}
                    strokeWidth={stroke.regular}
                    aria-hidden="true"
                  />
                  {filtered > 0 && (
                    <SlotText
                      className="text-sm font-bold tabular-nums"
                      value={filtered}
                      announce={false}
                    />
                  )}
                </Button>
              </Tooltip>
              <Tooltip content="Shortcuts" side="bottom">
                <Button
                  className={control}
                  variant="ghost"
                  size="sm"
                  aria-label="Show shortcuts"
                  onClick={() => host.panels.toggle("shortcuts")}
                >
                  <Keyboard size={iconSize.small} strokeWidth={stroke.regular} aria-hidden="true" />
                </Button>
              </Tooltip>
            </>
          )}
          <Tooltip
            content={`Switch to ${appearance === "light" ? "dark" : "light"} mode`}
            side="bottom"
          >
            <span className="inline-flex *:size-control! *:min-h-control! *:min-w-control! *:rounded-pill! *:border-transparent! *:bg-transparent! *:text-secondary! *:shadow-none! *:hover:bg-control-hover! *:hover:text-foreground! *:active:bg-control-hover!">
              <ThemeSwitch
                theme={appearance}
                iconOnly
                variant="reveal"
                onThemeChange={(next) => {
                  const chosen = host.themes.list().find((item) => item.appearance === next);
                  if (chosen) void host.themes.apply(chosen.identifier);
                }}
              />
            </span>
          </Tooltip>
        </>
      )}
    </header>
  );
}
