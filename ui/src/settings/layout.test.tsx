import { expect, test } from "bun:test";
import { plugins } from "@basalt/plugins";
import { renderToStaticMarkup } from "react-dom/server";
import { HostProvider } from "@/host/context";
import { createHost } from "@/host/host";
import { createPreview } from "@/host/preview";
import { LayoutChoices } from "./layout";

function markup(host: ReturnType<typeof createHost>): string {
  return renderToStaticMarkup(
    <HostProvider host={host}>
      <LayoutChoices />
    </HostProvider>,
  );
}

test("the layout section shows the saved focus mode", async () => {
  const host = createHost(createPreview());
  await host.start();
  host.activate(plugins);
  await host.layout.update({ isFocusMode: true });
  expect(markup(host)).toMatch(/aria-checked="true"[^>]*aria-label="Focus mode"/);
});

test("disabling the focus plugin leaves focus and drops its layout row", async () => {
  const host = createHost(createPreview());
  await host.start();
  host.activate(plugins);
  await host.layout.update({ isFocusMode: true });
  await host.plugins.setEnabled("focus", false);
  expect(host.snapshot.preferences.layout.isFocusMode).toBe(false);
  expect(markup(host)).not.toContain('aria-label="Focus mode"');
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
  expect(markup(host)).toMatch(/aria-checked="true"[^>]*aria-label="Remember reading position"/);
  await host.layout.update({ isReadingPositionRemembered: false });
  expect(markup(host)).toMatch(/aria-checked="false"[^>]*aria-label="Remember reading position"/);
});

test("each layout choice marks the saved option as the chosen one", async () => {
  const host = createHost(createPreview());
  await host.start();
  await host.layout.update({ arrangement: "split", width: "wide" });
  const html = markup(host);
  expect(html).toMatch(/aria-checked="true"[^>]*>Split</);
  expect(html).toMatch(/aria-checked="true"[^>]*>Wide</);
  expect(html).toMatch(/aria-checked="true"[^>]*>Comfortable</);
});
