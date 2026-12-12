import type { Article, Inline } from "@basalt/sdk";

function text(value: string): Inline {
  return { kind: "text", text: value };
}

export function isUnreadable(address: string): boolean {
  return new URL(address).pathname.startsWith("/guides/");
}

export function sampleArticle(address: string): Article {
  return {
    address,
    title: "The quiet interface",
    byline: "Ellis Reed",
    published: "2026-11-28",
    site: "Example Journal",
    image: {
      source: "https://picsum.photos/seed/quiet-lead/1200/630",
      description: null,
      width: 1200,
      height: 630,
    },
    minutes: 4,
    blocks: [
      {
        kind: "paragraph",
        inlines: [
          text("Most software asks for attention it has not earned. "),
          { kind: "emphasis", text: "Quiet interfaces" },
          text(
            " do the opposite: they wait, they remember where you were, and they get out of the way the moment you start reading.",
          ),
        ],
      },
      {
        kind: "paragraph",
        inlines: [
          text("We spent a year watching how people read on their computers. A "),
          { kind: "link", text: "short survey", target: "https://example.org/notes/survey" },
          text(
            " found the same pattern in every office and kitchen table: within a minute of opening something to read, the screen offers three other things to do instead.",
          ),
        ],
      },
      { kind: "heading", level: 2, inlines: [text("What quiet means")] },
      {
        kind: "paragraph",
        inlines: [
          text("Quiet is not the same as empty. A quiet tool can be "),
          { kind: "strong", text: "dense with information" },
          text(
            ", as long as that information stays still until the reader reaches for it. The difference is who decides when something on the screen changes.",
          ),
        ],
      },
      {
        kind: "list",
        isOrdered: false,
        items: [
          [text("No badges that count what you missed.")],
          [text("No motion unless you asked for it.")],
          [
            text("Shortcuts for everything, like "),
            { kind: "code", text: "j" },
            text(" and "),
            { kind: "code", text: "k" },
            text("."),
          ],
        ],
      },
      {
        kind: "quote",
        paragraphs: [
          [
            text(
              "A tool should be a window, not a billboard. It should show you the world and then step aside.",
            ),
          ],
        ],
      },
      {
        kind: "figure",
        source: "https://picsum.photos/seed/quiet-desk/1200/800",
        description: "A desk with a single lamp and a notebook.",
        width: 1200,
        height: 800,
      },
      { kind: "heading", level: 2, inlines: [text("Saying no, one reason at a time")] },
      {
        kind: "paragraph",
        inlines: [
          text(
            "Building this way is harder than it sounds. Every team has a reason to interrupt: a feature to announce, a number to raise, a habit to form. Saying no to each of them is the actual work of making something calm.",
          ),
        ],
      },
      { kind: "code", text: "fn read(post: &Post) {\n    show(post);\n}" },
      {
        kind: "paragraph",
        inlines: [
          text(
            "The example above is the whole idea in code. Reading a post should show the post and nothing else. Anything more, from a sound to a suggestion, should wait until the reader asks for it.",
          ),
        ],
      },
      {
        kind: "paragraph",
        inlines: [
          text(
            "If you build software for reading, remove one interruption this week. Then watch what your readers do with the attention you gave back.",
          ),
        ],
      },
    ],
  };
}
