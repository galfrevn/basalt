import { definePlugin, type Context } from "@basalt/sdk";

function openSelected(context: Context): Promise<void> {
  const selected = context.snapshot.feed.entries.find(
    (entry) => entry.identifier === context.selection.current,
  );
  return selected ? context.feed.open(selected.post.identifier) : Promise.resolve();
}

export const navigation = definePlugin({
  identifier: "navigation",
  title: "Navigation",
  setup(context) {
    context.commands.register({
      identifier: "selection.next",
      title: "Next post",
      keys: ["j"],
      run: () => context.selection.move(1),
    });
    context.commands.register({
      identifier: "selection.previous",
      title: "Previous post",
      keys: ["k"],
      run: () => context.selection.move(-1),
    });
    context.commands.register({
      identifier: "post.open",
      title: "Open post in browser",
      keys: ["Enter"],
      run: () => openSelected(context),
    });
  },
});
