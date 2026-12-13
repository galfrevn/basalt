import { definePlugin } from "@basalt/sdk";

export const palette = definePlugin({
  identifier: "palette",
  title: "Commands",
  description: "Reach every command from one field.",
  setup(context) {
    context.commands.register({
      identifier: "palette.toggle",
      title: "Open command palette",
      keys: ["mod+k", "mod+shift+p"],
      run: () => context.palette.toggle(),
    });
  },
});
