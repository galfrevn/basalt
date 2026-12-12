import type { Disposable } from "@basalt/sdk";

import type { ApplicationHost } from "./host";
import { chordOf } from "./keys";

function isTyping(event: KeyboardEvent): boolean {
  const focused = event.target;
  return (
    typeof HTMLElement !== "undefined" &&
    focused instanceof HTMLElement &&
    (focused.isContentEditable ||
      focused.closest("input, textarea, [contenteditable='true']") !== null ||
      ((event.key === "Enter" || event.key === " ") && focused.closest("button, a") !== null))
  );
}

export function installKeyboard(host: ApplicationHost, target: EventTarget = window): Disposable {
  const togglePalette = (input: Event) => {
    const event = input as KeyboardEvent;
    if (!host.palette.isOpen || event.defaultPrevented) return;
    const chord = chordOf(event);
    const command = chord === undefined ? undefined : host.commands.bound(chord);
    if (command?.identifier !== "palette.toggle") return;
    event.preventDefault();
    void host.commands.run(command.identifier);
  };
  const listener = (input: Event) => {
    const event = input as KeyboardEvent;
    if (host.palette.isOpen) return;
    if (event.defaultPrevented) return;
    const chord = chordOf(event);
    const command = chord === undefined ? undefined : host.commands.bound(chord);
    if (isTyping(event) && command?.identifier !== "palette.toggle") return;
    if (event.key === "Escape" && host.panels.open) {
      host.panels.toggle(host.panels.open);
      event.preventDefault();
      return;
    }
    if (host.actions.composing !== null) return;
    if (host.panels.open && host.panels.open !== "shortcuts") return;
    if (!command) return;
    event.preventDefault();
    void host.commands.run(command.identifier);
  };
  target.addEventListener("keydown", togglePalette, true);
  target.addEventListener("keydown", listener);
  return {
    dispose: () => {
      target.removeEventListener("keydown", togglePalette, true);
      target.removeEventListener("keydown", listener);
    },
  };
}
