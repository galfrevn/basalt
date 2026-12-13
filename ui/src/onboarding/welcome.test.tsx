import { plugins } from "@basalt/plugins";
import { expect, test } from "bun:test";
import { renderToStaticMarkup } from "react-dom/server";
import { HostProvider } from "@/host/context";
import { createHost } from "@/host/host";
import { createPreview } from "@/host/preview";
import { Welcome } from "./welcome";

async function markupOf() {
  const host = createHost(createPreview());
  await host.start();
  host.activate(plugins);
  return renderToStaticMarkup(
    <HostProvider host={host}>
      <Welcome />
    </HostProvider>,
  );
}

test("the first run opens on the first of its three steps", async () => {
  const markup = await markupOf();
  expect(markup).toContain("Step 1 of 3");
  expect(markup).toContain("Make it yours");
  expect(markup).toContain("Continue");
  expect(markup).toContain("Skip");
});

test("the first step offers the themes and the accents by name", async () => {
  const markup = await markupOf();
  for (const theme of ["Dark", "Dim", "Light", "Paper"]) expect(markup).toContain(theme);
  expect(markup).toContain("Accent");
});

test("there is nowhere to go back to from the first step", async () => {
  expect(await markupOf()).toContain("disabled");
});
