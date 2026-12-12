import { expect, test } from "bun:test";
import { renderToStaticMarkup } from "react-dom/server";
import { HostProvider } from "@/host/context";
import { createHost } from "@/host/host";
import { createPreview } from "@/host/preview";
import { ListScreen } from "./list";
import { ListsScreen } from "./lists";

test("a list screen hides the header of a different list", async () => {
  const transport = createPreview();
  const host = createHost(transport);
  await host.start();
  await transport.open({ kind: "list", identifier: "first" });
  const matching = renderToStaticMarkup(
    <HostProvider host={host}>
      <ListScreen surface={{ kind: "list", identifier: "first" }} />
    </HostProvider>,
  );
  const other = renderToStaticMarkup(
    <HostProvider host={host}>
      <ListScreen surface={{ kind: "list", identifier: "other" }} />
    </HostProvider>,
  );
  expect(matching).not.toContain('aria-label="Loading list"');
  expect(other).toContain('aria-label="Loading list"');
});

test("a selected list row is focusable and exposes its selected state", async () => {
  const transport = createPreview();
  const host = createHost(transport);
  await host.start();
  await transport.open({ kind: "lists" });
  host.navigation.go("lists");
  const entry = host.snapshot.feed.entries[0];
  if (!entry) throw new Error("expected a list entry");
  host.selection.set(entry.identifier);
  const markup = renderToStaticMarkup(
    <HostProvider host={host}>
      <ListsScreen surface={{ kind: "lists" }} />
    </HostProvider>,
  );
  expect(markup).toContain('data-selected="true"');
  expect(markup).toContain('aria-current="true"');
  expect(markup).toContain('tabindex="0"');
});
