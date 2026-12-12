import { expect, test } from "bun:test";
import { copyImage, writeLink } from "./copy";

test("copying a link fails gracefully when the clipboard is unavailable", async () => {
  await expect(writeLink("original", undefined)).rejects.toThrow("Clipboard unavailable");
});

test("a stale failed image preparation does not copy its link", async () => {
  let fail!: (cause: Error) => void;
  let current = true;
  const writes: string[] = [];
  const pending = copyImage("original", {
    prepare: () =>
      new Promise<Blob>((_resolve, reject) => {
        fail = reject;
      }),
    image: async () => {
      writes.push("image");
    },
    text: async () => {
      writes.push("link");
    },
    isCurrent: () => current,
  });
  current = false;
  fail(new Error("tainted"));
  expect(await pending).toBe("stale");
  expect(writes).toEqual([]);
});

test("a stale image preparation never writes an image or fallback link", async () => {
  let finish!: (value: Blob) => void;
  let current = true;
  const writes: string[] = [];
  const pending = copyImage("original", {
    prepare: () =>
      new Promise<Blob>((resolve) => {
        finish = resolve;
      }),
    image: async () => {
      writes.push("image");
    },
    text: async () => {
      writes.push("link");
    },
    isCurrent: () => current,
  });
  current = false;
  finish(new Blob());
  expect(await pending).toBe("stale");
  expect(writes).toEqual([]);
});

test("copying an image falls back to its original address when image copying fails", async () => {
  const copied: string[] = [];
  const result = await copyImage("https://example.com/original", {
    prepare: async () => new Blob(),
    image: async () => {
      throw new Error("unavailable");
    },
    text: async (value) => {
      copied.push(value);
    },
    isCurrent: () => true,
  });
  expect(result).toBe("link");
  expect(copied).toEqual(["https://example.com/original"]);
});

test("copying an image does not copy its address when image copying succeeds", async () => {
  const copied: string[] = [];
  const result = await copyImage("https://example.com/original", {
    prepare: async () => new Blob(),
    image: async () => {
      copied.push("image");
    },
    text: async () => {
      throw new Error("unexpected");
    },
    isCurrent: () => true,
  });
  expect(result).toBe("image");
  expect(copied).toEqual(["image"]);
});
