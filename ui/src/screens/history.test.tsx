import { beforeAll, expect, test } from "bun:test";
import type { Entry, Snapshot, Visit } from "@basalt/sdk";
import { renderToStaticMarkup } from "react-dom/server";
import { HostProvider } from "@/host/context";
import { createTransport, snapshot } from "@/host/double";
import { createHost } from "@/host/host";
import { HistoryScreen } from "./history";

beforeAll(() => {
  process.env.TZ = "UTC";
});

const author = {
  identifier: "mara",
  name: "Mara Vale",
  handle: "maravale",
  avatar: null,
  isVerified: false,
};

const post = snapshot.feed.entries.flatMap((entry) =>
  entry.kind === "post" ? [{ ...entry.post, author }] : [],
)[0];

function visit(identifier: string, visitedAt: string, value: Visit): Entry {
  return {
    kind: "visit",
    identifier,
    visitedAt,
    surface: { kind: "search", query: identifier, tab: "top" },
    visit: value,
  };
}

function history(entries: Entry[], isHistoryPaused = false): Snapshot {
  return {
    ...snapshot,
    surface: { kind: "history" },
    preferences: { ...snapshot.preferences, isHistoryPaused },
    feed: { status: "ready", entries, filtered: [] },
  };
}

async function render(next: Snapshot, query = ""): Promise<string> {
  const connection = createTransport();
  const host = createHost(connection);
  await host.start();
  await host.history.filter(query);
  host.navigation.go("history");
  connection.emit(next);
  return renderToStaticMarkup(
    <HostProvider host={host}>
      <HistoryScreen surface={{ kind: "history" }} />
    </HostProvider>,
  );
}

test("the first visit of history opens with its day and names what it reopens", async () => {
  if (!post) throw new Error("expected a sample post");
  const markup = await render(
    history([
      visit("search", "2024-03-05T12:00:00Z", { kind: "search", query: "slow software" }),
      visit("article", "2024-03-05T09:00:00Z", { kind: "article", post, parts: 4 }),
      visit("profile", "2024-03-01T12:00:00Z", { kind: "profile", author }),
    ]),
  );
  expect(markup).toContain(">Tuesday, March 5, 2024</h2>");
  expect(markup).toContain('aria-label="Search for slow software, opened 12:00 PM"');
});

test("an empty history explains whether it is paused or nothing matched", async () => {
  const paused = await render(history([], true));
  expect(paused).toContain("History is paused. New visits are not recorded.");
  expect(paused).toContain("Resume history to keep what you open.");
  expect(paused).toContain(">Resume<");
  const unmatched = await render(history([]), "kiln");
  expect(unmatched).toContain("No matches");
  expect(unmatched).toContain('value="kiln"');
});
