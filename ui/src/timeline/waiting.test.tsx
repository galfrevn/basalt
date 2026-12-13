import { expect, test } from "bun:test";
import type { Delivery } from "@basalt/sdk";
import { renderToStaticMarkup } from "react-dom/server";
import { HostProvider } from "../host/context";
import { createTransport, snapshot } from "../host/double";
import { createHost } from "../host/host";
import { Post } from "./post";

async function renderLiked(delivery: Delivery) {
  const first = snapshot.feed.entries[0];
  if (first?.kind !== "post") throw new Error("the double needs a first post");
  const transport = createTransport();
  const host = createHost(transport);
  await host.start();
  transport.emit({
    ...snapshot,
    outgoing: [{ target: "action", post: first.post.identifier, kind: "like", delivery }],
  });
  return renderToStaticMarkup(
    <HostProvider host={host}>
      <Post entry={first} position={1} total={1} isSelected={false} />
    </HostProvider>,
  );
}

test("a like that waits out an outage says so beside the byline", async () => {
  const markup = await renderLiked("waiting");
  expect(markup).toContain("Like waiting");
  expect(markup).toContain('aria-label="Like,');
});

test("a like already on its way says nothing", async () => {
  expect(await renderLiked("sending")).not.toContain("Like waiting");
});
