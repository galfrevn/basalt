import { Keyboard, ListFilter } from "lucide-react";
import { Button } from "@/components/arc/button/button";
import { SlotText } from "@/components/arc/slot-text/slot-text";
import { ThemeSwitch } from "@/components/arc/theme-switch/theme-switch";
import { useHost, useSnapshot } from "@/host/context";

export function Titlebar() {
  const host = useHost();
  const snapshot = useSnapshot();
  const theme = host.themes.list().find((item) => item.identifier === snapshot.preferences.theme);
  return (
    <header className="titlebar" data-tauri-drag-region>
      {snapshot.session === "signingIn" ? (
        <>
          <span className="signin-hint" data-tauri-drag-region>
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
        <div className="titlebar-actions">
          <Button
            variant="secondary"
            size="sm"
            aria-label={`${snapshot.feed.filtered.length} filtered posts`}
            onClick={() => host.panels.toggle("filtered")}
          >
            <ListFilter size={16} strokeWidth={1.75} aria-hidden="true" />
            <SlotText value={snapshot.feed.filtered.length} /> <span>filtered</span>
          </Button>
          <Button
            variant="ghost"
            size="sm"
            aria-label="Show shortcuts"
            onClick={() => host.panels.toggle("shortcuts")}
          >
            <Keyboard size={20} strokeWidth={1.75} aria-hidden="true" />
          </Button>
          <ThemeSwitch
            theme={theme?.appearance ?? "light"}
            iconOnly
            variant="rise"
            onThemeChange={(appearance) => {
              const next = host.themes.list().find((item) => item.appearance === appearance);
              if (next) void host.themes.apply(next.identifier);
            }}
          />
        </div>
      )}
    </header>
  );
}
