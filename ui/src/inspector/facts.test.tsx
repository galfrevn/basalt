import { expect, test } from "bun:test";
import { renderToStaticMarkup } from "react-dom/server";
import { snapshot } from "@/host/double";
import { Facts } from "./facts";

function text(markup: string): string {
  return markup
    .replace(/<\/d[td]>/g, " ")
    .replace(/<[^>]+>/g, "")
    .replace(/\s+/g, " ")
    .trim();
}

function samplePost() {
  const entry = snapshot.feed.entries[0];
  if (!entry || entry.kind !== "post") throw new Error("Post unavailable");
  return entry.post;
}

test("post facts count the media and the links and read the flags as yes or no", () => {
  const post = {
    ...samplePost(),
    counts: { ...samplePost().counts, likes: 2814 },
    media: [
      {
        kind: "photo" as const,
        source: "sample",
        original: "original",
        width: 100,
        height: 200,
        description: null,
      },
    ],
    text: [{ kind: "link" as const, label: "link", target: "expanded" }],
    isLiked: true,
  };
  const facts = text(
    renderToStaticMarkup(
      <Facts post={post} reason={{ kind: "word", word: "sample", source: "reader" }} />,
    ),
  );
  expect(facts).toContain("Created 2026-01-01T00:00:00.000Z");
  expect(facts).toContain("Media 1 Links 1");
  expect(facts).toContain("Likes 2,814");
  expect(facts).toContain("Liked yes Bookmarked no");
  expect(facts).toContain("Filtered word");
});

test("a post that nothing filtered says no", () => {
  const facts = text(renderToStaticMarkup(<Facts post={samplePost()} reason={null} />));
  expect(facts).toContain("Filtered no");
});
