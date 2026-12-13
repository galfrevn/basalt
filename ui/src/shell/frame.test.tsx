import { expect, test } from "bun:test";
import { renderToStaticMarkup } from "react-dom/server";
import { HostProvider } from "../host/context";
import { createHost } from "../host/host";
import { createPreview } from "../host/preview";
import { Frame } from "./frame";

async function renderFrame(isFocusMode: boolean) {
  const host = createHost(createPreview());
  await host.start();
  await host.layout.update({ isFocusMode });
  return renderToStaticMarkup(
    <HostProvider host={host}>
      <Frame />
    </HostProvider>,
  );
}

test("the focus hint status region exists before focus mode so its hint is announced", async () => {
  const markup = await renderFrame(false);
  expect(markup).toContain('<div role="status"></div>');
  expect(markup).not.toContain("Esc to leave");
});

test("entering focus mode puts the hint inside the status region", async () => {
  const markup = await renderFrame(true);
  const status = markup.slice(markup.indexOf('<div role="status">'));
  expect(status).toContain("focus-hint");
  expect(status).toContain("Focus");
  expect(status).toContain("Esc");
  expect(status).toContain("to leave");
});
