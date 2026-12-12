import { expect, test } from "bun:test";
import { renderToStaticMarkup } from "react-dom/server";
import { LazyTooltip } from "./tooltip";

test("a tooltip nobody has pointed at or focused renders only its trigger", () => {
  const markup = renderToStaticMarkup(
    <LazyTooltip content="Open in browser">
      <button type="button" aria-label="Open in browser" />
    </LazyTooltip>,
  );
  expect(markup).toBe(
    '<span class="contents"><button type="button" aria-label="Open in browser"></button></span>',
  );
});
