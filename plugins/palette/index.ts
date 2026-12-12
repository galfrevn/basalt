import { definePlugin } from "@basalt/sdk";

export const palette = definePlugin({
  identifier: "palette",
  title: "Commands",
  setup(context) {
    context.commands.register({
      identifier: "palette.toggle",
      title: "Open command palette",
      keys: ["mod+k", "mod+shift+p"],
      run: () => context.palette.toggle(),
    });
  },
});
