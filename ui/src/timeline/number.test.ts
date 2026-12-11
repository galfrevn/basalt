import { expect, test } from "bun:test";
import { compactNumber } from "./number";

test("counts below a thousand are shown whole", () => {
  expect(compactNumber(0)).toBe("0");
  expect(compactNumber(7)).toBe("7");
  expect(compactNumber(999)).toBe("999");
});

test("counts below ten units keep one decimal and drop a trailing zero", () => {
  expect(compactNumber(1000)).toBe("1K");
  expect(compactNumber(1200)).toBe("1.2K");
  expect(compactNumber(2_100_000)).toBe("2.1M");
  expect(compactNumber(1_200_000_000)).toBe("1.2B");
});

test("counts of ten units or more show no decimal", () => {
  expect(compactNumber(10_000)).toBe("10K");
  expect(compactNumber(15_300)).toBe("15K");
  expect(compactNumber(999_999)).toBe("999K");
  expect(compactNumber(15_600_000)).toBe("15M");
});

test("counts are truncated so they never overstate", () => {
  expect(compactNumber(1299)).toBe("1.2K");
  expect(compactNumber(9999)).toBe("9.9K");
  expect(compactNumber(1_999_999)).toBe("1.9M");
});
