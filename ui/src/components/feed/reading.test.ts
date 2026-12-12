import { expect, test } from "bun:test";
import { createReading } from "./reading";

test("only the active feed consumes a new request to reveal the top", () => {
  const first = createReading(0);
  const second = createReading(0);
  const revealed: string[] = [];
  first.top(1, true, () => revealed.push("first"));
  second.top(1, false, () => revealed.push("second"));
  second.top(1, true, () => revealed.push("second"));
  expect(revealed).toEqual(["first"]);
  second.top(2, true, () => revealed.push("second"));
  expect(revealed).toEqual(["first", "second"]);
});

test("paging and reaching the bottom select a row as keyboard navigation", () => {
  const reading = createReading(0);
  const requests: string[] = [];
  for (const request of ["down", "up", "bottom"] as const) {
    reading.page(request, {
      page: (direction) => {
        requests.push(`page ${direction}`);
        return 1;
      },
      bottom: () => {
        requests.push("bottom");
        return 1;
      },
      select: (index, source) => requests.push(`${source} ${index}`),
      reachEnd: () => requests.push("end"),
    });
  }
  expect(requests).toEqual([
    "page 1",
    "keyboard 1",
    "page -1",
    "keyboard 1",
    "bottom",
    "keyboard 1",
    "end",
  ]);
});
