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
