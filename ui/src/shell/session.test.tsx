import { expect, test } from "bun:test";
import type { Session } from "@basalt/sdk";
import { renderToStaticMarkup } from "react-dom/server";
import { HostProvider } from "../host/context";
import { createHost } from "../host/host";
import { createPreview } from "../host/preview";
import { Shell } from "./shell";

async function renderShell(session: Session) {
  const host = createHost(createPreview(session));
  await host.start();
  return renderToStaticMarkup(
    <HostProvider host={host}>
      <Shell />
    </HostProvider>,
  );
}

test("a signed out reader gets the sign in screen and no title bar", async () => {
  const markup = await renderShell("signedOut");
  expect(markup).toContain("Your timeline, without the noise.");
  expect(markup).not.toContain("Sign in on the page below");
});

test("signing in keeps the status bar and frames where the site page appears", async () => {
  const markup = await renderShell("signingIn");
  expect(markup).toContain("Sign in on the page below");
  expect(markup).toContain("The site’s own sign-in page");
});

test("starting shows the reading frame with placeholder rows", async () => {
  const markup = await renderShell("starting");
  expect(markup).toContain("Opening your session");
  expect(markup).not.toContain("The site’s own sign-in page");
});
