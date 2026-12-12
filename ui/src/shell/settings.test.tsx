import { expect, test } from "bun:test";
import { plugins } from "@basalt/plugins";
import { definePlugin } from "@basalt/sdk";
import { renderToStaticMarkup } from "react-dom/server";
import { HostProvider } from "../host/context";
import { createHost } from "../host/host";
import { createPreview } from "../host/preview";
import { Choices } from "./settings";

test("layout settings expose the saved focus mode", async () => {
  const host = createHost(createPreview());
  await host.start();
  host.activate(plugins);
  await host.layout.update({ isFocusMode: true });
  const html = renderToStaticMarkup(
    <HostProvider host={host}>
      <Choices />
    </HostProvider>,
  );
  expect(html).toMatch(/aria-checked="true"[^>]*aria-label="Focus mode"/);
});

test("disabling the focus plugin leaves focus and hides its layout toggle", async () => {
  const host = createHost(createPreview());
  await host.start();
  host.activate(plugins);
  await host.layout.update({ isFocusMode: true });
  await host.plugins.setEnabled("focus", false);
  expect(host.snapshot.preferences.layout.isFocusMode).toBe(false);
  const html = renderToStaticMarkup(
    <HostProvider host={host}>
      <Choices />
    </HostProvider>,
  );
  expect(html.match(/aria-label="Focus mode"/g)).toHaveLength(1);
  expect(html).toContain("Read with fewer distractions.");
});

test("the focus command preserves the context panel preference", async () => {
  const host = createHost(createPreview());
  await host.start();
  host.activate(plugins);
  await host.layout.update({ isContextOpen: true });
  await host.commands.run("focus.toggle");
  expect(host.snapshot.preferences.layout).toMatchObject({
    isFocusMode: true,
    isContextOpen: true,
  });
  await host.commands.run("focus.toggle");
  expect(host.snapshot.preferences.layout).toMatchObject({
    isFocusMode: false,
    isContextOpen: true,
  });
});

test("the reading position switch shows the saved layout preference", async () => {
  const host = createHost(createPreview());
  await host.start();
  const render = () =>
    renderToStaticMarkup(
      <HostProvider host={host}>
        <Choices />
      </HostProvider>,
    );
  expect(render()).toMatch(/aria-checked="true"[^>]*aria-label="Remember reading position"/);
  await host.layout.update({ isReadingPositionRemembered: false });
  expect(render()).toMatch(/aria-checked="false"[^>]*aria-label="Remember reading position"/);
});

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
  expect(html).toContain(">Regenerate<");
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
