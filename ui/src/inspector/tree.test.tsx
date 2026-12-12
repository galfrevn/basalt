import { expect, test } from "bun:test";
import { renderToStaticMarkup } from "react-dom/server";

import { Tree } from "./tree";

test("nested json objects and arrays have accessible collapsible controls", () => {
  const markup = renderToStaticMarkup(<Tree value={{ nested: [1, "hello"] }} />);
  expect(markup.match(/<details/g)).toHaveLength(2);
  expect(markup).toContain("nested");
  expect(markup).toContain("hello");
});

test("expanded json retains commas between object and array members", () => {
  const value = { nested: [1, "hello"], active: true };
  const markup = renderToStaticMarkup(<Tree value={value} />);
  const text = markup.replace(/<[^>]+>/g, "").replaceAll("&quot;", '"');
  expect(JSON.parse(text)).toEqual(value);
});

test("json string tokens retain repeated spaces when rendered", () => {
  const markup = renderToStaticMarkup(<Tree value={{ text: "one  two" }} />);
  expect(markup).toContain('class="text-tone-green whitespace-pre-wrap">&quot;one  two&quot;');
});
