import { expect, test } from "bun:test";
import { plugins } from "@basalt/plugins";
import { renderToStaticMarkup } from "react-dom/server";
import { HostProvider } from "../host/context";
import { createHost } from "../host/host";
import { createPreview } from "../host/preview";
import { NotificationTimeline } from "../timeline/notifications";
import { PostScreen } from "./post";
import { SearchScreen } from "./search";

test("a post conversation renders with its own surface selection", async () => {
  const surface = { kind: "post", identifier: "just-now" } as const;
  const preview = createPreview();
  const host = createHost(preview);
  await host.start();
  await preview.open(surface);
  host.navigation.open(surface);
  const html = renderToStaticMarkup(
    <HostProvider host={host}>
      <PostScreen surface={surface} />
    </HostProvider>,
  );
  expect(html).toContain('aria-label="Post"');
});

test("notifications render with their own surface selection", async () => {
  const surface = { kind: "notifications", tab: "all", mentions: { kind: "everyone" } } as const;
  const preview = createPreview();
  const host = createHost(preview);
  await host.start();
  await preview.open(surface);
  host.navigation.go("notifications");
  const html = renderToStaticMarkup(
    <HostProvider host={host}>
      <NotificationTimeline surface={surface} title="Notifications" empty={null} />
    </HostProvider>,
  );
  expect(html).toContain('aria-label="Notifications"');
});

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
  const media = second.post.media[0];
  const label =
    media?.kind !== "photo"
      ? `Open the post by ${second.post.author.name}`
      : media.description
        ? `Open image, ${media.description}`
        : "Open image";
  expect(html).toContain(`aria-label="${label}" aria-current="true"`);
  await host.commands.run("post.open");
  expect(host.navigation.current.stack.at(-1)).toEqual({
    kind: "post",
    identifier: second.post.identifier,
  });
});
