import { definePlugin } from "@basalt/sdk";

export const layout = definePlugin({
  identifier: "layout",
  title: "Layout",
  description: "Change the sidebar and context panel.",
  setup(context) {
    context.commands.register({
      identifier: "layout.sidebar",
      title: "Collapse or expand the sidebar",
      group: "View",
      keys: ["["],
      run: () =>
        context.layout.update({
          isSidebarCollapsed: !context.snapshot.preferences.layout.isSidebarCollapsed,
        }),
    });
    context.commands.register({
      identifier: "layout.context",
      title: "Show or hide the context panel",
      group: "View",
      keys: ["]"],
      run: () =>
        context.layout.update({
          isContextOpen: !context.snapshot.preferences.layout.isContextOpen,
        }),
    });
  },
});
