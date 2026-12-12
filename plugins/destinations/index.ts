import { definePlugin, type Destination } from "@basalt/sdk";

const places: readonly { destination: Destination; title: string; key: string }[] = [
  { destination: "home", title: "Home", key: "1" },
  { destination: "search", title: "Search", key: "2" },
  { destination: "notifications", title: "Notifications", key: "3" },
  { destination: "bookmarks", title: "Bookmarks", key: "4" },
  { destination: "lists", title: "Lists", key: "5" },
  { destination: "profile", title: "Profile", key: "6" },
];

export const destinations = definePlugin({
  identifier: "destinations",
  title: "Go to",
  description: "Navigate between destinations.",
  isRequired: true,
  setup(context) {
    for (const { destination, title, key } of places) {
      context.commands.register({
        identifier: `go.${destination}`,
        title,
        keys: [key],
        run: () => context.navigation.go(destination),
      });
    }
    context.commands.register({
      identifier: "go.back",
      title: "Back",
      keys: ["mod+[", "Escape"],
      run: () => context.navigation.back(),
    });
  },
});
