import { expect, test } from "bun:test";
import { renderToStaticMarkup } from "react-dom/server";
import { HostProvider } from "../host/context";
import { createHost } from "../host/host";
import { createPreview } from "../host/preview";
import { NotificationsScreen } from "./notifications";

const everyone = {
  kind: "notifications",
  tab: "mentions",
  mentions: { kind: "everyone" },
} as const;

test("the mentions of one person name them in the title bar with a way back to all of them", async () => {
  const preview = createPreview();
  const host = createHost(preview);
  await host.start();
  await preview.open(everyone);
  const mentions = host.snapshot.feed.entries;
  const handle = mentions.find((entry) => entry.kind === "post")?.post.author.handle;
  expect(handle).toBeString();
  expect(mentions.length).toBeGreaterThan(1);
  const surface = {
    kind: "notifications",
    tab: "mentions",
    mentions: { kind: "author", handle: handle ?? "" },
  } as const;
  await preview.open(surface);
  host.navigation.select(surface);
  const html = renderToStaticMarkup(
    <HostProvider host={host}>
      <NotificationsScreen surface={surface} />
    </HostProvider>,
  );
  expect(html).toContain(`@${handle}`);
  expect(html).toContain("Mentions</button>");
  expect(html).toContain('aria-label="Notifications"');
  const shown = host.snapshot.feed.entries;
  expect(shown.length).toBeGreaterThan(0);
  expect(shown.length).toBeLessThan(mentions.length);
  expect(
    shown.every((entry) => entry.kind === "post" && entry.post.author.handle === handle),
  ).toBeTrue();
});

test("a person whose mentions are not loaded yet is offered more of them", async () => {
  const surface = {
    kind: "notifications",
    tab: "mentions",
    mentions: { kind: "author", handle: "nobodyhere" },
  } as const;
  const preview = createPreview();
  const host = createHost(preview);
  await host.start();
  await preview.open(surface);
  host.navigation.select(surface);
  const html = renderToStaticMarkup(
    <HostProvider host={host}>
      <NotificationsScreen surface={surface} />
    </HostProvider>,
  );
  expect(host.snapshot.feed.entries).toBeEmpty();
  expect(html).toContain("No mentions from @nobodyhere");
  expect(html).toContain("Load more mentions");
});

test("leaving the mentions of one person asks for all of them again", async () => {
  const preview = createPreview();
  const host = createHost(preview);
  await host.start();
  await preview.open(everyone);
  const handle = host.snapshot.feed.entries.find((entry) => entry.kind === "post")?.post.author
    .handle;
  const surface = {
    kind: "notifications",
    tab: "mentions",
    mentions: { kind: "author", handle: handle ?? "" },
  } as const;
  host.navigation.select(surface);
  host.navigation.select(everyone);
  expect(host.navigation.current.surface).toEqual(everyone);
});
