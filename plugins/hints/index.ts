import { definePlugin } from "@basalt/sdk";

export const hints = definePlugin({
  identifier: "hints",
  title: "Hints",
  description: "Type letters to press any button without the mouse.",
  setup(context) {
    context.commands.register({
      identifier: "hints.toggle",
      title: "Toggle hint mode",
      keys: [";"],
      run: () => {
        context.hints.toggle();
      },
    });
  },
});
