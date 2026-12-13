import { expect, test } from "bun:test";
import { plugins } from "@basalt/plugins";
import { definePlugin } from "@basalt/sdk";
import { renderToStaticMarkup } from "react-dom/server";
import { HostProvider } from "@/host/context";
import { createHost } from "@/host/host";
import { createPreview } from "@/host/preview";
import { AppearanceChoices } from "./appearance";

function markup(host: ReturnType<typeof createHost>): string {
  return renderToStaticMarkup(
    <HostProvider host={host}>
      <AppearanceChoices />
    </HostProvider>,
  );
}

test("the chosen theme and accent are the ones marked as current", async () => {
  const host = createHost(createPreview());
  await host.start();
  host.activate(plugins);
  await host.themes.apply("paper");
  await host.appearance.setAccent("orange");
  const html = markup(host);
  expect(html).toMatch(/data-preview="paper"/);
  expect(html).toMatch(/aria-pressed="true"[^>]*data-preview="paper"/);
  expect(html).toMatch(/aria-label="Orange" aria-checked="true"/);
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
          tokens: { background: "#123456", foreground: "#abcdef", border: "#222222" },
        });
      },
    }),
  ]);
  const html = markup(host);
  expect(html).toContain("--preview-background:#123456");
  expect(html).toContain("--preview-foreground:#abcdef");
  expect(html).toContain("--preview-border:#222222");
});

test("the text size slider reads out the saved size", async () => {
  const host = createHost(createPreview());
  await host.start();
  expect(markup(host)).toContain('aria-valuetext="Medium"');
  await host.appearance.setTextSize("large");
  const html = markup(host);
  expect(html).toContain('aria-valuetext="Large"');
  expect(html).toContain('value="2"');
});
