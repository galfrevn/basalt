import { expect, test } from "bun:test";
import { createHost } from "../host/host";
import { createTransport } from "../host/double";
import { isActiveSurface } from "./activity";

test("the home feed is inactive on search before a query is entered", async () => {
  const host = createHost(createTransport());
  await host.start();
  const home = host.snapshot.surface;
  expect(isActiveSurface(host.navigation.current, home)).toBe(true);
  host.navigation.go("search");
  expect(host.snapshot.surface).toEqual(home);
  expect(isActiveSurface(host.navigation.current, home)).toBe(false);
});
