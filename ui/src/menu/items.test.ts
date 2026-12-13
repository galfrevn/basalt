import { expect, test } from "bun:test";
import { plugins } from "@basalt/plugins";

import { createTransport } from "@/host/double";
import { createHost } from "@/host/host";
import { captionOf, menuGroups } from "./items";

async function listed(disabled: readonly string[]) {
  const host = createHost(createTransport());
  host.activate(plugins);
  await host.start();
  for (const identifier of disabled) await host.plugins.setEnabled(identifier, false);
  return host.commands.list();
}

function labels(groups: readonly (readonly { label: string }[])[]): string[][] {
  return groups.map((group) => group.map((item) => item.label));
}

test("a shortcut of one chord becomes its key cap and a sequence shows none", () => {
  expect(captionOf(["c"])).toBe("C");
  expect(captionOf(["shift+c"])).toBe("⇧C");
  expect(captionOf(["mod+shift+c"])).toBe("⌘⇧C");
  expect(captionOf(["a e"])).toBe(null);
  expect(captionOf([])).toBe(null);
});

test("the menu names the author it would mute and reads its keys from the commands", async () => {
  const groups = menuGroups(await listed([]), "maravale");
  expect(labels(groups)).toEqual([
    ["Reply", "Repost", "Bookmark"],
    ["Copy link", "Copy as Markdown", "Open in browser"],
    ["Explain", "Translate", "Inspect"],
    ["Hide this post", "Mute @maravale", "Filter a word from this post…"],
  ]);
  expect(groups[0]?.map((item) => item.caption)).toEqual(["R", "⇧R", "B"]);
  expect(groups[2]?.map((item) => item.caption)).toEqual([null, null, "I"]);
});

test("items of a plugin that is off are left out", async () => {
  const groups = menuGroups(await listed(["assistant", "inspector"]), "maravale");
  expect(labels(groups)).toEqual([
    ["Reply", "Repost", "Bookmark"],
    ["Copy link", "Copy as Markdown", "Open in browser"],
    ["Hide this post", "Mute @maravale", "Filter a word from this post…"],
  ]);
});
