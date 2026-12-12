import { definePlugin } from "@basalt/sdk";

export const hover = definePlugin({
  identifier: "hover",
  title: "Hover cards",
  description: "Preview people and links when you point at them.",
  setup(context) {
    context.hover.start();
  },
});
