import { expect, test } from "bun:test";
import { scoreMatch } from "./match";

test("matching ignores case and favors a title prefix", () => {
  expect(scoreMatch("Search", "Go to", "sea")).toBeGreaterThan(
    scoreMatch("New search", "Go to", "sea"),
  );
});

test("matching finds ordered letters in titles and groups", () => {
  expect(scoreMatch("Notifications", "Go to", "ntf")).toBeGreaterThan(0);
  expect(scoreMatch("Home", "Go to", "go")).toBeGreaterThan(0);
  expect(scoreMatch("Home", "Go to", "zzz")).toBe(0);
});

test("query words can match both the group and the title", () => {
  expect(scoreMatch("Home", "Go to", "go home")).toBeGreaterThan(0);
  expect(scoreMatch("Home", "Go to", "go missing")).toBe(0);
});
