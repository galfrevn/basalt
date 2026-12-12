import { expect, test } from "bun:test";
import { plugins } from "@basalt/plugins";
import { renderToStaticMarkup } from "react-dom/server";
import { HostProvider } from "../host/context";
import { createHost } from "../host/host";
import { createPreview } from "../host/preview";
import { SearchScreen } from "./search";

test("media selection moves by tile, marks it, and opens the selected post", async () => {
  const surface = { kind: "search", query: "calm", tab: "media" } as const;
  const preview = createPreview();
  const host = createHost(preview);
  host.activate(plugins);
  await host.start();
  await preview.open(surface);
  host.navigation.select(surface);
  const entries = host.snapshot.feed.entries;
  const second = entries[1];
  expect(second?.kind).toBe("post");
  if (!second || second.kind !== "post") throw new Error("a second media post is required");
  await host.commands.run("selection.next");
  await host.commands.run("selection.next");
  await host.commands.run("selection.previous");
  await host.commands.run("selection.next");
  expect(host.selection.current).toBe(second.identifier);
  const html = renderToStaticMarkup(
    <HostProvider host={host}>
      <SearchScreen surface={surface} />
    </HostProvider>,
  );
  expect(html).toContain(
    `aria-label="Open the post by ${second.post.author.name}" aria-current="true"`,
  );
  await host.commands.run("post.open");
  expect(host.navigation.current.stack.at(-1)).toEqual({
    kind: "post",
    identifier: second.post.identifier,
  });
});
