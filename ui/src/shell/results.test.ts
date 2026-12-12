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
