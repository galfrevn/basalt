import { iconSize, stroke } from "@/styles/icons";
import { Icon } from "@/components/icon";
import { glyph } from "@/styles/glyphs";

export function Site() {
  return (
    <div className="m-inset-gap mt-0 flex min-h-0 flex-1 items-center justify-center rounded-panel bg-surface p-space-8 shadow-ring">
      <div className="flex size-full flex-col items-center justify-center gap-cozy rounded-control border border-border border-dashed text-center">
        <Icon
          glyph={glyph.globe}
          className="text-foreground"
          size={iconSize.placeholder}
          strokeWidth={stroke.light}
          aria-hidden="true"
        />
        <span className="text-label font-semibold text-foreground">
          The site’s own sign-in page
        </span>
        <span className="max-w-[340px] text-sm leading-[19px] text-muted">
          Shown here as it is, in the hidden window made visible: username, password and the 2FA
          step when the account has it.
        </span>
      </div>
    </div>
  );
}
