import { expect, test } from "bun:test";
import { renderToStaticMarkup } from "react-dom/server";
import { HostProvider } from "../host/context";
import { createHost } from "../host/host";
import { createPreview } from "../host/preview";
import { prefetchChunks, Screens, ScreensProvider } from "./screens";

test("a non home screen can show a loading state while its code arrives", async () => {
  const host = createHost(createPreview());
  await host.start();
  host.navigation.go("search");
  const html = renderToStaticMarkup(
    <HostProvider host={host}>
      <ScreensProvider>
        <Screens surface={host.navigation.current.surface} depth={0} />
      </ScreensProvider>
    </HostProvider>,
  );
  expect(html).toContain('role="status"');
  expect(html).toContain(">Loading screen</span>");
});

test("prefetch waits for idle and completes each import before scheduling another", async () => {
  const callbacks: (() => void)[] = [];
  const started: string[] = [];
  let finish!: () => void;
  const first = new Promise<void>((resolve) => {
    finish = resolve;
  });
  const cancel = prefetchChunks(
    [
      () => {
        started.push("first");
        return first;
      },
      () => {
        started.push("second");
        return Promise.resolve();
      },
    ],
    (callback) => {
      callbacks.push(callback);
      return () => {};
    },
  );
  expect(started).toEqual([]);
  callbacks.shift()?.();
  expect(started).toEqual(["first"]);
  expect(callbacks).toHaveLength(0);
  finish();
  await first;
  await Promise.resolve();
  expect(callbacks).toHaveLength(1);
  callbacks.shift()?.();
  expect(started).toEqual(["first", "second"]);
  cancel();
});
