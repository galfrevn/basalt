import { definePlugin, isSameSurface, shownSurface, surfaceTabs, type Context } from "@basalt/sdk";

function step(context: Context, offset: number) {
  const shown = shownSurface(context.navigation.current);
  if (shown === null) return;
  const tabs = surfaceTabs(shown);
  const position = tabs.findIndex((tab) => isSameSurface(tab, shown));
  const target = tabs[position + offset];
  if (target) context.navigation.select(target);
}

export const tabs = definePlugin({
  identifier: "tabs",
  title: "Tabs",
  description: "Move between tabs with the keyboard.",
  setup(context) {
    context.commands.register({
      identifier: "tab.previous",
      title: "Previous tab",
      keys: ["<", "p"],
      run: () => step(context, -1),
    });
    context.commands.register({
      identifier: "tab.next",
      title: "Next tab",
      keys: [">", "n"],
      run: () => step(context, 1),
    });
  },
});
