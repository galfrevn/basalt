import { expect, test } from "bun:test";
import { renderToStaticMarkup } from "react-dom/server";
import type { ListedCommand } from "@/host/commands";
import { HostProvider } from "@/host/context";
import { createHost } from "@/host/host";
import { createPreview } from "@/host/preview";
import { PendingKeys } from "./shell";
import { ShortcutKeys, shortcutGroups } from "./shortcuts";

test("the pending prefix is announced while waiting for another key", () => {
  const host = createHost(createPreview());
  host.pendingKeys.set("g");
  const markup = renderToStaticMarkup(
    <HostProvider host={host}>
      <PendingKeys />
    </HostProvider>,
  );
  expect(markup).toContain("Waiting for the next key");
  expect(markup).toContain(">G</kbd>");
});

test("a sequence shows separate key caps and a then separator", () => {
  const markup = renderToStaticMarkup(<ShortcutKeys shortcut="g h" />);
  expect(markup).toContain("then");
  expect(markup).toContain(">G</kbd>");
  expect(markup).toContain(">H</kbd>");
});

test("the shortcut filter matches titles, groups and keys without case sensitivity", () => {
  const commands: ListedCommand[] = [
    { identifier: "go.home", title: "Home", group: "Go to", keys: ["1", "g h"], run() {} },
    { identifier: "post.open", title: "Open post", group: "Navigation", keys: ["Enter"], run() {} },
  ];
  expect(
    shortcutGroups(commands, "G H")
      .flatMap((group) => group.commands)
      .map((command) => command.identifier),
  ).toEqual(["go.home"]);
  expect(
    shortcutGroups(commands, "NAVIGATION")
      .flatMap((group) => group.commands)
      .map((command) => command.identifier),
  ).toEqual(["post.open"]);
  expect(
    shortcutGroups(commands, "home")
      .flatMap((group) => group.commands)
      .map((command) => command.identifier),
  ).toEqual(["go.home"]);
});
