import { definePlugin } from "@basalt/sdk";

export const media = definePlugin({
  identifier: "media",
  title: "Media",
  setup(context) {
    context.commands.register({
      identifier: "media.open",
      title: "Open media",
      keys: ["v"],
      run() {
        const entry = context.snapshot.feed.entries.find(
          (candidate) => candidate.identifier === context.selection.current,
        );
        if (entry?.kind === "post" && entry.post.media.length > 0)
          context.media.open(entry.post.media, 0);
      },
    });
  },
});
