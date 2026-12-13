import { plugins } from "@basalt/plugins";
import { expect, test } from "bun:test";
import { renderToStaticMarkup } from "react-dom/server";
import { HostProvider } from "@/host/context";
import { createTransport, snapshot } from "@/host/double";
import { createHost } from "@/host/host";
import { Shell } from "./shell";

async function shellOf(isOnboarded: boolean) {
  const transport = createTransport();
  const host = createHost(transport);
  await host.start();
  host.activate(plugins);
  transport.emit({ ...snapshot, preferences: { ...snapshot.preferences, isOnboarded } });
  return renderToStaticMarkup(
    <HostProvider host={host}>
      <Shell />
    </HostProvider>,
  );
}

test("a signed in reader who has never seen the first run is shown it before the feed", async () => {
  expect(await shellOf(false)).toContain("Make it yours");
});

test("a reader who has finished the first run goes straight to the feed", async () => {
  expect(await shellOf(true)).not.toContain("Make it yours");
});
