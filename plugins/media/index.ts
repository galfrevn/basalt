import { definePlugin, selectedPost } from "@basalt/sdk";

export const media = definePlugin({
  identifier: "media",
  title: "Media",
  setup(context) {
    context.commands.register({
      identifier: "media.open",
      title: "Open media",
      keys: ["v"],
      run() {
        const post = selectedPost(context);
        if (post && post.media.length > 0) context.media.open(post.media, 0);
      },
    });
  },
});
