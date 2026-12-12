import type { Portrait } from "@basalt/sdk";
import { expect, test } from "bun:test";
import type { ReactElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { HostProvider } from "../host/context";
import { createTransport } from "../host/double";
import { createHost } from "../host/host";
import { hovercardWidth } from "../styles/images";
import { PersonCard } from "./person";

const known: Portrait = {
  identifier: "mara-identifier",
  name: "Mara Vale",
  handle: "maravale",
  avatar: null,
  banner: null,
  isVerified: true,
  bio: [
    { kind: "text", text: "Quiet software with " },
    { kind: "mention", handle: "noawells", target: "https://example.org/noawells" },
  ],
  location: "Lisbon, Portugal",
  followers: 18_400,
  following: 312,
  isFollowingReader: true,
};

function render(card: ReactElement, transport = createTransport()): string {
  return renderToStaticMarkup(<HostProvider host={createHost(transport)}>{card}</HostProvider>);
}

function text(markup: string): string {
  return markup
    .replace(/<[^>]+>/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

test("a person nobody cached shows only the handle", () => {
  expect(text(render(<PersonCard handle="stranger" portrait={null} />))).toBe("@stranger");
});

test("a full portrait shows the name, mark, handle, follows you, bio, location and both counts", () => {
  const markup = render(<PersonCard handle="maravale" portrait={known} />);
  expect(markup).toContain('aria-label="Verified"');
  expect(text(markup)).toContain(
    "Mara Vale @maravale Follows you Quiet software with @noawells Lisbon, Portugal 312 Following 18K Followers",
  );
});

test("a portrait with a banner draws it across the card above the avatar", () => {
  const transport = {
    ...createTransport(),
    image: (address: string, size: number) => `${address}#${size}`,
  };
  const markup = render(
    <PersonCard handle="maravale" portrait={{ ...known, banner: "mara-banner" }} />,
    transport,
  );
  expect(markup).toContain(`src="mara-banner#${hovercardWidth}"`);
  expect(markup.indexOf("mara-banner")).toBeLessThan(markup.indexOf("Mara Vale"));
  expect(render(<PersonCard handle="maravale" portrait={known} />)).not.toContain("<img");
});

test("a bio in a card has no links or buttons to tab into", () => {
  const markup = render(<PersonCard handle="maravale" portrait={known} />);
  expect(markup).not.toMatch(/<a |<button /);
});

test("an author known only from a post shows no bio, counts or follows you", () => {
  const author: Portrait = {
    ...known,
    bio: [],
    location: null,
    followers: null,
    following: null,
    isFollowingReader: null,
  };
  const shown = text(render(<PersonCard handle="maravale" portrait={author} />));
  expect(shown).toBe("MV Mara Vale @maravale");
});

test("a portrait's avatar is requested at the size the card draws it", () => {
  const transport = {
    ...createTransport(),
    image: (address: string, size: number) => `${address}#${size}`,
  };
  const portrait = { ...known, avatar: "mara-avatar" };
  const markup = render(<PersonCard portrait={portrait} handle="maravale" />, transport);
  expect(markup).toContain('src="mara-avatar#56"');
});
