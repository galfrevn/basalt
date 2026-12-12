import { expect, test } from "bun:test";
import { renderToStaticMarkup } from "react-dom/server";
import { HostProvider } from "../host/context";
import { createHost } from "../host/host";
import { createPreview } from "../host/preview";
import {
  Fragments,
  isOverflowing,
  isHiddenLink,
  measureText,
  PostText,
  restorePostPosition,
} from "./text";

function renderText(text: string): string {
  const host = createHost(createPreview());
  return renderToStaticMarkup(
    <HostProvider host={host}>
      <PostText identifier="post" fragments={[{ kind: "text", text }]} />
    </HostProvider>,
  );
}

test("article links show their expanded destination", () => {
  const host = createHost(createPreview());
  const html = renderToStaticMarkup(
    <HostProvider host={host}>
      <Fragments
        isLinkExpanded
        fragments={[{ kind: "link", label: "short…", target: "https://example.test/full" }]}
      />
    </HostProvider>,
  );
  expect(html).toContain(">https://example.test/full</a>");
  expect(html).not.toContain("short…");
});

test("short post text does not show an expansion button", () => {
  expect(renderText("A short post")).not.toContain("Show more");
});

test("text remains clamped until its actual overflow is measured", () => {
  expect(renderText("long ".repeat(150))).toContain("line-clamp");
});

test("overflow depends on actual content and clamped heights", () => {
  expect(isOverflowing(161, 160)).toBe(true);
  expect(isOverflowing(160, 160)).toBe(false);
  expect(isOverflowing(120, 160)).toBe(false);
});

test("only links below the clamp cause focus expansion", () => {
  expect(isHiddenLink(161, 160)).toBe(true);
  expect(isHiddenLink(160, 160)).toBe(false);
});

test("a remounted post reuses its width measurement but a different width is measured", () => {
  let reads = 0;
  const element = {
    clientWidth: 320,
    clientHeight: 160,
    get scrollHeight() {
      reads += 1;
      return 200;
    },
  };
  expect(measureText("cache-test", "content", "font", element)).toBe(true);
  expect(measureText("cache-test", "content", "font", element)).toBe(true);
  expect(reads).toBe(1);
  element.clientWidth = 640;
  expect(measureText("cache-test", "content", "font", element)).toBe(true);
  expect(reads).toBe(2);
});

test("collapsing scrolls a post above the viewport into view without animation", () => {
  const calls: ScrollIntoViewOptions[] = [];
  const post = {
    getBoundingClientRect: () => ({ top: -20 }),
    scrollIntoView: (options: ScrollIntoViewOptions) => calls.push(options),
  };
  restorePostPosition(post);
  expect(calls).toEqual([{ block: "start", behavior: "instant" }]);
});

test("collapsing a visible post does not scroll", () => {
  const calls: ScrollIntoViewOptions[] = [];
  const post = {
    getBoundingClientRect: () => ({ top: 0 }),
    scrollIntoView: (options: ScrollIntoViewOptions) => calls.push(options),
  };
  restorePostPosition(post);
  expect(calls).toEqual([]);
});
