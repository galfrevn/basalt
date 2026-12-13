import { definePlugin } from "@basalt/sdk";

export const hints = definePlugin({
  identifier: "hints",
  title: "Hints",
  description: "Press any button in view by typing two letters.",
  setup(context) {
    context.commands.register({
      identifier: "hints.toggle",
      title: "Show hints",
      group: "View",
      keys: [";"],
      run: () => {
        context.hints.toggle();
      },
    });
  },
});
