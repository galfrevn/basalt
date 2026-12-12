import {
  definePlugin,
  feedOf,
  shownSurface,
  type Context,
  type Entry,
  type Line,
  type PostEntry,
} from "@basalt/sdk";

type Row = PostEntry & { line: Line };

function isRow(entry: Entry | undefined): entry is Entry & Row {
  return entry?.kind === "post" && entry.line !== null;
}

function selected(context: Context): { row: Row; below: Entry | undefined } | undefined {
  const entries = feedOf(context.snapshot, shownSurface(context.navigation.current))?.entries ?? [];
  const position = entries.findIndex((entry) => entry.identifier === context.selection.current);
  const row = entries[position];
  return isRow(row) ? { row, below: entries[position + 1] } : undefined;
}

export const conversation = definePlugin({
  identifier: "conversation",
  title: "Conversation",
  description: "Nest replies under the post they answer and fold their branches.",
  setup(context) {
    context.commands.register({
      identifier: "conversation.fold",
      title: "Hide replies",
      keys: ["h", "left"],
      run: () => {
        const row = selected(context)?.row;
        if (!row) return;
        if (row.line.replies > 0 && !row.line.isFocal && !row.line.isCollapsed)
          return context.conversation.setCollapsed(row.post.identifier, true);
        if (row.line.parent !== null) context.selection.set(row.line.parent);
      },
    });
    context.commands.register({
      identifier: "conversation.unfold",
      title: "Show replies",
      keys: ["right"],
      run: () => {
        const { row, below } = selected(context) ?? {};
        if (!row) return;
        if (row.line.isCollapsed)
          return context.conversation.setCollapsed(row.post.identifier, false);
        if (isRow(below) && below.line.parent === row.identifier)
          context.selection.set(below.identifier);
        else if (row.line.hasMore)
          context.navigation.open({ kind: "post", identifier: row.post.identifier });
      },
    });
    context.commands.register({
      identifier: "conversation.parent",
      title: "Go to parent post",
      keys: ["shift+p"],
      run: () => {
        const parent = selected(context)?.row.line.parent;
        if (parent) context.selection.set(parent);
      },
    });
  },
});
