import { expect, test } from "bun:test";
import { plugins } from "@basalt/plugins";
import { renderToStaticMarkup } from "react-dom/server";
import { HostProvider } from "../host/context";
import { createHost } from "../host/host";
import { createPreview } from "../host/preview";
import { PostScreen } from "./post";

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
  const article = renderToStaticMarkup(
    <HostProvider host={host}>
      <PostScreen surface={surface} />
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
