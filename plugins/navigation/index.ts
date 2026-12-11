import { definePlugin, type Host } from "@basalt/sdk";

function openSelected(host: Host): Promise<void> {
  const selected = host.snapshot.feed.entries.find(
    (entry) => entry.identifier === host.selection.current,
  );
  return selected ? host.feed.open(selected.post.identifier) : Promise.resolve();
}

export const navigation = definePlugin({
  identifier: "navigation",
  title: "Navigation",
  activate: (host) => [
    host.commands.register({
      identifier: "selection.next",
      title: "Next post",
      keys: ["j"],
      run: (current) => current.selection.move(1),
    }),
    host.commands.register({
      identifier: "selection.previous",
      title: "Previous post",
      keys: ["k"],
      run: (current) => current.selection.move(-1),
    }),
    host.commands.register({
      identifier: "post.open",
      title: "Open post in browser",
      keys: ["Enter"],
      run: openSelected,
    }),
  ],
});
