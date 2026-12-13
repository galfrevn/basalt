import {
  definePlugin,
  feedOf,
  selectedPost,
  shownSurface,
  type Context,
  type ExportFormat,
} from "@basalt/sdk";

async function copyPost(context: Context, format: ExportFormat) {
  const post = selectedPost(context);
  if (post) await context.share.copy(context.share.export([post.identifier], format));
}

export const share = definePlugin({
  identifier: "share",
  title: "Share",
  description: "Copy a post's link, its text or its data.",
  setup(context) {
    context.commands.register({
      identifier: "share.link",
      title: "Copy link",
      keys: ["c"],
      run: async () => {
        const post = selectedPost(context);
        if (post) await context.share.copy(post.permalink);
      },
    });
    context.commands.register({
      identifier: "share.markdown",
      title: "Copy as Markdown",
      keys: ["shift+c"],
      run: () => copyPost(context, "markdown"),
    });
    context.commands.register({
      identifier: "share.json",
      title: "Copy as JSON",
      keys: ["mod+shift+c"],
      run: () => copyPost(context, "json"),
    });
    context.commands.register({
      identifier: "share.conversation",
      title: "Copy conversation as Markdown",
      run: async () => {
        const shown = shownSurface(context.navigation.current);
        if (shown?.kind !== "post") return;
        const identifiers = (feedOf(context.snapshot, shown)?.entries ?? []).flatMap((entry) =>
          entry.kind === "post" ? [entry.post.identifier] : [],
        );
        if (identifiers.length)
          await context.share.copy(context.share.export(identifiers, "markdown"));
      },
    });
  },
});
