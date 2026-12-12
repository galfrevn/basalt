import type { Preview } from "@basalt/sdk";
import { expect, test } from "bun:test";
import type { ReactElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { HostProvider } from "../host/context";
import { createTransport } from "../host/double";
import { createHost } from "../host/host";
import { columnWidth, previewThumbnailSize } from "../styles/images";
import { LinkPreview, previewHeight } from "./preview";

const essay: Preview = {
  target: "https://essays.example.org/quiet-craft",
  domain: "essays.example.org",
  title: "The quiet craft of small tools",
  description: "Why the best software waits for you.",
  image: { kind: "large", address: "essay-photo" },
};

function render(card: ReactElement): string {
  const transport = {
    ...createTransport(),
    image: (address: string, size: number) => `${address}#${size}`,
  };
  return renderToStaticMarkup(<HostProvider host={createHost(transport)}>{card}</HostProvider>);
}

function text(markup: string): string {
  return markup
    .replace(/<[^>]+>/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

test("a large card shows its photo across the column above the title, summary and domain", () => {
  const markup = render(<LinkPreview preview={essay} isReadable={false} />);
  expect(markup).toContain(`src="essay-photo#${columnWidth.comfortable}"`);
  expect(markup.indexOf("essay-photo")).toBeLessThan(markup.indexOf(essay.title));
  expect(text(markup)).toBe(
    "The quiet craft of small tools Why the best software waits for you. essays.example.org",
  );
});

test("a summary card draws its thumbnail at the thumbnail size", () => {
  const preview: Preview = { ...essay, image: { kind: "thumbnail", address: "essay-thumbnail" } };
  const markup = render(<LinkPreview preview={preview} isReadable={false} />);
  expect(markup).toContain(`src="essay-thumbnail#${previewThumbnailSize}"`);
});

test("a card is one link to its target, labeled by its title and domain", () => {
  const markup = render(<LinkPreview preview={{ ...essay, image: null }} isReadable={false} />);
  expect(markup).not.toContain("<img");
  expect(markup).toContain(`href="${essay.target}"`);
  expect(markup).toContain('aria-label="The quiet craft of small tools, essays.example.org"');
});

test("reading the link here is offered only while the links plugin is on", () => {
  expect(render(<LinkPreview preview={essay} isReadable={false} />)).not.toContain("<button");
  expect(render(<LinkPreview preview={essay} isReadable />)).toContain(
    'aria-label="Read essays.example.org here"',
  );
});

test("a large card is estimated taller than a summary card, and no card adds nothing", () => {
  const summary: Preview = { ...essay, image: { kind: "thumbnail", address: "thumbnail" } };
  expect(previewHeight(essay)).toBeGreaterThan(previewHeight(summary));
  expect(previewHeight({ ...essay, image: null })).toBe(previewHeight(summary));
  expect(previewHeight(null)).toBe(0);
});
