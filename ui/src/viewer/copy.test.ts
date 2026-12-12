import { expect, test } from "bun:test";
import { copyImage, loadCopyImage, writeLink } from "./copy";

test("copying loads a separate anonymous image without changing the displayed photo", async () => {
  const picture = {
    crossOrigin: null as string | null,
    src: "",
    decode: async () => {},
  };
  const loading = loadCopyImage(
    "https://example.org/image",
    picture as unknown as HTMLImageElement,
  );
  expect(picture.crossOrigin).toBe("anonymous");
  expect(picture.src).toBe("https://example.org/image");
  expect(await loading).toBe(picture as unknown as HTMLImageElement);
});

test("copy image loading fails when its source refuses anonymous access", async () => {
  const picture = {
    crossOrigin: null as string | null,
    src: "",
    decode: async () => {
      throw new Error("Image unavailable");
    },
  };
  const loading = loadCopyImage(
    "https://example.org/image",
    picture as unknown as HTMLImageElement,
  );
  await expect(loading).rejects.toThrow("Image unavailable");
});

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
