import { expect, test } from "bun:test";
import { renderToStaticMarkup } from "react-dom/server";
import { HostProvider } from "../host/context";
import { createHost } from "../host/host";
import { createPreview } from "../host/preview";
import { Screens } from "./screens";

test("a non home screen can show a loading state while its code arrives", async () => {
  const host = createHost(createPreview());
  await host.start();
  host.navigation.go("search");
  const html = renderToStaticMarkup(
    <HostProvider host={host}>
      <Screens />
    </HostProvider>,
  );
  expect(html).toContain('role="status"');
  expect(html).toContain(">Loading screen</span>");
});
