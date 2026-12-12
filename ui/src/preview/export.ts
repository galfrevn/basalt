import type { Fragment, Post } from "@basalt/sdk";

function label(fragment: Fragment): string {
  if ("text" in fragment) return fragment.text;
  if (fragment.kind === "mention") return `@${fragment.handle.replace(/^@/, "")}`;
  if (fragment.kind === "tag") return `#${fragment.label.replace(/^#/, "")}`;
  return fragment.label;
}

function markdown(post: Post): string {
  const text = post.text.reduce((previous, fragment) => {
    if (fragment.kind === "code") return `${previous}\`${fragment.text}\``;
    if (fragment.kind === "codeBlock")
      return `${previous}${previous === "" || previous.endsWith("\n") ? "" : "\n"}\`\`\`${fragment.language ?? ""}\n${fragment.text}${fragment.text.endsWith("\n") ? "" : "\n"}\`\`\`\n`;
    if ("target" in fragment) return `${previous}[${label(fragment)}](${fragment.target})`;
    return previous + fragment.text;
  }, "");
  const media = post.media.map((item) => `\n\n![](${item.source})`).join("");
  const quote = post.quote
    ? `\n\n${markdown(post.quote)
        .split("\n")
        .map((line) => `> ${line}`)
        .join("\n")}`
    : "";
  return `${post.author.name} (@${post.author.handle}) · ${post.createdAt}\n\n${text}${media}${quote}\n\n${post.permalink}`;
}

export function previewExport(posts: Post[], format: "markdown" | "json"): string {
  if (format === "markdown") return posts.map(markdown).join("\n\n---\n\n");
  const records = posts.map((post) => ({
    identifier: post.identifier,
    author: { name: post.author.name, handle: post.author.handle },
    text: post.text.map(label).join(""),
    createdAt: post.createdAt,
    counts: post.counts,
    mediaUrls: post.media.map((media) => media.source),
    links: post.text.flatMap((fragment) => ("target" in fragment ? [fragment.target] : [])),
    quotedIdentifier: post.quote?.identifier ?? null,
  }));
  return JSON.stringify(records.length === 1 ? records[0] : records, null, 2);
}
