import { expect, test } from "bun:test";
import { renderToStaticMarkup } from "react-dom/server";
import { HostProvider } from "@/host/context";
import { createTransport, snapshot } from "@/host/double";
import { createHost } from "@/host/host";
import { Inspector } from "./inspector";

test("the inspector waits for the current route feed and its own selection", async () => {
  const connection = createTransport();
  const host = createHost(connection);
  await host.start();
  host.selection.set("first");
  const render = () =>
    renderToStaticMarkup(
      <HostProvider host={host}>
        <Inspector />
      </HostProvider>,
    );
  expect(render()).toContain("Copy JSON");

  host.navigation.go("search");
  expect(render()).toContain("Select a post to inspect");

  const surface = { kind: "search", query: "example", tab: "latest" } as const;
  host.navigation.select(surface);
  expect(render()).toContain("Select a post to inspect");
  connection.emit({ ...snapshot, surface });
  expect(render()).toContain("Select a post to inspect");
  host.selection.set("second");
  expect(render()).toContain("Copy JSON");

  host.navigation.go("home");
  expect(render()).toContain("Select a post to inspect");
  connection.emit(snapshot);
  expect(render()).toContain("Copy JSON");
});

test("a selected post that becomes filtered keeps its reason in the inspector", async () => {
  const entry = snapshot.feed.entries[0];
  if (!entry || entry.kind !== "post") throw new Error("Post unavailable");
  const connection = createTransport();
  const host = createHost(connection);
  await host.start();
  host.selection.set(entry.identifier);
  connection.emit({
    ...snapshot,
    feed: {
      ...snapshot.feed,
      entries: [],
      filtered: [{ entry, reason: { kind: "word", word: "sample", source: "reader" } }],
    },
  });
  const markup = renderToStaticMarkup(
    <HostProvider host={host}>
      <Inspector />
    </HostProvider>,
  );
  expect(markup).toContain("Filtered");
  expect(markup).toContain(">word</dd>");
});
