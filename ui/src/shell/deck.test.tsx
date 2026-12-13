import { expect, test } from "bun:test";
import type { Snapshot, Surface } from "@basalt/sdk";
import { renderToStaticMarkup } from "react-dom/server";
import { HostProvider } from "@/host/context";
import { createTransport, snapshot } from "@/host/double";
import { createHost } from "@/host/host";
import { Frame } from "./frame";

const home: Surface = { kind: "home", tab: "forYou" };
const list: Surface = { kind: "list", identifier: "1960000000000000001" };
const profile: Surface = { kind: "profile", handle: "maravale", tab: "posts" };

async function headings(column: Surface, title: string | null): Promise<readonly string[]> {
  const connection = createTransport();
  const host = createHost(connection);
  await host.start();
  const kept: Snapshot["kept"] = [{ surface: column, feed: snapshot.feed, title, updatedAt: 1 }];
  connection.emit({
    ...snapshot,
    kept,
    preferences: {
      ...snapshot.preferences,
      layout: {
        ...snapshot.preferences.layout,
        arrangement: "columns",
        columns: [home, column],
      },
    },
  });
  const markup = renderToStaticMarkup(
    <HostProvider host={host}>
      <Frame />
    </HostProvider>,
  );
  return [...markup.matchAll(/<h2[^>]*>([^<]*)<\/h2>/g)].map((match) => match[1] ?? "");
}

test("a column that holds a list is headed with the name of that list", async () => {
  expect(await headings(list, "Field notes")).toEqual(["Home", "Field notes"]);
});

test("a column whose list has not loaded yet is headed with the word for a list", async () => {
  expect(await headings(list, null)).toEqual(["Home", "List"]);
});

test("a column that holds a profile is headed with the name of that person", async () => {
  expect(await headings(profile, "Mara Vale")).toEqual(["Home", "Mara Vale"]);
});

test("a column whose profile has not loaded yet is headed with the handle", async () => {
  expect(await headings(profile, null)).toEqual(["Home", "@maravale"]);
});
