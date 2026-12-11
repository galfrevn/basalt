import { definePlugin } from "@basalt/sdk";

export const appearance = definePlugin({
  identifier: "appearance",
  title: "Appearance",
  setup(context) {
    context.themes.register({ identifier: "light", title: "Light", appearance: "light" });
    context.themes.register({ identifier: "dark", title: "Dark", appearance: "dark" });
    context.commands.register({
      identifier: "theme.toggle",
      title: "Switch theme",
      group: "View",
      keys: ["t"],
      run: () =>
        context.themes.apply(context.themes.current?.appearance === "dark" ? "light" : "dark"),
    });
  },
});
