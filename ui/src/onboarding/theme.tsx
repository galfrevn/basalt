import { useHost, useSnapshotValue } from "@/host/context";
import { accents } from "@/settings/appearance";
import { classes } from "@/styles/classes";
import { iconSize, stroke } from "@/styles/icons";
import { Icon } from "@/components/icon";
import { glyph } from "@/styles/glyphs";

const offered = ["dark", "dim", "light", "paper"];

function Preview({ identifier }: { identifier: string }) {
  return (
    <span
      className="theme-preview flex h-theme-card flex-col gap-space-2 rounded-theme-card bg-(--preview-background) p-control-inset inset-ring inset-ring-(--preview-border)"
      data-preview={identifier}
      aria-hidden="true"
    >
      <span className="flex items-center gap-space-2">
        <span className="size-avatar-notice rounded-pill bg-(--preview-foreground) opacity-25" />
        <span className="h-snug w-1/2 rounded-pill bg-(--preview-foreground)" />
      </span>
      <span className="h-snug w-17/20 rounded-pill bg-(--preview-foreground) opacity-70" />
      <span className="h-snug w-3/5 rounded-pill bg-(--preview-foreground) opacity-45" />
      <span className="flex-1" />
      <span className="flex gap-control-inset">
        <span className="size-cozy rounded-pill bg-tone-pink" />
        <span className="size-cozy rounded-pill bg-accent" />
      </span>
    </span>
  );
}

export function ThemeStep() {
  const host = useHost();
  const theme = useSnapshotValue((snapshot) => snapshot.preferences.theme);
  const accent = useSnapshotValue((snapshot) => snapshot.preferences.accent);
  const registered = host.themes.list();
  const themes = offered.flatMap(
    (identifier) => registered.find((candidate) => candidate.identifier === identifier) ?? [],
  );
  return (
    <>
      <div className="grid grid-cols-2 gap-space-3">
        {themes.map((offer) => {
          const isChosen = theme === offer.identifier;
          return (
            <button
              key={offer.identifier}
              type="button"
              aria-pressed={isChosen}
              className={classes(
                "pressable flex cursor-pointer flex-col gap-cozy rounded-surface p-space-2",
                isChosen ? "shadow-theme-selected" : "shadow-ring",
              )}
              onClick={() => void host.themes.apply(offer.identifier)}
            >
              <Preview identifier={offer.identifier} />
              <span className="flex w-full items-center justify-between text-sm leading-metric font-semibold text-foreground">
                {offer.title}
                {isChosen && (
                  <Icon
                    glyph={glyph.check}
                    className="text-accent"
                    size={iconSize.action}
                    strokeWidth={stroke.strong}
                    aria-hidden="true"
                  />
                )}
              </span>
            </button>
          );
        })}
      </div>
      <div className="flex items-center gap-space-3 text-sm leading-metric text-secondary">
        Accent
        <span role="radiogroup" aria-label="Accent" className="flex gap-space-2">
          {accents.map((offer) => (
            <button
              key={offer.identifier}
              type="button"
              role="radio"
              aria-label={offer.title}
              aria-checked={accent === offer.identifier}
              data-swatch={offer.identifier}
              className="accent-swatch pressable size-swatch cursor-pointer rounded-pill"
              onClick={() => void host.appearance.setAccent(offer.identifier)}
            />
          ))}
        </span>
      </div>
    </>
  );
}
