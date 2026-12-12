import { expect, test } from "bun:test";
import { renderToStaticMarkup } from "react-dom/server";
import { HostProvider } from "../host/context";
import { createTransport, snapshot } from "../host/double";
import { createHost } from "../host/host";
import { HomeScreen } from "../screens/home";

const surface = { kind: "home", tab: "forYou" } as const;

async function readingBelowTheTop() {
  const connection = createTransport();
  const host = createHost(connection);
  await host.start();
  host.notice.report({ surface, firstVisible: "second", isAtTop: false });
  const render = () =>
    renderToStaticMarkup(
      <HostProvider host={host}>
        <HomeScreen surface={surface} />
      </HostProvider>,
    );
  const arrive = (...identifiers: string[]) => {
    const first = snapshot.feed.entries[0];
    if (!first) throw new Error("the double needs a first entry");
    connection.emit({
      ...snapshot,
      feed: {
        ...snapshot.feed,
        entries: [
          ...identifiers.map((identifier) => ({ ...first, identifier })),
          ...snapshot.feed.entries,
        ],
      },
    });
  };
  return { render, arrive };
}

function status(markup: string): string | null {
  return /<span class="sr-only" role="status">([^<]*)<\/span>/.exec(markup)?.[1] ?? null;
}

test("the home timeline is a named feed that says when it is busy", async () => {
  const { render } = await readingBelowTheTop();
  const markup = render();
  expect(markup).toContain('role="feed" aria-label="Home" aria-busy="false"');
});

test("arriving posts are announced once and not again as the count grows", async () => {
  const { render, arrive } = await readingBelowTheTop();
  expect(status(render())).toBe("");
  arrive("new");
  const first = status(render());
  expect(first).toBe("New posts are available");
  arrive("newer", "new");
  expect(status(render())).toBe(first);
  expect(render()).toContain('aria-label="Show 2 new posts"');
});
