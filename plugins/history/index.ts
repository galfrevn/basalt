import { definePlugin } from "@basalt/sdk";

export const history = definePlugin({
  identifier: "history",
  title: "History",
  description: "Keep a private list of the posts, profiles, searches and articles you open.",
  setup(context) {
    context.commands.register({
      identifier: "go.history",
      title: "History",
      group: "Go to",
      keys: ["7", "g y"],
      run: () => context.navigation.go("history"),
    });
    context.commands.register({
      identifier: "history.pause",
      title: "Pause or resume history",
      run: () => context.history.setPaused(!context.history.isPaused),
    });
    context.commands.register({
      identifier: "history.clear",
      title: "Clear history",
      run: () => context.history.clear(),
    });
  },
});
