import { definePlugin } from "@basalt/sdk";

export const inspector = definePlugin({
  identifier: "inspector",
  title: "Inspector",
  description: "Inspect structured post data for developers.",
  setup(context) {
    context.commands.register({
      identifier: "inspector.toggle",
      title: "Inspect post",
      group: "View",
      keys: ["i"],
      run: () => context.inspector.toggle(),
    });
  },
});
