import { definePlugin } from "@basalt/sdk";

export const appearance = definePlugin({
  identifier: "appearance",
  title: "Appearance",
  activate: (host) => [
    host.themes.register({ identifier: "light", title: "Light", appearance: "light" }),
    host.themes.register({ identifier: "dark", title: "Dark", appearance: "dark" }),
    host.commands.register({
      identifier: "theme.toggle",
      title: "Switch theme",
      keys: ["t"],
      run: (current) =>
        current.themes.apply(current.snapshot.preferences.theme === "dark" ? "light" : "dark"),
    }),
  ],
});
