import { expect, test } from "bun:test";
import { renderToStaticMarkup } from "react-dom/server";
import { HostProvider } from "@/host/context";
import { createTransport, snapshot } from "@/host/double";
import { createHost } from "@/host/host";
import { Sidebar } from "./sidebar";

async function renderSidebar(unreadNotifications: number) {
  const transport = createTransport();
  const host = createHost(transport);
  await host.start();
  transport.emit({ ...snapshot, unreadNotifications });
  return renderToStaticMarkup(
    <HostProvider host={host}>
      <Sidebar />
    </HostProvider>,
  );
}

test("unread notifications are counted on the rail", async () => {
  const markup = await renderSidebar(3);
  expect(markup).toContain('aria-label="Notifications, 3 unread"');
  expect(markup).toContain(">3</span>");
});

test("nothing unread leaves the notifications row plain", async () => {
  const markup = await renderSidebar(0);
  expect(markup).toContain('aria-label="Notifications"');
});
