import type { Disposable, Host } from "@basalt/sdk";

export function installKeyboard(host: Host, target: EventTarget = window): Disposable {
  const listener = (input: Event) => {
    const event = input as KeyboardEvent;
    if (event.metaKey || event.ctrlKey || event.altKey) return;
    const focused = event.target;
    if (
      typeof HTMLElement !== "undefined" &&
      focused instanceof HTMLElement &&
      (focused.isContentEditable ||
        focused.closest("input, textarea, [contenteditable='true']") ||
        ((event.key === "Enter" || event.key === " ") && focused.closest("button, a")))
    )
      return;
    if (event.key === "Escape" && host.panels.open) {
      host.panels.toggle(host.panels.open);
      event.preventDefault();
      return;
    }
    if (host.panels.open && host.panels.open !== "shortcuts") return;
    const command = host.commands.list().find((item) => item.keys?.includes(event.key));
    if (command) {
      event.preventDefault();
      void host.commands.run(command.identifier);
    }
  };
  target.addEventListener("keydown", listener);
  return { dispose: () => target.removeEventListener("keydown", listener) };
}
