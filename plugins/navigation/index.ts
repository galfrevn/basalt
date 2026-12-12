import { definePlugin, selectedPost, shownSurface } from "@basalt/sdk";

export const navigation = definePlugin({
  identifier: "navigation",
  title: "Navigation",
  description: "Move through posts and open them.",
  isRequired: true,
  setup(context) {
    context.commands.register({
      identifier: "panel.settings",
      title: "Show settings",
      group: "View",
      keys: ["mod+,"],
      run: () => context.panels.toggle("settings"),
    });
    context.commands.register({
      identifier: "selection.next",
      title: "Next post",
      keys: ["j"],
      run: () => context.selection.move(1),
    });
    context.commands.register({
      identifier: "selection.previous",
      title: "Previous post",
      keys: ["k"],
      run: () => context.selection.move(-1),
    });
    context.commands.register({
      identifier: "post.open",
      title: "Open post",
      keys: ["Enter"],
      run: () => {
        const post = selectedPost(context);
        if (!post) return;
        const surface = shownSurface(context.navigation.current);
        if (surface?.kind === "post" && surface.identifier === post.identifier)
          return context.feed.browse(post.identifier);
        context.navigation.open({ kind: "post", identifier: post.identifier });
      },
    });
    context.commands.register({
      identifier: "post.browse",
      title: "Open post in browser",
      keys: ["o"],
      run: () => {
        const post = selectedPost(context);
        return post ? context.feed.browse(post.identifier) : undefined;
      },
    });
    context.commands.register({
      identifier: "feed.pageDown",
      title: "Page down",
      keys: ["space"],
      run: () => context.feed.page("down"),
    });
    context.commands.register({
      identifier: "feed.pageUp",
      title: "Page up",
      keys: ["shift+space"],
      run: () => context.feed.page("up"),
    });
    context.commands.register({
      identifier: "feed.toBottom",
      title: "Go to the end",
      keys: ["shift+g"],
      run: () => context.feed.toBottom(),
    });
    context.commands.register({
      identifier: "feed.toTop",
      title: "Go to the newest posts",
      keys: [".", "g g"],
      run: () => context.feed.toTop(),
    });
    context.commands.register({
      identifier: "feed.newest",
      title: "Return to newest home posts",
      keys: ["u"],
      run: () => {
        if (
          context.navigation.current.destination === "home" &&
          context.navigation.current.stack.length === 0
        )
          context.feed.toTop();
      },
    });
  },
});
