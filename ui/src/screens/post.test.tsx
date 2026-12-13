import { expect, test } from "bun:test";
import { plugins } from "@basalt/plugins";
import { renderToStaticMarkup } from "react-dom/server";
import { HostProvider } from "../host/context";
import { createHost } from "../host/host";
import { createPreview } from "../host/preview";
import { PostScreen } from "./post";
import { Reader } from "./reader";

test("the article fills the panel with the reading page margins", async () => {
  const preview = createPreview();
  const host = createHost(preview);
  await host.start();
  await preview.open({ kind: "post", identifier: "just-now" });
  const posts = host.snapshot.thread;
  if (!posts) throw new Error("missing thread");
  const html = renderToStaticMarkup(
    <HostProvider host={host}>
      <Reader posts={posts} />
    </HostProvider>,
  );
  expect(html).toContain("px-space-12");
});

test("a post with an author thread offers an article reader", async () => {
  const preview = createPreview();
  const host = createHost(preview);
  host.activate(plugins);
  await host.start();
  const surface = { kind: "post", identifier: "just-now" } as const;
  await preview.open(surface);
  host.navigation.open(surface);
  const html = renderToStaticMarkup(
    <HostProvider host={host}>
      <PostScreen surface={surface} />
    </HostProvider>,
  );
  expect(html).toContain("Read as article");
  host.reader.toggle();
  expect(host.reader.isOpen).toBe(true);
  const posts = host.snapshot.thread;
  if (!posts) throw new Error("missing thread");
  const article = renderToStaticMarkup(
    <HostProvider host={host}>
      <Reader posts={posts} />
    </HostProvider>,
  );
  expect(article).toContain("Copy as Markdown");
  expect(article).toContain("Open in browser");
  await host.plugins.setEnabled("reader", false);
  const disabled = renderToStaticMarkup(
    <HostProvider host={host}>
      <PostScreen surface={surface} />
    </HostProvider>,
  );
  expect(disabled).not.toContain("Read as article");
});
