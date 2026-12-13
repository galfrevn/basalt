import { expect, test } from "bun:test";
import { afterCommand, untried } from "./keys";

test("moving to the next post selects the sample post of the practice", () => {
  const practice = afterCommand(untried, "selection.next");
  expect(practice.isSelected).toBe(true);
  expect(practice.tried.has("selection.next")).toBe(true);
});

test("liking and bookmarking need a selected post", () => {
  const withoutSelection = afterCommand(untried, "post.like");
  expect(withoutSelection.isLiked).toBe(false);
  expect(withoutSelection.tried.has("post.like")).toBe(true);
  const selected = afterCommand(untried, "selection.next");
  expect(afterCommand(selected, "post.like").isLiked).toBe(true);
  expect(afterCommand(selected, "post.bookmark").isBookmarked).toBe(true);
});

test("pressing the same key twice undoes what it did", () => {
  const liked = afterCommand(afterCommand(untried, "selection.next"), "post.like");
  expect(afterCommand(liked, "post.like").isLiked).toBe(false);
});

test("a command the practice does not answer is still remembered as tried", () => {
  const practice = afterCommand(untried, "palette.toggle");
  expect(practice.tried.has("palette.toggle")).toBe(true);
  expect(practice.isSelected).toBe(false);
});

test("the practice state is never changed in place", () => {
  const practice = afterCommand(untried, "selection.next");
  expect(untried.isSelected).toBe(false);
  expect(untried.tried.size).toBe(0);
  expect(practice).not.toBe(untried);
});
