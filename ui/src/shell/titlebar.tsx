import { createContext, useContext, type ReactNode, type Ref } from "react";
import { createPortal } from "react-dom";
import { Button } from "@/components/arc/button/button";
import { Tooltip } from "@/components/arc/tooltip/tooltip";
import { Kbd, useKbdPlatform } from "@/components/arc/kbd/kbd";
import { useFind, useHost, useLayoutValue, useSnapshotValue } from "@/host/context";
import { classes } from "@/styles/classes";
import { iconSize, stroke } from "@/styles/icons";
import { ConnectionPill } from "./offline";
import { Icon } from "@/components/icon";
import { glyph } from "@/styles/glyphs";

export interface Crumb {
  readonly title: string;
  readonly open: () => void;
}

const RegionContext = createContext<HTMLElement | null>(null);
const ActiveContext = createContext(true);
const AsideContext = createContext(false);

export function TitleBarRegion({
  region,
  children,
}: {
  region: HTMLElement | null;
  children: ReactNode;
}) {
  return <RegionContext value={region}>{children}</RegionContext>;
}

export function TitleBarActive({ isActive, children }: { isActive: boolean; children: ReactNode }) {
  const isShown = useContext(ActiveContext);
  return <ActiveContext value={isActive && isShown}>{children}</ActiveContext>;
}

export function TitleBarAside({ children }: { children: ReactNode }) {
  return <AsideContext value>{children}</AsideContext>;
}

export function TrafficLights() {
  return (
    <div className="traffic-lights" aria-hidden="true">
      <span />
      <span />
      <span />
    </div>
  );
}

function Back({ onBack }: { onBack: () => void }) {
  return (
    <Tooltip content="Back" side="bottom">
      <button
        className="pressable grid size-title-action shrink-0 cursor-pointer place-items-center rounded-item text-secondary transition-colors ease-standard hover:bg-control-hover hover:text-foreground motion-reduce:transition-none"
        type="button"
        aria-label="Back"
        onClick={onBack}
      >
        <Icon
          glyph={glyph.arrowLeft}
          size={iconSize.small}
          strokeWidth={stroke.regular}
          aria-hidden="true"
        />
      </button>
    </Tooltip>
  );
}

function Breadcrumb({ crumbs, title }: { crumbs: readonly Crumb[]; title: string }) {
  return (
    <nav
      className="flex min-w-0 items-center gap-space-2 text-label"
      aria-label="Breadcrumb"
      data-tauri-drag-region
    >
      {crumbs.map((crumb) => (
        <span key={crumb.title} className="flex min-w-0 shrink items-center gap-space-2">
          <button
            className="min-w-0 cursor-pointer truncate rounded-item font-medium text-muted hover:text-foreground"
            type="button"
            onClick={crumb.open}
          >
            {crumb.title}
          </button>
          <Icon
            glyph={glyph.chevronRight}
            className="shrink-0 text-muted"
            size={iconSize.tiny}
            strokeWidth={stroke.strong}
            aria-hidden="true"
          />
        </span>
      ))}
      <h1
        className="m-0 min-w-0 truncate font-semibold tracking-title"
        data-tauri-drag-region
        title={title}
      >
        {title}
      </h1>
    </nav>
  );
}

export function ScreenTitle({
  title,
  crumbs,
  subtitle,
  count,
  leading,
  center,
  actions,
  onBack,
}: {
  title: string;
  crumbs?: readonly Crumb[];
  subtitle?: string;
  count?: string;
  leading?: ReactNode;
  center?: ReactNode;
  actions?: ReactNode;
  onBack?: () => void;
}) {
  const region = useContext(RegionContext);
  const isActive = useContext(ActiveContext);
  const isAside = useContext(AsideContext);
  const isFocusMode = useLayoutValue((layout) => layout.isFocusMode);
  if ((!isActive && !isAside) || isFocusMode) return null;
  const groups = !isActive ? (
    <div className="flex shrink items-center gap-snug" data-tauri-drag-region>
      {actions}
    </div>
  ) : (
    <>
      <div
        className={classes(
          "flex shrink items-center gap-cozy",
          leading === undefined && "min-w-title-side @max-title/titlebar:min-w-0",
        )}
        data-tauri-drag-region
      >
        {onBack && <Back onBack={onBack} />}
        {leading !== undefined ? (
          leading
        ) : crumbs && crumbs.length > 0 ? (
          <Breadcrumb crumbs={crumbs} title={title} />
        ) : (
          <div className="flex min-w-0 flex-col" data-tauri-drag-region>
            <h1
              className={classes(
                "m-0 min-w-0 truncate text-label font-semibold tracking-title",
                subtitle && "leading-tight",
              )}
              data-tauri-drag-region
              title={title}
            >
              {title}
            </h1>
            {subtitle && (
              <span className="min-w-0 truncate text-xs text-muted" data-tauri-drag-region>
                {subtitle}
              </span>
            )}
          </div>
        )}
        {count !== undefined && (
          <span className="shrink-0 text-xs tabular-nums text-muted" data-tauri-drag-region>
            {count}
          </span>
        )}
      </div>
      <div className="flex min-w-0 flex-1 items-center justify-center" data-tauri-drag-region>
        {center}
      </div>
      <div
        className="flex min-w-title-side shrink items-center justify-end gap-snug @max-title/titlebar:min-w-0"
        data-tauri-drag-region
      >
        {actions}
      </div>
    </>
  );
  return region === null ? (
    <header className="flex h-titlebar shrink-0 items-center gap-cozy px-cozy">{groups}</header>
  ) : (
    createPortal(groups, region)
  );
}

function FindKey() {
  const isOpen = useFind().isOpen;
  const platform = useKbdPlatform();
  if (!isOpen) return null;
  return (
    <Kbd className="shrink-0" size="sm">
      {platform === "mac" ? "⌘F" : "Ctrl+F"}
    </Kbd>
  );
}

function SigningIn() {
  const host = useHost();
  return (
    <div
      className="flex h-control min-w-0 items-center gap-space-2 rounded-pill bg-surface py-space-1 pr-space-1 pl-space-3 text-xs text-foreground shadow-ring"
      role="status"
      data-tauri-drag-region
    >
      <Icon
        glyph={glyph.lock}
        className="shrink-0"
        size={iconSize.action}
        strokeWidth={stroke.strong}
        aria-hidden="true"
      />
      <span className="pointer-events-none min-w-0 truncate" data-tauri-drag-region>
        Sign in on the page below. Basalt never sees your password.
      </span>
      <Button
        className="h-space-8! min-h-space-8! shrink-0 rounded-pill! bg-background! px-cozy! text-xs! font-medium!"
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

export function TitleBar({ ref }: { ref: Ref<HTMLDivElement> }) {
  const session = useSnapshotValue((snapshot) => snapshot.session);
  const isFocusMode = useLayoutValue((layout) => layout.isFocusMode);
  const isSigningIn = session === "signingIn";
  return (
    <header
      className={classes(
        "relative z-30 flex shrink-0 items-center gap-cozy bg-background pr-cozy pl-traffic",
        isSigningIn
          ? "h-signin justify-center [--traffic-top:20px]"
          : isFocusMode
            ? "h-focus-bar"
            : "h-titlebar",
      )}
      data-tauri-drag-region
    >
      <TrafficLights />
      {isSigningIn ? (
        <SigningIn />
      ) : (
        <>
          <div
            className="@container/titlebar flex min-w-0 flex-1 items-center gap-cozy"
            ref={ref}
          />
          <FindKey />
          <ConnectionPill />
        </>
      )}
    </header>
  );
}
