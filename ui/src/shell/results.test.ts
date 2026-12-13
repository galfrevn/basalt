import { expect, test } from "bun:test";
import { plugins } from "@basalt/plugins";
import { createTransport } from "../host/double";
import { createHost } from "../host/host";
import { definePlugin } from "@basalt/sdk";
import { paletteResults, runPaletteResult } from "./results";

test("a typed query offers a search and a valid handle offers a profile", () => {
  const host = createHost(createTransport());
  expect(paletteResults(host, "@reader", []).map((item) => item.identifier)).toContain(
    "search.profile",
  );
  expect(paletteResults(host, "two words", []).map((item) => item.identifier)).toContain(
    "search.query",
  );
  expect(paletteResults(host, "@bad-handle", []).map((item) => item.identifier)).not.toContain(
    "search.profile",
  );
  expect(paletteResults(host, "reader", []).map((item) => item.identifier)).not.toContain(
    "search.profile",
  );
  expect(paletteResults(host, "@abcdefghijklmnop", []).map((item) => item.identifier)).toContain(
    "search.profile",
  );
});

test("matching commands precede search actions and exclude the palette toggle", () => {
  const host = createHost(createTransport());
  host.activate(plugins);
  const results = paletteResults(host, "ntf", []);
  expect(results.map((item) => item.identifier)).toEqual([
    "command:go.notifications",
    "command:account.signOut",
    "search.query",
  ]);
  expect(paletteResults(host, "", []).map((item) => item.identifier)).not.toContain(
    "command:palette.toggle",
  );
});

test("profile and search actions follow matching commands", () => {
  const host = createHost(createTransport());
  host.activate([
    definePlugin({
      identifier: "example",
      title: "Example",
      setup(context) {
        context.commands.register({ identifier: "reader", title: "@reader", run: () => {} });
      },
    }),
  ]);
  expect(paletteResults(host, "@reader", []).map((item) => item.identifier)).toEqual([
    "command:reader",
    "search.query",
    "search.profile",
  ]);
});

test("recent commands are promoted without duplicating them", () => {
  const host = createHost(createTransport());
  host.activate(plugins);
  const results = paletteResults(host, "", ["go.home"]);
  expect(results[0]?.identifier).toBe("command:go.home");
  expect(results.filter((item) => item.identifier === "command:go.home")).toHaveLength(1);
});

test("search opens its destination with the entered query", () => {
  const host = createHost(createTransport());
  runPaletteResult(host, "search.query", "  quiet ideas  ");
  expect(host.navigation.current.destination).toBe("search");
  expect(host.navigation.current.surface).toEqual({
    kind: "search",
    query: "quiet ideas",
    tab: "top",
  });
});

test("a new search from another destination opens only the new surface", () => {
  const transport = createTransport();
  const host = createHost(transport);
  runPaletteResult(host, "search.query", "old");
  host.navigation.go("home");
  transport.opened.length = 0;
  runPaletteResult(host, "search.query", "new");
  expect(transport.opened).toEqual([{ kind: "search", query: "new", tab: "top" }]);
});

test("opening a handle navigates to its profile", () => {
  const host = createHost(createTransport());
  runPaletteResult(host, "search.profile", "@Reader");
  expect(host.navigation.current.stack.at(-1)).toEqual({
    kind: "profile",
    handle: "reader",
    tab: "posts",
  });
});

test("a plugin command can have the same identifier as a search action", () => {
  const host = createHost(createTransport());
  let isRun = false;
  host.activate([
    definePlugin({
      identifier: "example",
      title: "Example",
      setup(context) {
        context.commands.register({
          identifier: "search.query",
          title: "Example command",
          run: () => {
            isRun = true;
          },
        });
      },
    }),
  ]);
  const result = paletteResults(host, "", []).find((item) => item.title === "Example command");
  if (!result) throw new Error("missing command");
  runPaletteResult(host, result.identifier, "hello");
  expect(isRun).toBe(true);
});
