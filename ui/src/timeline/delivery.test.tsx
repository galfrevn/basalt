import { expect, test } from "bun:test";
import type { Delivery, PostEntry } from "@basalt/sdk";
import { renderToStaticMarkup } from "react-dom/server";
import { HostProvider } from "../host/context";
import { createTransport, snapshot } from "../host/double";
import { createHost } from "../host/host";
import { Post } from "./post";

async function renderDraft(delivery: Delivery | null) {
  const first = snapshot.feed.entries[0];
  if (first?.kind !== "post") throw new Error("the double needs a first post");
  const draft: PostEntry = { ...first, identifier: "draft-1" };
  const connection = createTransport();
  const host = createHost(connection);
  await host.start();
  connection.emit({
    ...snapshot,
    outgoing: delivery === null ? [] : [{ target: "reply", entry: "draft-1", delivery }],
  });
  return renderToStaticMarkup(
    <HostProvider host={host}>
      <Post entry={draft} position={1} total={1} isSelected={false} />
    </HostProvider>,
  );
}

test("a reply still sending says so in place of its actions", async () => {
  const markup = await renderDraft("sending");
  expect(markup).toContain("Sending…");
  expect(markup).not.toContain('aria-label="Reply,');
});

test("a reply that was not sent says so and keeps no actions", async () => {
  const markup = await renderDraft("failed");
  expect(markup).toContain("Not sent");
  expect(markup).not.toContain('aria-label="Reply,');
});

test("a post that is not an outgoing reply keeps its actions", async () => {
  expect(await renderDraft(null)).toContain('aria-label="Reply,');
});
