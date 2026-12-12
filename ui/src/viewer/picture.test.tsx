import { expect, test } from "bun:test";
import { renderToStaticMarkup } from "react-dom/server";
import { Picture } from "./picture";

test("a photo is visible immediately without requiring a cross origin response", () => {
  const markup = renderToStaticMarkup(
    <Picture
      address="https://example.org/image"
      description="A quiet scene"
      width={1200}
      height={800}
      isZoomed={false}
      onZoom={() => {}}
    />,
  );
  expect(markup).toContain('src="https://example.org/image"');
  expect(markup).toContain('alt="A quiet scene"');
  expect(markup).toContain("bg-placeholder");
  expect(markup.toLowerCase()).not.toContain("crossorigin");
  expect(markup).not.toContain("opacity-0");
});
