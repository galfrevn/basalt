import { expect, test } from "bun:test";
import { renderToStaticMarkup } from "react-dom/server";
import { HostProvider } from "../host/context";
import { createTransport } from "../host/double";
import { createHost } from "../host/host";
import { createPreview } from "../host/preview";
import { PostMedia } from "./media";

function renderPhoto(description: string | null): string {
  return renderToStaticMarkup(
    <HostProvider host={createHost(createPreview())}>
      <PostMedia
        media={[
          {
            kind: "photo",
            source: "https://example.com/photo",
            original: "https://example.com/original",
            width: 100,
            height: 50,
            description,
          },
        ]}
      />
    </HostProvider>,
  );
}

test("photos are keyboard reachable controls that keep their description in the name", () => {
  const markup = renderPhoto("A view");
  expect(markup).toContain("<button");
  expect(markup).toContain('aria-label="Open image, A view"');
});

test("a photo without a description is named only by what the control does", () => {
  expect(renderPhoto(null)).toContain('aria-label="Open image"');
});

test("a photo is requested from the transport at the length that covers its slot", () => {
  const transport = {
    ...createTransport(),
    image: (address: string, size: number) => `${address}#${size}`,
  };
  const markup = renderToStaticMarkup(
    <HostProvider host={createHost(transport)}>
      <PostMedia
        media={[
          {
            kind: "photo",
            source: "https://example.com/photo",
            original: "https://example.com/original",
            width: 1600,
            height: 900,
            description: null,
          },
        ]}
      />
    </HostProvider>,
  );
  expect(markup).toContain('src="https://example.com/original#600"');
  expect(markup).toContain('decoding="async"');
});
