import * as DialogPrimitive from "@radix-ui/react-dialog";
import { useState } from "react";
import { Kbd } from "@/components/arc/kbd/kbd";
import { FilterChoices } from "@/filters/rules";
import { useHost, usePanel } from "@/host/context";
import { useReturnFocus } from "@/shell/focus";
import { classes } from "@/styles/classes";
import { AppearanceChoices } from "./appearance";
import { LayoutChoices } from "./layout";
import { PluginChoices } from "./plugins";

type SectionName = "appearance" | "layout" | "filters" | "plugins";

const sections: readonly { name: SectionName; title: string }[] = [
  { name: "appearance", title: "Appearance" },
  { name: "layout", title: "Layout" },
  { name: "filters", title: "Filters" },
  { name: "plugins", title: "Plugins" },
];

function Section({ name }: { name: SectionName }) {
  if (name === "layout") return <LayoutChoices />;
  if (name === "filters") return <FilterChoices />;
  if (name === "plugins") return <PluginChoices />;
  return <AppearanceChoices />;
}

export function Settings() {
  const host = useHost();
  const panel = usePanel();
  const focus = useReturnFocus();
  const [shown, setShown] = useState<SectionName>("appearance");
  const shortcuts = host.commands.list().find((command) => command.identifier === "panel.shortcuts")
    ?.keys[0];
  return (
    <DialogPrimitive.Root
      open={panel === "settings"}
      onOpenChange={(open) => {
        if (open !== (host.panels.open === "settings")) host.panels.toggle("settings");
      }}
    >
      <DialogPrimitive.Portal>
        <DialogPrimitive.Overlay className="fixed inset-0 z-50 bg-scrim data-[state=closed]:animate-fade-out data-[state=open]:animate-fade-in" />
        <DialogPrimitive.Content
          {...focus}
          aria-describedby={undefined}
          className="fixed top-settings-top right-space-6 bottom-space-6 left-space-6 z-50 flex overflow-hidden rounded-dialog bg-background text-foreground shadow-dialog outline-none data-[state=closed]:animate-fade-out data-[state=open]:animate-fade-in"
        >
          <DialogPrimitive.Title className="sr-only">Settings</DialogPrimitive.Title>
          <nav
            aria-label="Settings sections"
            className="flex w-settings-nav flex-none flex-col gap-badge-gap border-border border-r px-cozy py-space-4"
          >
            <span className="px-cozy pb-cozy text-base leading-metric font-semibold text-foreground">
              Settings
            </span>
            {sections.map((section) => (
              <button
                key={section.name}
                type="button"
                aria-current={shown === section.name ? "page" : undefined}
                className={classes(
                  "flex h-control cursor-pointer items-center rounded-control px-cozy text-left text-sm leading-metric font-medium",
                  shown === section.name
                    ? "bg-row-selected text-foreground shadow-ring"
                    : "text-secondary hover:text-foreground",
                )}
                onClick={() => setShown(section.name)}
              >
                {section.title}
              </button>
            ))}
            <button
              type="button"
              className="mt-auto flex h-control cursor-pointer items-center justify-between rounded-control px-cozy text-secondary text-xs hover:text-foreground"
              onClick={() => host.panels.toggle("shortcuts")}
            >
              Keyboard shortcuts
              {shortcuts && <Kbd keys={shortcuts} size="sm" />}
            </button>
          </nav>
          <div className="flex min-w-0 flex-1 flex-col overflow-y-auto px-settings-inset py-space-5">
            <Section name={shown} />
          </div>
        </DialogPrimitive.Content>
      </DialogPrimitive.Portal>
    </DialogPrimitive.Root>
  );
}
