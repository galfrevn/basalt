import { expect, test } from "bun:test";
import { copyImage } from "./copy";

test("copying an image falls back to its original address when image copying fails", async () => {
  const copied: string[] = [];
  const result = await copyImage("https://example.com/original", {
    image: async () => {
      throw new Error("unavailable");
    },
    text: async (value) => {
      copied.push(value);
    },
  });
  expect(result).toBe("link");
  expect(copied).toEqual(["https://example.com/original"]);
});

test("copying an image does not copy its address when image copying succeeds", async () => {
  const copied: string[] = [];
  const result = await copyImage("https://example.com/original", {
    image: async (value) => {
      copied.push(value);
    },
    text: async () => {
      throw new Error("unexpected");
    },
  });
  expect(result).toBe("image");
  expect(copied).toEqual(["https://example.com/original"]);
});
