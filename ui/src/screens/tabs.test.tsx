import { expect, test } from "bun:test";
import { renderToStaticMarkup } from "react-dom/server";
import { HostProvider } from "../host/context";
import { createTransport } from "../host/double";
import { createHost } from "../host/host";
import { SurfaceTabs, tabAfter } from "./tabs";

test("arrow keys move to the neighbouring tab and wrap around the ends", () => {
  expect(tabAfter("ArrowRight", 0, 3)).toBe(1);
  expect(tabAfter("ArrowRight", 2, 3)).toBe(0);
  expect(tabAfter("ArrowLeft", 1, 3)).toBe(0);
  expect(tabAfter("ArrowLeft", 0, 3)).toBe(2);
});

test("home and end move to the first and the last tab", () => {
  expect(tabAfter("Home", 2, 4)).toBe(0);
  expect(tabAfter("End", 0, 4)).toBe(3);
});

test("other keys leave the tabs alone", () => {
  expect(tabAfter("Enter", 1, 3)).toBeNull();
  expect(tabAfter("ArrowDown", 1, 3)).toBeNull();
  expect(tabAfter("j", 1, 3)).toBeNull();
});

test("the tabs are a labelled tab list where only the selected tab takes focus", async () => {
  const host = createHost(createTransport());
  await host.start();
  const html = renderToStaticMarkup(
    <HostProvider host={host}>
      <SurfaceTabs surface={{ kind: "home", tab: "following" }} label="Home timeline" />
    </HostProvider>,
  );
  expect(html).toContain('role="tablist" aria-label="Home timeline"');
  expect(html).toMatch(/role="tab" aria-selected="false" tabindex="-1"[^>]*>For you</);
  expect(html).toMatch(/role="tab" aria-selected="true" tabindex="0"[^>]*>Following</);
  expect(html).not.toContain("aria-pressed");
});
