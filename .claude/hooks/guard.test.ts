import { expect, test } from "bun:test";

import { blockedReason } from "./guard";

test("a_plus_refspec_push_is_blocked", () => {
  expect(blockedReason("git push origin +main")).not.toBeNull();
  expect(blockedReason("git push origin +HEAD:main")).not.toBeNull();
});

test("a_plain_push_is_allowed", () => {
  expect(blockedReason("git push origin main")).toBeNull();
});

test("an_npm_command_is_blocked", () => {
  expect(blockedReason("npm install")).not.toBeNull();
});

test("a_force_push_flag_is_blocked", () => {
  expect(blockedReason("git push --force origin main")).not.toBeNull();
});

test("a_rebase_is_blocked", () => {
  expect(blockedReason("git rebase main")).not.toBeNull();
});
