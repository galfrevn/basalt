import { definePlugin } from "@basalt/sdk";

export const links = definePlugin({
  identifier: "links",
  title: "Links",
  description: "Read a post's linked article inside the app.",
  setup(context) {
    context.commands.register({
      identifier: "links.toggle",
      title: "Read link here",
      keys: ["shift+o"],
      run: () => context.links.toggle(),
    });
    context.commands.register({
      identifier: "links.copy",
      title: "Copy linked article as Markdown",
      run: () => context.links.copy(),
    });
  },
});
