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

test("a reply still sending says so beside its byline and dims its actions", async () => {
  const markup = await renderDraft("sending");
  expect(markup).toContain("Sending");
  expect(markup).toContain("opacity-dimmed");
});

test("a reply that was not sent says so beside its byline", async () => {
  const markup = await renderDraft("failed");
  expect(markup).toContain("Not sent");
  expect(markup).toContain("text-danger");
});

test("a post that is not an outgoing reply keeps its actions at full strength", async () => {
  const markup = await renderDraft(null);
  expect(markup).toContain('aria-label="Reply,');
  expect(markup).not.toContain("opacity-dimmed");
});
