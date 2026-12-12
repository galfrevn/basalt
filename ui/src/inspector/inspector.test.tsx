import { expect, test } from "bun:test";
import { renderToStaticMarkup } from "react-dom/server";
import { HostProvider } from "@/host/context";
import { createTransport, snapshot } from "@/host/double";
import { createHost } from "@/host/host";
import { Inspector } from "./inspector";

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
  expect(markup).toContain("sample");
});
