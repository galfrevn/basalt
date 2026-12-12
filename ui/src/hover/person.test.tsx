import type { Portrait } from "@basalt/sdk";
import { expect, test } from "bun:test";
import { renderToStaticMarkup } from "react-dom/server";
import { PersonCard } from "./person";

const known: Portrait = {
  identifier: "mara-identifier",
  name: "Mara Vale",
  handle: "maravale",
  avatar: null,
  isVerified: true,
  bio: [
    { kind: "text", text: "Quiet software with " },
    { kind: "mention", handle: "noawells", target: "https://example.org/noawells" },
  ],
  followers: 18_400,
  following: 312,
  isFollowingReader: true,
};

function text(markup: string): string {
  return markup
    .replace(/<[^>]+>/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

test("a person nobody cached shows only the handle", () => {
  expect(text(renderToStaticMarkup(<PersonCard handle="stranger" portrait={null} />))).toBe(
    "@stranger",
  );
});

test("a full portrait shows the name, mark, handle, follows you, bio and both counts", () => {
  const markup = renderToStaticMarkup(<PersonCard handle="maravale" portrait={known} />);
  expect(markup).toContain('aria-label="Verified"');
  expect(text(markup)).toContain(
    "Mara Vale @maravale Follows you Quiet software with @noawells 312 Following 18K Followers",
  );
});

test("a bio in a card has no links or buttons to tab into", () => {
  const markup = renderToStaticMarkup(<PersonCard handle="maravale" portrait={known} />);
  expect(markup).not.toMatch(/<a |<button /);
});

test("an author known only from a post shows no bio, counts or follows you", () => {
  const author: Portrait = {
    ...known,
    bio: [],
    followers: null,
    following: null,
    isFollowingReader: null,
  };
  const shown = text(renderToStaticMarkup(<PersonCard handle="maravale" portrait={author} />));
  expect(shown).toBe("MV Mara Vale @maravale");
});
