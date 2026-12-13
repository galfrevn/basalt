import { definePlugin } from "@basalt/sdk";

export const find = definePlugin({
  identifier: "find",
  title: "Find in feed",
  description: "Find text in the posts already loaded.",
  setup(context) {
    context.commands.register({
      identifier: "find.open",
      title: "Find in feed",
      group: "Go to",
      keys: ["mod+f"],
      run: () => context.find.open(),
    });
  },
});
