import { definePlugin } from "@basalt/sdk";

export const panels = definePlugin({
  identifier: "panels",
  title: "Panels",
  description: "Open settings, shortcuts and filtered posts.",
  setup(context) {
    context.commands.register({
      identifier: "panel.filtered",
      title: "Show filtered posts",
      group: "View",
      keys: ["f"],
      run: () => context.panels.toggle("filtered"),
    });
    context.commands.register({
      identifier: "panel.shortcuts",
      title: "Show shortcuts",
      group: "View",
      keys: ["?"],
      run: () => context.panels.toggle("shortcuts"),
    });
    context.commands.register({
      identifier: "panel.settings",
      title: "Show settings",
      group: "View",
      keys: ["mod+,"],
      run: () => context.panels.toggle("settings"),
    });
  },
});
