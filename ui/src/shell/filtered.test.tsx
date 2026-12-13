import type { Filtered as FilteredPost } from "@basalt/sdk";
import * as DialogPrimitive from "@radix-ui/react-dialog";
import { expect, test } from "bun:test";
import { renderToStaticMarkup } from "react-dom/server";
import { HostProvider } from "@/host/context";
import { createTransport, snapshot } from "@/host/double";
import { createHost } from "@/host/host";
import { FilteredPosts } from "./filtered";

function entry() {
  const first = snapshot.feed.entries[0];
  if (!first || first.kind !== "post") throw new Error("Post unavailable");
  return first;
}

async function open(filtered: FilteredPost[], hiddenPosts: string[] = []) {
  const transport = createTransport();
  const host = createHost(transport);
  await host.start();
  transport.emit({
    ...snapshot,
    preferences: { ...snapshot.preferences, hiddenPosts },
    feed: { ...snapshot.feed, filtered },
  });
  return renderToStaticMarkup(
    <HostProvider host={host}>
      <DialogPrimitive.Root open>
        <FilteredPosts />
      </DialogPrimitive.Root>
    </HostProvider>,
  );
}

test("every reason that hid a post becomes a chip with its count beside an All chip", async () => {
  const markup = await open([
    { entry: entry(), reason: { kind: "promoted" } },
    { entry: { ...entry(), identifier: "second" }, reason: { kind: "promoted" } },
    {
      entry: { ...entry(), identifier: "third" },
      reason: { kind: "word", word: "airdrop", source: "basalt" },
    },
  ]);
  expect(markup).toContain("3 posts filtered");
  expect(markup).toContain("All");
  expect(markup).toContain("Ads");
  expect(markup).toContain("Words");
  expect(markup).not.toContain("Engagement bait");
});

test("a hidden post names the phrase and the list that hid it", async () => {
  const markup = await open([{ entry: entry(), reason: { kind: "bait", phrase: "like if you" } }]);
  expect(markup).toContain("“like if you” from the engagement bait list");
});

test("posts hidden by the reader remain available when they are not loaded", async () => {
  const markup = await open([], ["unloaded-post"]);
  expect(markup).toContain("unloaded-post");
  expect(markup).toContain("Undo");
});

test("nothing filtered says so", async () => {
  const markup = await open([]);
  expect(markup).toContain("Nothing filtered yet");
});
