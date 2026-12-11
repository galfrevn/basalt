import { Keyboard, ListFilter } from "lucide-react";
import { Button } from "@/components/arc/button/button";
import { SlotText } from "@/components/arc/slot-text/slot-text";
import { ThemeSwitch } from "@/components/arc/theme-switch/theme-switch";
import { Tooltip } from "@/components/arc/tooltip/tooltip";
import { useHost, useSnapshot } from "@/host/context";
import { classes } from "@/styles/classes";
import { stroke, iconSize } from "@/styles/icons";

export function Titlebar() {
  const host = useHost();
  const snapshot = useSnapshot();
  const theme = host.themes.list().find((item) => item.identifier === snapshot.preferences.theme);
  return (
    <header
      className={classes(
        "absolute inset-x-0 top-0 z-20 flex h-titlebar items-center justify-end gap-space-2 pl-traffic pr-space-4",
        snapshot.session !== "signingIn" && "pointer-events-none *:pointer-events-auto",
      )}
      data-tauri-drag-region
    >
      {snapshot.session === "signingIn" ? (
        <>
          <span
            className="pointer-events-none min-w-0 flex-1 truncate text-center text-sm text-secondary"
            data-tauri-drag-region
          >
            Sign in on the page below. Basalt never sees your password.
          </span>
          <Button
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
        </>
      ) : (
        <div className="flex items-center gap-space-2">
          {snapshot.session === "signedIn" && (
            <>
              <Button
                variant="ghost"
                size="sm"
                aria-label={`${snapshot.feed.filtered.length} filtered posts`}
                onClick={() => host.panels.toggle("filtered")}
              >
                <ListFilter size={iconSize.small} strokeWidth={stroke.regular} aria-hidden="true" />
                <SlotText className="tabular-nums" value={snapshot.feed.filtered.length} />{" "}
                <span>filtered</span>
              </Button>
              <Tooltip content="Shortcuts">
                <Button
                  variant="ghost"
                  size="sm"
                  aria-label="Show shortcuts"
                  onClick={() => host.panels.toggle("shortcuts")}
                >
                  <Keyboard
                    size={iconSize.regular}
                    strokeWidth={stroke.regular}
                    aria-hidden="true"
                  />
                </Button>
              </Tooltip>
            </>
          )}
        </div>
      )}
      <ThemeSwitch
        theme={theme?.appearance ?? "light"}
        iconOnly
        variant="rise"
        onThemeChange={(appearance) => {
          const next = host.themes.list().find((item) => item.appearance === appearance);
          if (next) void host.themes.apply(next.identifier);
        }}
      />
    </header>
  );
}
