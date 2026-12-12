import { definePlugin } from "@basalt/sdk";

export const digest = definePlugin({
  identifier: "digest",
  title: "What I missed",
  description: "Catch up on the Home posts that arrived since your last visit.",
  setup(context) {
    context.commands.register({
      identifier: "digest.open",
      title: "What I missed",
      keys: ["g m"],
      run: () => context.navigation.go("digest"),
    });
    context.commands.register({
      identifier: "digest.seen",
      title: "Mark everything on Home as seen",
      run: () => context.digest.markSeen(),
    });
  },
});
