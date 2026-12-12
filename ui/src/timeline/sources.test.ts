import type { Author, Media, Post } from "@basalt/sdk";
import { expect, test } from "bun:test";
import { previewThumbnailSize } from "@/styles/images";
import { postSources } from "./sources";

function author(handle: string, avatar: string | null): Author {
  return { identifier: handle, name: handle, handle, avatar, isVerified: false };
}

function photo(name: string, width: number, height: number): Media {
  return {
    kind: "photo",
    source: name,
    original: name,
    width,
    height,
    description: null,
  } as Media;
}

function post(fields: Partial<Post>): Post {
  return {
    identifier: "post",
    author: author("writer", "writer.jpg"),
    media: [],
    quote: null,
    preview: null,
    ...fields,
  } as Post;
}

const image = (address: string, size: number) => `${address}@${size}`;

test("a post row warms its avatar, its photos at their grid sizes and its quote", () => {
  const sources = postSources(
    post({
      media: [photo("left.jpg", 1600, 900), photo("right.jpg", 1600, 900)],
      quote: post({
        identifier: "quoted",
        author: author("quoted", "quoted.jpg"),
        media: [photo("quoted-photo.jpg", 1600, 900)],
      }),
    }),
    600,
    false,
    image,
  );
  expect(sources).toEqual([
    "writer.jpg@40",
    "left.jpg@600",
    "right.jpg@600",
    "quoted.jpg@20",
    "quoted-photo.jpg@600",
  ]);
});

test("a compact line warms only the avatar it shows", () => {
  expect(postSources(post({ media: [photo("hidden.jpg", 1600, 900)] }), 600, true, image)).toEqual([
    "writer.jpg@28",
  ]);
});

test("an author without an avatar adds nothing", () => {
  expect(postSources(post({ author: author("plain", null) }), 600, false, image)).toEqual([]);
});

test("a link card warms its picture at the size the card draws it", () => {
  const card = { target: "https://example.com/essay", domain: "example.com", title: "Essay" };
  const large = post({
    preview: { ...card, description: null, image: { kind: "large", address: "card.jpg" } },
  });
  const thumbnail = post({
    preview: { ...card, description: null, image: { kind: "thumbnail", address: "thumb.jpg" } },
  });
  expect(postSources(large, 600, false, image)).toEqual(["writer.jpg@40", "card.jpg@600"]);
  expect(postSources(thumbnail, 600, false, image)).toEqual([
    "writer.jpg@40",
    `thumb.jpg@${previewThumbnailSize}`,
  ]);
});
