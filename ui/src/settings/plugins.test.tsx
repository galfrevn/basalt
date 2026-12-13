import { expect, test } from "bun:test";
import { plugins } from "@basalt/plugins";
import { renderToStaticMarkup } from "react-dom/server";
import { HostProvider } from "@/host/context";
import { createHost } from "@/host/host";
import { createPreview } from "@/host/preview";
import { PluginChoices } from "./plugins";

function markup(host: ReturnType<typeof createHost>): string {
  return renderToStaticMarkup(
    <HostProvider host={host}>
      <PluginChoices />
    </HostProvider>,
  );
}

test("a required plugin is listed first with its chip and a switch it cannot change", async () => {
  const host = createHost(createPreview());
  await host.start();
  host.activate(plugins);
  const html = markup(host);
  expect(html).toContain("Required");
  expect(html).toContain("Move through posts and open them.");
  expect(html.indexOf("Navigation")).toBeLessThan(html.indexOf("Appearance"));
  expect(html).toMatch(/disabled[^>]*aria-label="Navigation"/);
});

test("the plugin counter says how many of them are on", async () => {
  const host = createHost(createPreview());
  await host.start();
  host.activate(plugins);
  const total = host.plugins.list().length;
  expect(markup(host)).toContain(`${total - 3} of ${total} on`);
  await host.plugins.setEnabled("hover", false);
  expect(markup(host)).toContain(`${total - 4} of ${total} on`);
});

test("a plugin that is off offers no settings of its own", async () => {
  const host = createHost(createPreview());
  await host.start();
  host.activate(plugins);
  expect(markup(host)).toMatch(/aria-checked="false"[^>]*aria-label="Local bridge"/);
  expect(markup(host)).not.toContain('aria-label="Local bridge settings"');
  await host.plugins.setEnabled("bridge", true);
  expect(markup(host)).toMatch(/aria-expanded="false"[^>]*aria-label="Local bridge settings"/);
});

test("the bridge plugin owns the listener when enabled and disabled", async () => {
  const transport = createPreview();
  const host = createHost(transport);
  await host.start();
  host.activate(plugins);
  expect(await transport.bridgeStatus()).toBeNull();
  await host.plugins.setEnabled("bridge", true);
  expect((await transport.bridgeStatus())?.address).toBe("http://127.0.0.1:4747");
  const original = (await transport.bridgeStatus())?.token;
  await transport.regenerateBridgeToken();
  expect((await transport.bridgeStatus())?.token).not.toBe(original);
  await host.plugins.setEnabled("bridge", false);
  expect(await transport.bridgeStatus()).toBeNull();
});

test("disposing the bridge during startup stops it after startup finishes", async () => {
  const transport = createPreview();
  const change = transport.setBridgeEnabled;
  let release: (() => void) | undefined;
  transport.setBridgeEnabled = async (isEnabled) => {
    if (isEnabled)
      await new Promise<void>((resolve) => {
        release = resolve;
      });
    await change(isEnabled);
  };
  const host = createHost(transport);
  await host.start();
  const activation = host.activate(plugins);
  const enabling = host.plugins.setEnabled("bridge", true);
  await Promise.resolve();
  activation.dispose();
  release?.();
  await enabling;
  await host.bridge.settled();
  expect(await transport.bridgeStatus()).toBeNull();
});

test("a failed plugin preference write preserves the listener and switch", async () => {
  const transport = createPreview();
  const host = createHost(transport);
  await host.start();
  host.activate(plugins);
  await host.plugins.setEnabled("bridge", true);
  transport.setDisabledPlugins = async () => {
    throw new Error("write failed");
  };
  await host.plugins.setEnabled("bridge", false);
  expect(await transport.bridgeStatus()).not.toBeNull();
  expect(host.snapshot.preferences.disabledPlugins).not.toContain("bridge");
  expect(host.failure.value).toBe("The plugins could not be saved.");
});

test("the bridge remains stopped until its preference has been saved", async () => {
  const transport = createPreview();
  const save = transport.setDisabledPlugins;
  let release: (() => void) | undefined;
  transport.setDisabledPlugins = async (disabled) => {
    await new Promise<void>((resolve) => {
      release = resolve;
    });
    await save(disabled);
  };
  const host = createHost(transport);
  await host.start();
  host.activate(plugins);
  const enabling = host.plugins.setEnabled("bridge", true);
  await Promise.resolve();
  await Promise.resolve();
  expect(await transport.bridgeStatus()).toBeNull();
  release?.();
  await enabling;
  expect(await transport.bridgeStatus()).not.toBeNull();
});
