import type { Person } from "@basalt/sdk";
import { expect, test } from "bun:test";
import { plugins } from "@basalt/plugins";
import { createTransport } from "../host/double";
import { createHost } from "../host/host";
import { definePlugin } from "@basalt/sdk";
import { paletteChoice, paletteResults, runPaletteResult } from "./results";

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

test("a search action follows the commands that match", () => {
  const host = createHost(createTransport());
  host.activate([
    definePlugin({
      identifier: "example",
      title: "Example",
      setup(context) {
        context.commands.register({ identifier: "reader", title: "Reader", run: () => {} });
      },
    }),
  ]);
  expect(paletteResults(host, "reader", []).map((item) => item.identifier)).toEqual([
    "command:reader",
    "search.query",
  ]);
});

test("the at sign lists the people the engine knows and what to do with one", () => {
  const host = createHost(createTransport());
  host.activate(plugins);
  const mara: Person = {
    identifier: "maraellison",
    name: "Mara Ellison",
    handle: "maraellison",
    permalink: "https://example.org/maraellison",
    avatar: null,
    bio: [],
    isVerified: false,
    followers: null,
    isFollowed: false,
    followsReader: true,
  };
  const results = paletteResults(host, "@ma", [], [mara]);
  expect(results.map((item) => item.identifier)).toEqual([
    "person:maraellison",
    "person.posts:maraellison",
    "person.mentions:maraellison",
  ]);
  expect(results[0]?.person).toEqual(mara);
  expect(results.every((item) => item.group === "People" || item.group === "Actions")).toBe(true);
});

test("the modifier turns a person into their profile in the browser and leaves the rest alone", () => {
  const mara: Person = {
    identifier: "maraellison",
    name: "Mara Ellison",
    handle: "maraellison",
    permalink: "https://example.org/maraellison",
    avatar: null,
    bio: [],
    isVerified: false,
    followers: null,
    isFollowed: false,
    followsReader: true,
  };
  expect(paletteChoice("person:maraellison", "@ma", true, [mara])).toEqual({
    kind: "browser",
    address: "https://example.org/maraellison",
  });
  expect(paletteChoice("person:maraellison", "@ma", false, [mara])).toEqual({
    kind: "result",
    identifier: "person:maraellison",
    query: "@ma",
  });
  expect(paletteChoice("person.posts:maraellison", "@ma", true, [mara])).toEqual({
    kind: "result",
    identifier: "person.posts:maraellison",
    query: "@ma",
  });
  expect(paletteChoice("command:theme.toggle", "", true, [mara])).toEqual({
    kind: "result",
    identifier: "command:theme.toggle",
    query: "",
  });
});

test("a person the engine has never seen falls back to the profile and the people search", () => {
  const host = createHost(createTransport());
  expect(paletteResults(host, "@mara", []).map((item) => item.identifier)).toEqual([
    "search.profile",
    "search.people",
  ]);
  expect(paletteResults(host, "@mara ellison", []).map((item) => item.identifier)).toEqual([
    "search.people",
  ]);
});

test("the other prefixes keep the palette to commands or to posts", () => {
  const host = createHost(createTransport());
  host.activate(plugins);
  const commands = paletteResults(host, ">theme", []);
  expect(commands.length).toBeGreaterThan(0);
  expect(commands.every((item) => item.identifier.startsWith("command:"))).toBe(true);
  expect(paletteResults(host, "/quiet", []).map((item) => item.identifier)).toEqual([
    "search.query",
  ]);
});

test("the posts prefix searches for the words after it", () => {
  const host = createHost(createTransport());
  runPaletteResult(host, "search.query", "/quiet ideas");
  expect(host.navigation.current.surface).toEqual({
    kind: "search",
    query: "quiet ideas",
    tab: "top",
  });
});

test("the actions of a person open their posts and the mentions they wrote", () => {
  const host = createHost(createTransport());
  runPaletteResult(host, "person:maraellison", "@ma");
  expect(host.navigation.current.stack.at(-1)).toEqual({
    kind: "profile",
    handle: "maraellison",
    tab: "posts",
  });
  runPaletteResult(host, "person.posts:maraellison", "@ma");
  expect(host.navigation.current.surface).toEqual({
    kind: "search",
    query: "from:maraellison",
    tab: "latest",
  });
  runPaletteResult(host, "person.mentions:maraellison", "@ma");
  expect(host.navigation.current.surface).toEqual({
    kind: "notifications",
    tab: "mentions",
    mentions: { kind: "author", handle: "maraellison" },
  });
});

test("returning to notifications leaves the mentions of one person behind", () => {
  const host = createHost(createTransport());
  runPaletteResult(host, "person.mentions:maraellison", "@ma");
  host.navigation.go("home");
  host.navigation.go("notifications");
  expect(host.navigation.current.surface).toEqual({
    kind: "notifications",
    tab: "mentions",
    mentions: { kind: "everyone" },
  });
});

test("the people search opens the people tab with the words after the sign", () => {
  const host = createHost(createTransport());
  runPaletteResult(host, "search.people", "@mara ellison");
  expect(host.navigation.current.surface).toEqual({
    kind: "search",
    query: "mara ellison",
    tab: "people",
  });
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
