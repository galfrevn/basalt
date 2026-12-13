import { expect, test } from "bun:test";
import { renderToStaticMarkup } from "react-dom/server";
import { HostProvider } from "@/host/context";
import { createTransport } from "@/host/double";
import { createHost } from "@/host/host";
import { ExpiredPanel } from "./expired";

test("the ended session offers signing in again and reading what is saved", () => {
  const host = createHost(createTransport());
  const markup = renderToStaticMarkup(
    <HostProvider host={host}>
      <ExpiredPanel keepReading={() => undefined} />
    </HostProvider>,
  );
  expect(markup).toContain("Your session ended");
  expect(markup).toContain("your settings, filters and history stay on this Mac");
  expect(markup).toContain("Sign in again");
  expect(markup).toContain("Keep reading what is saved");
});
