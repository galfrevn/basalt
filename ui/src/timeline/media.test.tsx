import { expect, test } from "bun:test";
import { renderToStaticMarkup } from "react-dom/server";
import { HostProvider } from "../host/context";
import { createHost } from "../host/host";
import { createPreview } from "../host/preview";
import { PostMedia } from "./media";

test("photos are keyboard reachable controls for opening media", () => {
  const markup = renderToStaticMarkup(
    <HostProvider host={createHost(createPreview())}>
      <PostMedia
        media={[
          {
            kind: "photo",
            source: "https://example.com/photo",
            original: "https://example.com/original",
            width: 100,
            height: 50,
            description: "A view",
          },
        ]}
      />
    </HostProvider>,
  );
  expect(markup).toContain("<button");
  expect(markup).toContain('aria-label="Open image"');
});
