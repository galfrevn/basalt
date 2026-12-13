import {
  definePlugin,
  destinationOf,
  isBrowsable,
  isSameSurface,
  shownSurface,
  type Arrangement,
  type Context,
  type Surface,
} from "@basalt/sdk";

const arrangements: readonly { arrangement: Arrangement; title: string }[] = [
  { arrangement: "single", title: "Single column layout" },
  { arrangement: "split", title: "Reading pane layout" },
  { arrangement: "columns", title: "Columns layout" },
];

const mostColumns = 3;
const fewestColumns = 2;

function focus(context: Context, column: Surface) {
  context.navigation.go(destinationOf(column), column);
}

function focusedColumn(context: Context): number {
  const { arrangement, columns } = context.snapshot.preferences.layout;
  if (arrangement !== "columns") return -1;
  return columns.findIndex((column) => isSameSurface(column, context.navigation.current.surface));
}

async function addColumn(context: Context) {
  const shown = shownSurface(context.navigation.current);
  if (!isBrowsable(shown)) return;
  const { columns } = context.snapshot.preferences.layout;
  const isColumn = columns.some((column) => isSameSurface(column, shown));
  const kept = columns.length < mostColumns ? columns : columns.slice(0, mostColumns - 1);
  await context.layout.update({
    arrangement: "columns",
    columns: isColumn ? columns : [...kept, shown],
  });
  focus(context, shown);
}

async function removeColumn(context: Context) {
  const position = focusedColumn(context);
  const { columns } = context.snapshot.preferences.layout;
  if (position < 0 || columns.length <= fewestColumns) return;
  const remaining = columns.filter((_, index) => index !== position);
  await context.layout.update({ columns: remaining });
  const next = remaining[Math.max(0, position - 1)];
  if (next) focus(context, next);
}

export const layout = definePlugin({
  identifier: "layout",
  title: "Layout",
  description: "Change the sidebar, the context panel and how screens are arranged.",
  setup(context) {
    context.commands.register({
      identifier: "layout.sidebar",
      title: "Collapse or expand the sidebar",
      group: "View",
      keys: ["["],
      run: () =>
        context.layout.update({
          isSidebarCollapsed: !context.snapshot.preferences.layout.isSidebarCollapsed,
        }),
    });
    context.commands.register({
      identifier: "layout.context",
      title: "Show or hide the context panel",
      group: "View",
      keys: ["]"],
      run: () =>
        context.layout.update({
          isContextOpen: !context.snapshot.preferences.layout.isContextOpen,
        }),
    });
    for (const { arrangement, title } of arrangements) {
      context.commands.register({
        identifier: `layout.${arrangement}`,
        title,
        group: "View",
        run: () => context.layout.update({ arrangement }),
      });
    }
    for (let position = 0; position < mostColumns; position++) {
      context.commands.register({
        identifier: `column.${position + 1}`,
        title: `Focus column ${position + 1}`,
        group: "Columns",
        keys: [`ctrl+${position + 1}`],
        run: () => {
          const { arrangement, columns } = context.snapshot.preferences.layout;
          const column = columns[position];
          if (arrangement === "columns" && column) focus(context, column);
        },
      });
    }
    context.commands.register({
      identifier: "column.add",
      title: "Add this screen as a column",
      group: "Columns",
      isAvailable: () => isBrowsable(shownSurface(context.navigation.current)),
      run: () => addColumn(context),
    });
    context.commands.register({
      identifier: "column.remove",
      title: "Remove the focused column",
      group: "Columns",
      run: () => removeColumn(context),
    });
  },
});
