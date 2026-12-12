import { definePlugin, type Destination } from "@basalt/sdk";

const places: readonly {
  destination: Destination;
  title: string;
  key: string;
  sequence: string;
}[] = [
  { destination: "home", title: "Home", key: "1", sequence: "g h" },
  { destination: "search", title: "Search", key: "2", sequence: "g s" },
  { destination: "notifications", title: "Notifications", key: "3", sequence: "g n" },
  { destination: "bookmarks", title: "Bookmarks", key: "4", sequence: "g b" },
  { destination: "lists", title: "Lists", key: "5", sequence: "g l" },
  { destination: "profile", title: "Profile", key: "6", sequence: "g p" },
];

export const destinations = definePlugin({
  identifier: "destinations",
  title: "Go to",
  description: "Navigate between destinations.",
  isRequired: true,
  setup(context) {
    for (const { destination, title, key, sequence } of places) {
      context.commands.register({
        identifier: `go.${destination}`,
        title,
        keys: [key, sequence],
        run: () => context.navigation.go(destination),
      });
    }
    context.commands.register({
      identifier: "go.back",
      title: "Back",
      keys: ["mod+["],
      run: () => context.navigation.back(),
    });
    context.commands.register({
      identifier: "go.dismiss",
      title: "Go back or clear selection",
      keys: ["Escape"],
      run: () => {
        if (context.navigation.current.stack.length > 0) context.navigation.back();
        else context.selection.set(null);
      },
    });
  },
});
