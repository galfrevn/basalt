import { expect, test } from "bun:test";
import { renderToStaticMarkup } from "react-dom/server";
import { HostProvider } from "../host/context";
import { createHost } from "../host/host";
import { createPreview } from "../host/preview";
import { PostText } from "./text";

function renderText(text: string): string {
  const host = createHost(createPreview());
  return renderToStaticMarkup(
    <HostProvider host={host}>
      <PostText fragments={[{ kind: "text", text }]} />
    </HostProvider>,
  );
}

test("short post text does not show an expansion button", () => {
  expect(renderText("A short post")).not.toContain("Show more");
});

test("long post text offers an accessible expansion button", () => {
  const html = renderText("long ".repeat(150));
  expect(html).toContain("Show more");
  expect(html).toContain('aria-expanded="false"');
  expect(html).toContain("line-clamp");
});

test("many short lines offer an expansion button", () => {
  expect(renderText("one\ntwo\nthree\nfour\nfive\nsix\nseven\neight\nnine")).toContain("Show more");
});
