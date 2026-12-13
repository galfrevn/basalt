import { expect, test } from "bun:test";
import { renderToStaticMarkup } from "react-dom/server";
import { HostProvider } from "../host/context";
import { createHost } from "../host/host";
import { createPreview } from "../host/preview";
import { BookmarksScreen } from "./bookmarks";

const bookmarks = { kind: "bookmarks" } as const;

async function opened() {
  const preview = createPreview();
  const host = createHost(preview);
  await host.start();
  await preview.open(bookmarks);
  host.navigation.select(bookmarks);
  return { host, preview };
}

function render(host: ReturnType<typeof createHost>) {
  return renderToStaticMarkup(
    <HostProvider host={host}>
      <BookmarksScreen surface={bookmarks} />
    </HostProvider>,
  );
}

test("the title bar says nothing about how many posts are saved while a page is still to come", async () => {
  const { host } = await opened();
  expect(host.snapshot.savedPosts).toBeNull();
  expect(render(host)).not.toContain("saved");
});

test("the title bar says how many posts are saved once the whole collection has arrived", async () => {
  const { host, preview } = await opened();
  for (let page = 0; page < 8 && host.snapshot.savedPosts === null; page++) {
    await preview.loadMore();
  }
  expect(host.snapshot.savedPosts).toBeNumber();
  expect(render(host)).toContain(`${host.snapshot.savedPosts} saved`);
});
