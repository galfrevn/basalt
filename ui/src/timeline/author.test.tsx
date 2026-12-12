import { expect, test } from "bun:test";
import type { ReactNode } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { HostProvider } from "../host/context";
import { snapshot } from "../host/double";
import { createHost } from "../host/host";
import { createPreview } from "../host/preview";
import { Reader } from "../screens/reader";
import { Post } from "./post";
import { Quote } from "./quote";

const entry = snapshot.feed.entries[0];
if (entry?.kind !== "post") throw new Error("the double needs a first post");

function profileButtons(element: ReactNode) {
  const host = createHost(createPreview());
  const markup = renderToStaticMarkup(<HostProvider host={host}>{element}</HostProvider>);
  const buttons = markup.match(/<button[^>]*aria-label="Open the profile of Reader"[^>]*>/g) ?? [];
  return {
    tabStops: buttons.filter((button) => !button.includes('tabindex="-1"')),
    hiddenFromSpeech: buttons.filter((button) => button.includes('aria-hidden="true"')),
  };
}

test("a post reaches its author's profile through one tab stop", () => {
  const { tabStops, hiddenFromSpeech } = profileButtons(
    <Post entry={entry} position={1} total={1} isSelected={false} />,
  );
  expect(tabStops).toHaveLength(1);
  expect(tabStops[0]).not.toContain("aria-hidden");
  expect(hiddenFromSpeech).toHaveLength(1);
});

test("a quoted post reaches its author's profile through one tab stop", () => {
  const { tabStops } = profileButtons(<Quote post={entry.post} />);
  expect(tabStops).toHaveLength(1);
});

test("an avatar shown without the author's name stays a labeled tab stop", () => {
  const { tabStops, hiddenFromSpeech } = profileButtons(<Reader posts={[entry.post]} />);
  expect(tabStops).toHaveLength(1);
  expect(hiddenFromSpeech).toHaveLength(0);
});
