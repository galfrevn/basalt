import { definePlugin } from "@basalt/sdk";

export const search = definePlugin({
  identifier: "search",
  title: "Search",
  setup(context) {
    context.commands.register({
      identifier: "search.focus",
      title: "Search",
      group: "Go to",
      keys: ["/"],
      run: () => {
        document.documentElement.dataset.focusSearch = "";
        window.dispatchEvent(new CustomEvent("basalt:focus-search"));
        context.navigation.go("search");
      },
    });
  },
});
