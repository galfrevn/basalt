import { expect, test } from "bun:test";
import type { HiddenEntry, Poll, PostEntry, Translation } from "@basalt/sdk";
import { renderToStaticMarkup } from "react-dom/server";
import { HostProvider } from "../host/context";
import { createTransport, snapshot } from "../host/double";
import { createHost } from "../host/host";
import { HiddenRow, hiddenChip } from "./hidden";
import { PostPoll, pollSummary } from "./poll";
import { Post } from "./post";
import { UnavailableQuote } from "./unavailable";

const poll: Poll = {
  choices: [
    { label: "Fix the slow path", votes: 698, share: 58, isLeading: true, isChosen: false },
    { label: "Add the feature", votes: 325, share: 27, isLeading: false, isChosen: true },
  ],
  votes: 1204,
  isFinal: true,
  endsAt: null,
};

function first(): PostEntry & { kind: "post" } {
  const entry = snapshot.feed.entries[0];
  if (entry?.kind !== "post") throw new Error("the double needs a first post");
  return entry;
}

async function host(changes: Partial<typeof snapshot> = {}) {
  const connection = createTransport();
  const application = createHost(connection);
  await application.start();
  connection.emit({ ...snapshot, ...changes });
  return application;
}

async function renderPost(entry: PostEntry, changes: Partial<typeof snapshot> = {}) {
  return renderToStaticMarkup(
    <HostProvider host={await host(changes)}>
      <Post entry={entry} position={1} total={1} isSelected={false} />
    </HostProvider>,
  );
}

test("a poll says how every choice did and whether it is over", () => {
  expect(pollSummary(poll)).toBe("1,204 votes · Final results");
});

test("a poll still open says how long is left", () => {
  const now = new Date("2026-01-01T00:00:00Z");
  const open = { ...poll, isFinal: false, endsAt: "2026-01-01T02:30:00Z" };
  expect(pollSummary(open, now)).toBe("1,204 votes · 2 hours left");
});

test("a poll choice is spoken with its share and the vote of the reader", async () => {
  const markup = renderToStaticMarkup(
    <HostProvider host={await host()}>
      <PostPoll poll={poll} post="first" />
    </HostProvider>,
  );
  expect(markup).toContain('aria-label="Fix the slow path, 58 percent, 698 votes"');
  expect(markup).toContain('aria-label="Add the feature, 27 percent, 325 votes, your vote"');
  expect(markup).toContain("58%");
});

test("a post whose quote is gone says so where the quote would be", () => {
  expect(renderToStaticMarkup(<UnavailableQuote />)).toContain("This post is unavailable.");
});

test("media marked sensitive is covered until the reader shows it", async () => {
  const entry = first();
  const markup = await renderPost({
    ...entry,
    post: {
      ...entry.post,
      isSensitive: true,
      media: [
        {
          kind: "photo",
          source: "https://example.com/photo",
          original: "https://example.com/original",
          width: 100,
          height: 50,
          description: null,
        },
      ],
    },
  });
  expect(markup).toContain("The author marked this as sensitive.");
  expect(markup).toContain("blur-sensitive");
});

test("a filtered row names the rule that hid the post", async () => {
  const hidden: HiddenEntry = {
    identifier: "first",
    entry: first(),
    reason: { kind: "word", word: "giveaway", source: "yours" },
  };
  const markup = renderToStaticMarkup(
    <HostProvider host={await host()}>
      <HiddenRow hidden={hidden}>
        <p>the post itself</p>
      </HiddenRow>
    </HostProvider>,
  );
  expect(markup).toContain("Contains a word you filter");
  expect(markup).toContain("“giveaway”");
  expect(markup).not.toContain("the post itself");
});

test("a filtered row shows which account was muted", () => {
  expect(hiddenChip({ identifier: "first", entry: first(), reason: { kind: "muted" } })).toBe(
    `@${first().post.author.handle}`,
  );
});

test("a post in another language offers the reader a translation", async () => {
  const entry = first();
  const markup = await renderPost({ ...entry, post: { ...entry.post, language: "Japanese" } });
  expect(markup).toContain("Translate post");
});

test("a post in the reading language offers no translation", async () => {
  const entry = first();
  const markup = await renderPost({ ...entry, post: { ...entry.post, language: "English" } });
  expect(markup).not.toContain("Translate post");
});

test("a post being translated says so while the text is on its way", async () => {
  const entry = first();
  const translation: Translation = {
    post: entry.post.identifier,
    source: "Japanese",
    text: "",
    phase: "translating",
  };
  const markup = await renderPost(
    { ...entry, post: { ...entry.post, language: "Japanese" } },
    { translations: [translation] },
  );
  expect(markup).toContain("Translating");
  expect(markup).toContain("shimmer");
});

test("a translated post shows the translation, where it came from and the way back", async () => {
  const entry = first();
  const translation: Translation = {
    post: entry.post.identifier,
    source: "Japanese",
    text: "Good morning",
    phase: "shown",
  };
  const markup = await renderPost(
    { ...entry, post: { ...entry.post, language: "Japanese", text: [] } },
    { translations: [translation] },
  );
  expect(markup).toContain("Good morning");
  expect(markup).toContain("Translated from Japanese by your model");
  expect(markup).toContain("Show original");
});

test("a wish that did not go through says which one and offers another try", async () => {
  const entry = first();
  const markup = await renderPost(entry, {
    outgoing: [{ target: "action", post: entry.post.identifier, kind: "like", delivery: "failed" }],
  });
  expect(markup).toContain("The like did not go through.");
  expect(markup).toContain("Try again");
});
