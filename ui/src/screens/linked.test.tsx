import { expect, test } from "bun:test";
import { plugins } from "@basalt/plugins";
import { renderToStaticMarkup } from "react-dom/server";
import { HostProvider } from "../host/context";
import { createHost } from "../host/host";
import { createPreview } from "../host/preview";
import { sampleArticle } from "../preview/article";
import { PostLink } from "../timeline/link";
import { LinkedScreen } from "./linked";

type PreviewHost = Awaited<ReturnType<typeof previewHost>>;

async function previewHost() {
  const host = createHost(createPreview());
  host.activate(plugins);
  await host.start();
  return host;
}

function settled(host: PreviewHost): Promise<void> {
  return new Promise((resolve) => {
    const subscription = host.links.subscribe((linked) => {
      if (linked?.status === "loading") return;
      subscription.dispose();
      resolve();
    });
  });
}

function render(host: PreviewHost) {
  return renderToStaticMarkup(
    <HostProvider host={host}>
      <LinkedScreen />
    </HostProvider>,
  );
}

test("a linked article reads in the reading column with its details and source", async () => {
  const host = await previewHost();
  const address = "https://example.org/essays/the-quiet-interface";
  const article = sampleArticle(address);
  host.links.read(address);
  expect(render(host)).toContain('role="status"');
  await settled(host);
  const html = render(host);
  expect(html).toContain("max-w-column");
  expect(html).toContain(article.title);
  expect(html).toContain(`${article.minutes} min read`);
  expect(html).toContain("Nov 28, 2026");
  expect(html).toContain("Copy as Markdown");
  expect(html).toContain("Open in browser");
  expect(html).toContain('decoding="async"');
  expect(html).toContain("aspect-ratio:1200 / 630");
});

test("a page that cannot be read offers to open it in the browser", async () => {
  const host = await previewHost();
  host.links.read("https://example.org/guides/migration");
  await settled(host);
  const html = render(host);
  expect(html).toContain('role="alert"');
  expect(html).toContain("The site could not be reached.");
  expect(html).toContain("Open in browser");
  expect(html).not.toContain("Copy as Markdown");
});

test("a post with a web link shows a card that reads it here while the plugin is on", async () => {
  const host = await previewHost();
  const post = host.snapshot.feed.entries
    .flatMap((entry) => (entry.kind === "post" ? [entry.post] : []))
    .find(
      (candidate) =>
        candidate.preview === null && candidate.text.some((fragment) => fragment.kind === "link"),
    );
  if (!post) throw new Error("missing linked post");
  const card = () =>
    renderToStaticMarkup(
      <HostProvider host={host}>
        <PostLink post={post} />
      </HostProvider>,
    );
  expect(card()).toContain("Read here");
  await host.plugins.setEnabled("links", false);
  expect(card()).toBe("");
});

test("a post with a preview keeps its card without the plugin but stops offering to read it", async () => {
  const host = await previewHost();
  const post = host.snapshot.feed.entries
    .flatMap((entry) => (entry.kind === "post" ? [entry.post] : []))
    .find((candidate) => candidate.preview !== null);
  if (!post?.preview) throw new Error("missing previewed post");
  const card = () =>
    renderToStaticMarkup(
      <HostProvider host={host}>
        <PostLink post={post} />
      </HostProvider>,
    );
  expect(card()).toContain("Read here");
  await host.plugins.setEnabled("links", false);
  expect(card()).toContain(post.preview.title);
  expect(card()).not.toContain("Read here");
});
