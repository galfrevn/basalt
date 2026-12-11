import { definePlugin } from "@basalt/sdk";

export const panels = definePlugin({
  identifier: "panels",
  title: "Panels",
  activate: (host) => [
    host.commands.register({
      identifier: "panel.filtered",
      title: "Show filtered posts",
      keys: ["f"],
      run: (current) => current.panels.toggle("filtered"),
    }),
    host.commands.register({
      identifier: "panel.shortcuts",
      title: "Show shortcuts",
      keys: ["?"],
      run: (current) => current.panels.toggle("shortcuts"),
    }),
  ],
});
