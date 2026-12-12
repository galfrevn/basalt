import { expect, test } from "bun:test";
import { linkParts } from "./link";

test("a link card shows the site without its www prefix and the rest of the address", () => {
  expect(linkParts("https://www.example.org/essays/quiet?part=2")).toEqual({
    site: "example.org",
    path: "/essays/quiet?part=2",
  });
  expect(linkParts("https://example.org/")).toEqual({ site: "example.org", path: "" });
});

test("an address that cannot be parsed is shown as it is", () => {
  expect(linkParts("https://")).toEqual({ site: "https://", path: "" });
});
