import { expect, test } from "bun:test";
import type { CaughtUp as Boundary } from "@basalt/sdk";
import { renderToStaticMarkup } from "react-dom/server";
import { HostProvider } from "../host/context";
import { createTransport, snapshot } from "../host/double";
import { createHost } from "../host/host";
import { Post } from "../timeline/post";

function boundary(entry: string): Boundary {
  return {
    tab: "following",
    entry,
    since: new Date(Date.now() - 20 * 60 * 60 * 1000).toISOString(),
    counters: { readingMinutes: 134, postsRead: 186, filtered: 67, saved: 9 },
  };
}

async function renderBoundary(marked: string) {
  const first = snapshot.feed.entries[0];
  if (first?.kind !== "post") throw new Error("the double needs a first post");
  const connection = createTransport();
  const host = createHost(connection);
  await host.start();
  connection.emit({
    ...snapshot,
    surface: { kind: "home", tab: "following" },
    caughtUp: boundary(marked),
  });
  return renderToStaticMarkup(
    <HostProvider host={host}>
      <Post entry={first} position={1} total={1} isSelected={false} />
    </HostProvider>,
  );
}

test("the post where the visit boundary falls carries the caught up card", async () => {
  const first = snapshot.feed.entries[0];
  if (!first) throw new Error("the double needs a first entry");
  const markup = await renderBoundary(first.identifier);
  expect(markup).toContain("You are caught up on Following");
  expect(markup).toContain("Everything from the people you follow since");
  expect(markup).toContain("2h 14m");
  expect(markup).toContain("reading today");
  expect(markup).toContain("186");
  expect(markup).toContain("posts read");
  expect(markup).toContain("67");
  expect(markup).toContain("filtered for you");
  expect(markup).toContain("Close Basalt for now");
  expect(markup).toContain("Keep reading");
  expect(markup).toContain("Older posts");
});

test("every other post carries no card", async () => {
  expect(await renderBoundary("another-entry")).not.toContain("You are caught up");
});
