import { expect, test } from "bun:test";
import { plugins } from "@basalt/plugins";
import { definePlugin } from "@basalt/sdk";
import { renderToStaticMarkup } from "react-dom/server";
import { HostProvider } from "../host/context";
import { createHost } from "../host/host";
import { createPreview } from "../host/preview";
import { Choices } from "./settings";

test("settings show appearance layout and plugin sections with required switches disabled", async () => {
  const host = createHost(createPreview());
  await host.start();
  host.activate(plugins);
  const html = renderToStaticMarkup(
    <HostProvider host={host}>
      <Choices />
    </HostProvider>,
  );
  expect(html).toContain(">Appearance<");
  expect(html).toContain(">Layout<");
  expect(html).toContain(">Plugins<");
  expect(html).toContain('aria-label="Navigation"');
  expect(html).toContain("disabled");
  expect(html).toContain("Move through posts and open them.");
  expect(html).toMatch(/aria-checked="false"[^>]*aria-label="Local bridge"/);
  expect(html).toMatch(/aria-label="blue" aria-pressed="true"/);
});

test("a registered theme preview shows its own colors", async () => {
  const host = createHost(createPreview());
  await host.start();
  host.activate([
    definePlugin({
      identifier: "custom",
      title: "Custom",
      setup: (context) => {
        context.themes.register({
          identifier: "custom",
          title: "Custom",
          appearance: "dark",
          tokens: { background: "#123456", foreground: "#abcdef" },
        });
      },
    }),
  ]);
  const html = renderToStaticMarkup(
    <HostProvider host={host}>
      <Choices />
    </HostProvider>,
  );
  expect(html).toContain("--preview-background:#123456");
  expect(html).toContain("--preview-foreground:#abcdef");
});

test("the local bridge is off by default and its preview can be enabled and stopped", async () => {
  const transport = createPreview();
  expect((await transport.snapshot()).preferences.isBridgeEnabled).toBe(false);
  expect(await transport.bridgeStatus()).toBeNull();
  await transport.setBridgeEnabled(true);
  expect((await transport.snapshot()).preferences.isBridgeEnabled).toBe(true);
  expect((await transport.bridgeStatus())?.address).toBe("http://127.0.0.1:4747");
  const original = (await transport.bridgeStatus())?.token;
  await transport.regenerateBridgeToken();
  expect((await transport.bridgeStatus())?.token).not.toBe(original);
  await transport.setBridgeEnabled(false);
  expect(await transport.bridgeStatus()).toBeNull();
});
