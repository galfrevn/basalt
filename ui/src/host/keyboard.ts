import type { Disposable } from "@basalt/sdk";

import { tokenDuration } from "./document";
import type { ApplicationHost } from "./host";
import { chordOf } from "./keys";

function isTyping(event: KeyboardEvent): boolean {
  const focused = event.target;
  return (
    typeof HTMLElement !== "undefined" &&
    focused instanceof HTMLElement &&
    (focused.isContentEditable ||
      focused.closest("input, textarea, [contenteditable='true']") !== null ||
      focused.closest(
        '[aria-label="Post inspector"] summary, [aria-label="Post inspector"] button',
      ) !== null ||
      ((event.key === "Enter" || event.key === " ") && focused.closest("button, a") !== null))
  );
}

function isInMenu(event: KeyboardEvent): boolean {
  const focused = event.target;
  return (
    typeof HTMLElement !== "undefined" &&
    focused instanceof HTMLElement &&
    focused.closest('[role="menu"]') !== null
  );
}

const letter = /^[a-z]$/;

export function installKeyboard(host: ApplicationHost, target: EventTarget = window): Disposable {
  let timeout: ReturnType<typeof setTimeout> | undefined;
  const clear = () => {
    clearTimeout(timeout);
    host.pendingKeys.set(null);
  };
  const togglePalette = (input: Event) => {
    const event = input as KeyboardEvent;
    if (event.repeat || !host.palette.isOpen || event.defaultPrevented) return;
    const chord = chordOf(event);
    const command = chord === undefined ? undefined : host.commands.bound(chord);
    if (command?.identifier !== "palette.toggle") return;
    event.preventDefault();
    void host.commands.run(command.identifier);
  };
  const listener = (input: Event) => {
    const event = input as KeyboardEvent;
    if (event.repeat) return;
    if (host.palette.isOpen) {
      clear();
      return;
    }
    if (event.defaultPrevented) return;
    const chord = chordOf(event);
    const direct = chord === undefined ? undefined : host.commands.bound(chord);
    if ((isTyping(event) || isInMenu(event)) && direct?.identifier !== "palette.toggle") {
      clear();
      return;
    }
    const hints = host.hints.state.value;
    if (hints.isActive) {
      clear();
      event.preventDefault();
      if (event.key === "Escape") host.hints.dismiss();
      else if (event.key === "Backspace") host.hints.setPrefix(hints.prefix.slice(0, -1));
      else if (letter.test(event.key.toLowerCase()))
        host.hints.setPrefix(hints.prefix + event.key.toLowerCase());
      return;
    }
    if (event.key === "Escape" && host.panels.open) {
      clear();
      host.panels.toggle(host.panels.open);
      event.preventDefault();
      return;
    }
    if (event.key === "Escape" && host.find.current.isOpen) {
      clear();
      host.find.close();
      event.preventDefault();
      return;
    }
    if (
      event.key === "Escape" &&
      host.assistant.current.phase !== "closed" &&
      host.media.current === null &&
      host.actions.composing === null
    ) {
      clear();
      void host.assistant.dismiss();
      event.preventDefault();
      return;
    }
    if (
      event.key === "Escape" &&
      host.inspector.isOpen &&
      host.media.current === null &&
      host.actions.composing === null
    ) {
      clear();
      host.inspector.close();
      event.preventDefault();
      return;
    }
    if (
      event.key === "Escape" &&
      host.links.current !== null &&
      host.media.current === null &&
      host.actions.composing === null
    ) {
      clear();
      host.links.close();
      event.preventDefault();
      return;
    }
    if (
      event.key === "Escape" &&
      host.reader.isOpen &&
      host.media.current === null &&
      host.actions.composing === null
    ) {
      clear();
      host.reader.close();
      event.preventDefault();
      return;
    }
    if (host.actions.composing !== null || (host.panels.open && host.panels.open !== "shortcuts")) {
      clear();
      return;
    }
    if (
      event.key === "Escape" &&
      host.media.current === null &&
      host.snapshot.preferences.layout.isFocusMode
    ) {
      clear();
      void host.layout.update({ isFocusMode: false });
      event.preventDefault();
      return;
    }
    if (chord === undefined) return;
    const sequence = host.pendingKeys.value === null ? chord : `${host.pendingKeys.value} ${chord}`;
    const match = host.commands.bound(sequence);
    const prefix = host.commands.hasPrefix(sequence);
    clear();
    const command = match ?? (prefix ? undefined : direct);
    if (prefix) {
      host.pendingKeys.set(sequence);
      timeout = setTimeout(clear, tokenDuration("--duration-sequence", 1000));
      event.preventDefault();
      return;
    }
    if (!command) return;
    event.preventDefault();
    void host.commands.run(command.identifier);
  };
  target.addEventListener("keydown", togglePalette, true);
  target.addEventListener("keydown", listener);
  return {
    dispose: () => {
      clear();
      target.removeEventListener("keydown", togglePalette, true);
      target.removeEventListener("keydown", listener);
    },
  };
}
