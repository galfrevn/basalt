import { expect, test } from "bun:test";
import { createRef } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { HostProvider } from "../host/context";
import { createTransport } from "../host/double";
import { createHost } from "../host/host";
import { Picture } from "./picture";

function render(transport = createTransport()): string {
  return renderToStaticMarkup(
    <HostProvider host={createHost(transport)}>
      <Picture
        ref={createRef<HTMLImageElement>()}
        address="https://example.org/image"
        size={1200}
        description="A quiet scene"
        width={1200}
        height={800}
        isZoomed={false}
        onZoom={() => {}}
      />
    </HostProvider>,
  );
}

test("a photo is visible immediately without requiring a cross origin response", () => {
  const markup = render();
  expect(markup).toContain('src="https://example.org/image"');
  expect(markup).toContain('alt="A quiet scene"');
  expect(markup).toContain("bg-placeholder");
  expect(markup).toContain('decoding="async"');
  expect(markup.toLowerCase()).not.toContain("crossorigin");
  expect(markup).not.toContain("opacity-0");
});

test("the viewer requests the photo at its full size", () => {
  const transport = {
    ...createTransport(),
    image: (address: string, size: number) => `${address}#${size}`,
  };
  expect(render(transport)).toContain('src="https://example.org/image#1200"');
});
