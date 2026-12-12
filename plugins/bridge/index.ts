import { definePlugin } from "@basalt/sdk";

export const bridge = definePlugin({
  identifier: "bridge",
  title: "Local bridge",
  description: "Read cached posts locally with agents and scripts.",
  setup(context) {
    context.bridge?.start();
  },
});
