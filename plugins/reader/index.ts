import { definePlugin } from "@basalt/sdk";

export const reader = definePlugin({
  identifier: "reader",
  title: "Reader",
  description: "Read an author thread as an article.",
  setup(context) {
    context.commands.register({
      identifier: "reader.copy",
      title: "Copy thread as Markdown",
      run: () => context.reader.copy(),
    });
    context.commands.register({
      identifier: "reader.toggle",
      title: "Read as article",
      keys: ["shift+u"],
      run: () => context.reader.toggle(),
    });
  },
});
