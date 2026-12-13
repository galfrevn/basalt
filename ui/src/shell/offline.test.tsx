import { expect, test } from "bun:test";
import type { Connection, Session } from "@basalt/sdk";
import { renderToStaticMarkup } from "react-dom/server";
import { HostProvider } from "../host/context";
import { createTransport, snapshot } from "../host/double";
import { createHost } from "../host/host";
import {
  ConnectionNotice,
  ConnectionPill,
  expiredDetail,
  offlineDetail,
  savedTime,
} from "./offline";

const savedAt = Math.floor(Date.UTC(2026, 2, 1, 9, 41) / 1000);

async function render(
  connection: Connection,
  session: Session = "signedIn",
  saved: number | null = null,
) {
  const transport = createTransport();
  const host = createHost(transport);
  await host.start();
  transport.emit({ ...snapshot, connection, session, savedAt: saved });
  return renderToStaticMarkup(
    <HostProvider host={host}>
      <ConnectionPill />
      <ConnectionNotice />
    </HostProvider>,
  );
}

test("a reachable site shows neither the pill nor the notice", async () => {
  expect(await render("online")).toBe("");
});

test("being offline says so in the title bar and above the feed", async () => {
  const markup = await render("offline", "signedIn", savedAt);
  expect(markup).toContain("Offline");
  expect(markup).toContain("You are offline.");
  expect(markup).toContain("Actions wait until you are back.");
  expect(markup).toContain("Try again");
});

test("a feed with no saved time only promises that actions wait", async () => {
  expect(offlineDetail(null)).toBe("Actions wait until you are back.");
  expect(offlineDetail(savedAt)).toContain("Showing what was saved at ");
  expect(expiredDetail(null)).toBe("You are reading what was saved.");
  expect(savedTime(null)).toBeNull();
  expect(savedTime(savedAt)).toBe(
    new Date(savedAt * 1000).toLocaleTimeString(undefined, { hour: "numeric", minute: "2-digit" }),
  );
});

test("reconnecting says what the app is doing and still offers the gesture", async () => {
  const markup = await render("reconnecting");
  expect(markup).toContain("Trying again");
  expect(markup).toContain("Trying to reach the site.");
});

test("an ended session reads as read only behind the dialog", async () => {
  const markup = await render("online", "expired", savedAt);
  expect(markup).toContain("Your session ended.");
  expect(markup).toContain("You are reading what was saved at ");
  expect(markup).toContain("Sign in again");
  expect(markup).not.toContain("Offline");
});
