import { expect, test } from "bun:test";
import { renderToStaticMarkup } from "react-dom/server";
import { HostProvider } from "../host/context";
import { createHost } from "../host/host";
import { createPreview } from "../host/preview";
import { Screen } from "./screen";

test("the new posts notice remains outside the hiding header", async () => {
  const host = createHost(createPreview());
  await host.start();
  const html = renderToStaticMarkup(
    <HostProvider host={host}>
      <Screen title="Home" label="Home" notice={<button>New posts</button>}>
        <div>Feed</div>
      </Screen>
    </HostProvider>,
  );
  expect(html.indexOf("</header>")).toBeLessThan(html.indexOf(">New posts</button>"));
});

test("the notice keeps a band of the reading column to itself", async () => {
  const host = createHost(createPreview());
  await host.start();
  const withNotice = renderToStaticMarkup(
    <HostProvider host={host}>
      <Screen title="Home" label="Home" notice={<button>New posts</button>}>
        <div>Feed</div>
      </Screen>
    </HostProvider>,
  );
  const withoutNotice = renderToStaticMarkup(
    <HostProvider host={host}>
      <Screen title="Home" label="Home">
        <div>Feed</div>
      </Screen>
    </HostProvider>,
  );
  expect(withNotice).toContain("h-notice-band");
  expect(withoutNotice).not.toContain("h-notice-band");
});
