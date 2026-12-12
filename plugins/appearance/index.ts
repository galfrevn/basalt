import { definePlugin } from "@basalt/sdk";

export const appearance = definePlugin({
  identifier: "appearance",
  title: "Appearance",
  description: "Choose themes and switch between them.",
  setup(context) {
    context.themes.register({ identifier: "light", title: "Light", appearance: "light" });
    context.themes.register({ identifier: "dark", title: "Dark", appearance: "dark" });
    context.themes.register({ identifier: "dim", title: "Dim", appearance: "dark" });
    context.themes.register({ identifier: "midnight", title: "Midnight", appearance: "dark" });
    context.themes.register({ identifier: "paper", title: "Paper", appearance: "light" });
    context.themes.register({ identifier: "slate", title: "Slate", appearance: "light" });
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
