import { expect, test } from "bun:test";
import { definePlugin, type Plugin } from "@basalt/sdk";
import { plugins } from "@basalt/plugins";
import type { ReactNode } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { HostProvider } from "../host/context";
import { createHost } from "../host/host";
import { createPreview } from "../host/preview";
import { HomeScreen } from "../screens/home";
import { DigestScreen } from "./screen";

async function started(extra: readonly Plugin[] = []) {
  const host = createHost(createPreview());
  host.activate([...plugins, ...extra]);
  await host.start();
  return host;
}

function render(host: Awaited<ReturnType<typeof started>>, element: ReactNode) {
  return renderToStaticMarkup(<HostProvider host={host}>{element}</HostProvider>);
}

test("home offers the digest when many posts arrived since the last visit", async () => {
  const host = await started();
  const home = render(host, <HomeScreen surface={{ kind: "home", tab: "forYou" }} />);
  expect(home).toContain("What I missed, 24 posts since your last visit");
  await host.digest.markSeen();
  const caughtUp = render(host, <HomeScreen surface={{ kind: "home", tab: "forYou" }} />);
  expect(caughtUp).not.toContain("What I missed");
});

test("the digest shows how many posts were missed and the people and topics it follows", async () => {
  const host = await started();
  host.navigation.go("digest");
  await Promise.resolve();
  const screen = render(host, <DigestScreen />);
  expect(screen).toContain("24 new posts since your last visit");
  expect(screen).toContain("@maravale");
  expect(screen).toContain("Remove rust");
  expect(screen).toContain("Mark all as seen");
});

test("a summary block appears only once a plugin offers a summarizer", async () => {
  const quiet = await started();
  quiet.navigation.go("digest");
  await Promise.resolve();
  expect(render(quiet, <DigestScreen />)).not.toContain('aria-label="Summary"');
  const summarized = await started([
    definePlugin({
      identifier: "summaries",
      title: "Summaries",
      setup(context) {
        context.digest.summarize(async (digest) => `${digest.missed} posts`);
      },
    }),
  ]);
  summarized.navigation.go("digest");
  await Promise.resolve();
  const screen = render(summarized, <DigestScreen />);
  expect(screen).toContain('aria-label="Summary"');
  expect(screen).toContain("Writing a summary");
});
