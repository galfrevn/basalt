import { expect, test } from "bun:test";
import { renderToStaticMarkup } from "react-dom/server";
import { HostProvider } from "@/host/context";
import { createTransport, snapshot } from "@/host/double";
import { createHost } from "@/host/host";
import { sampleAccounts } from "@/preview/snapshot";
import { AccountMenu } from "./switcher";

async function shown(accounts = [...sampleAccounts]) {
  const transport = createTransport();
  const host = createHost(transport);
  await host.start();
  transport.emit({ ...snapshot, accounts });
  return {
    transport,
    markup: renderToStaticMarkup(
      <HostProvider host={host}>
        <AccountMenu onClose={() => {}} />
      </HostProvider>,
    ),
  };
}

test("the account being read is checked and the others carry their switching key", async () => {
  const { markup } = await shown();
  expect(markup).toMatch(
    /aria-checked="true"[^>]*aria-label="Mara Vale, the account you are reading"/,
  );
  expect(markup).toMatch(/aria-checked="false"[^>]*aria-label="Read as Lumen &amp; Pine, 4 new"/);
  expect(markup).toContain("@maravale");
  expect(markup).toContain("@lumenandpine · 4 new");
  expect(markup).toContain("⌃⇧2");
  expect(markup).not.toContain("⌃⇧1");
});

test("an account nobody has signed into yet reads as a new one", async () => {
  const { markup } = await shown([
    {
      account: { identifier: "fresh", handle: null, name: null, avatar: null },
      unread: 0,
      isActive: true,
    },
  ]);
  expect(markup).toContain("New account");
  expect(markup).toContain(">Sign out<");
});

test("the menu names the account it would sign out of and says where sessions live", async () => {
  const { markup } = await shown();
  expect(markup).toContain("Sign out of @maravale");
  expect(markup).toContain("Add another account");
  expect(markup).toContain("Each account keeps its own hidden window and session on this Mac.");
});
