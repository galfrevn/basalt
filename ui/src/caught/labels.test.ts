import { describe, expect, test } from "bun:test";
import { caughtUpSentence, readingTime, sinceMoment, tabName } from "./labels";

describe("reading time", () => {
  test("a short session reads as minutes alone", () => {
    expect(readingTime(0)).toBe("0m");
    expect(readingTime(14)).toBe("14m");
  });

  test("an hour or more reads as hours and minutes", () => {
    expect(readingTime(60)).toBe("1h 0m");
    expect(readingTime(134)).toBe("2h 14m");
  });
});

describe("the moment the reader left off", () => {
  const now = new Date(2026, 2, 14, 10, 30);

  test("a moment earlier today keeps the day implicit", () => {
    expect(sinceMoment(new Date(2026, 2, 14, 8, 5).toISOString(), now)).toBe("today at 8 AM");
  });

  test("a moment on the day before reads as yesterday", () => {
    expect(sinceMoment(new Date(2026, 2, 13, 18, 50).toISOString(), now)).toBe("yesterday at 6 PM");
  });

  test("an older moment names its day", () => {
    expect(sinceMoment(new Date(2026, 2, 3, 18, 0).toISOString(), now)).toBe("March 3 at 6 PM");
  });

  test("a moment in another year names that year too", () => {
    expect(sinceMoment(new Date(2025, 11, 31, 23, 0).toISOString(), now)).toBe(
      "December 31, 2025 at 11 PM",
    );
  });

  test("a moment that cannot be read falls back to the visit itself", () => {
    expect(sinceMoment("not a moment", now)).toBe("your last visit");
  });
});

describe("the sentence under the title", () => {
  const now = new Date(2026, 2, 14, 10, 30);
  const since = new Date(2026, 2, 13, 18, 0).toISOString();

  test("the following tab speaks of the people the reader follows", () => {
    expect(caughtUpSentence("following", since, now)).toBe(
      "Everything from the people you follow since yesterday at 6 PM. Older posts are still below if you want them.",
    );
  });

  test("the for you tab speaks of the feed", () => {
    expect(caughtUpSentence("forYou", since, now)).toStartWith("Everything your feed had since");
  });
});

test("each home tab keeps the name the reader sees in the title bar", () => {
  expect(tabName("following")).toBe("Following");
  expect(tabName("forYou")).toBe("For you");
});
