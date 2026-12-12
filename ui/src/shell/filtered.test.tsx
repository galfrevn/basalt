import { expect, test } from "bun:test";
import { renderToStaticMarkup } from "react-dom/server";
import { HostProvider } from "@/host/context";
import { createTransport } from "@/host/double";
import { createHost } from "@/host/host";
import { SavedQuietRules } from "./filtered";

test("saved quiet rules remain available when their posts are not loaded", () => {
  const host = createHost(createTransport());
  const markup = renderToStaticMarkup(
    <HostProvider host={host}>
      <SavedQuietRules hiddenPosts={["unloaded-post"]} mutedHandles={["unloaded-author"]} />
    </HostProvider>,
  );
  expect(markup).toContain("Hidden and muted");
  expect(markup).toContain("unloaded-post");
  expect(markup).toContain("unloaded-author");
  expect(markup).toContain("Undo");
  expect(markup).toContain("Unmute");
});
