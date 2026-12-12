import { definePlugin, selectedPost } from "@basalt/sdk";

export const quiet = definePlugin({
  identifier: "quiet",
  title: "Quiet",
  description: "Hide posts and mute authors locally.",
  setup(context) {
    context.commands.register({
      identifier: "quiet.hide",
      title: "Hide selected post",
      group: "Filter",
      keys: ["x"],
      run: () => {
        const post = selectedPost(context);
        return post ? context.filter.setHidden(post.identifier, true) : undefined;
      },
    });
    context.commands.register({
      identifier: "quiet.mute",
      title: "Mute selected author",
      group: "Filter",
      keys: ["m"],
      run: () => {
        const post = selectedPost(context);
        return post ? context.filter.setMuted(post.author.handle, true) : undefined;
      },
    });
  },
});
