import { expect, test } from "bun:test";
import { renderToStaticMarkup } from "react-dom/server";
import { HostProvider } from "@/host/context";
import { createHost } from "@/host/host";
import { createPreview } from "@/host/preview";
import { paneDelay } from "@/host/live";
import { Frame } from "./frame";
import { ScreenTitle, TitleBarActive, TitleBarAside } from "./titlebar";

const settle = (milliseconds: number) =>
  new Promise((resolve) => setTimeout(resolve, milliseconds));

async function splitHost() {
  const host = createHost(createPreview());
  await host.start();
  await host.layout.update({ arrangement: "split" });
  host.selection.move(1);
  await settle(paneDelay * 2);
  return host;
}

test("a post read in the pane takes the title bar from the feed beside it", async () => {
  const host = await splitHost();
  const beside = renderToStaticMarkup(
    <HostProvider host={host}>
      <Frame />
    </HostProvider>,
  );
  expect(beside).toContain("For you");
  host.navigation.open({ kind: "post", identifier: host.pane.value ?? "" });
  await settle(paneDelay);
  const opened = renderToStaticMarkup(
    <HostProvider host={host}>
      <Frame />
    </HostProvider>,
  );
  expect(opened).not.toContain("For you");
});

test("a screen that does not own the title bar still contributes its actions", async () => {
  const host = createHost(createPreview());
  await host.start();
  const markup = renderToStaticMarkup(
    <HostProvider host={host}>
      <TitleBarActive isActive={false}>
        <TitleBarAside>
          <ScreenTitle title="Post" actions={<span>Reply 5 of 19</span>} onBack={() => {}} />
        </TitleBarAside>
      </TitleBarActive>
    </HostProvider>,
  );
  expect(markup).toContain("Reply 5 of 19");
  expect(markup).not.toContain("Post");
  expect(markup).not.toContain('aria-label="Back"');
});
