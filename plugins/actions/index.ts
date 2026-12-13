import { definePlugin, selectedPost, type PostIdentifier } from "@basalt/sdk";

export const actions = definePlugin({
  identifier: "actions",
  title: "Actions",
  description: "Like, repost, bookmark and reply to a post.",
  setup(context) {
    const onSelected = (act: (post: PostIdentifier) => unknown) => () => {
      const post = selectedPost(context);
      if (post) void act(post.identifier);
    };
    context.commands.register({
      identifier: "post.like",
      title: "Like or unlike",
      keys: ["l"],
      run: onSelected(context.actions.like),
    });
    context.commands.register({
      identifier: "post.reply",
      title: "Reply",
      keys: ["r"],
      run: onSelected(context.actions.compose),
    });
    context.commands.register({
      identifier: "post.repost",
      title: "Repost or undo repost",
      keys: ["shift+r"],
      run: onSelected(context.actions.repost),
    });
    context.commands.register({
      identifier: "post.bookmark",
      title: "Bookmark or remove bookmark",
      keys: ["b"],
      run: onSelected(context.actions.bookmark),
    });
  },
});
