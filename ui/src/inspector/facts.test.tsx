import { expect, test } from "bun:test";
import { renderToStaticMarkup } from "react-dom/server";
import { snapshot } from "@/host/double";
import { Facts } from "./facts";

test("post facts include times counts flags media links and filtering reason", () => {
  const entry = snapshot.feed.entries[0];
  if (!entry || entry.kind !== "post") throw new Error("Post unavailable");
  const post = {
    ...entry.post,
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
  const markup = renderToStaticMarkup(
    <Facts post={post} reason={{ kind: "word", word: "sample", source: "reader" }} />,
  );
  for (const text of [
    "2026-01-01T00:00:00.000Z",
    "100",
    "200",
    "original",
    "expanded",
    "Likes",
    "Liked",
    "sample",
  ])
    expect(markup).toContain(text);
  expect(markup).not.toContain(">Language<");
});
