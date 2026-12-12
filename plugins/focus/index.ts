import { definePlugin } from "@basalt/sdk";

export const focus = definePlugin({
  identifier: "focus",
  title: "Focus mode",
  description: "Read with fewer distractions.",
  setup(context) {
    context.commands.register({
      identifier: "focus.toggle",
      title: "Focus mode",
      group: "View",
      keys: ["z"],
      run: () => {
        const isFocusMode = !context.snapshot.preferences.layout.isFocusMode;
        return context.layout.update(
          isFocusMode ? { isFocusMode, isContextOpen: false } : { isFocusMode },
        );
      },
    });
  },
});
