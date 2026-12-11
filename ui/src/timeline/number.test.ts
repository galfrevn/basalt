import { expect, test } from "bun:test";
import { compactNumber } from "./number";

test("counts use compact notation without losing small values", () => {
  expect(compactNumber(0)).toBe("0");
  expect(compactNumber(999)).toBe("999");
  expect(compactNumber(1200)).toBe("1.2K");
  expect(compactNumber(1200000)).toBe("1.2M");
});
