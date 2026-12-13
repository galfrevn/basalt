import { expect, test } from "bun:test";
import { renderToStaticMarkup } from "react-dom/server";
import { HostProvider } from "@/host/context";
import { createTransport } from "@/host/double";
import { createHost } from "@/host/host";
import { SavedHiddenPosts } from "./filtered";

test("posts hidden by the reader remain available when they are not loaded", () => {
  const host = createHost(createTransport());
  const markup = renderToStaticMarkup(
    <HostProvider host={host}>
      <SavedHiddenPosts hiddenPosts={["unloaded-post"]} />
    </HostProvider>,
  );
  expect(markup).toContain("Hidden by you");
  expect(markup).toContain("unloaded-post");
  expect(markup).toContain("Undo");
});
