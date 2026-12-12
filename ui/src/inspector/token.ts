export interface Token {
  kind: "key" | "string" | "number" | "literal" | "punctuation";
  text: string;
}

export function tokenize(input: string): Token[] {
  const parts =
    input.match(
      /"(?:\\.|[^"\\])*"|-?(?:0|[1-9]\d*)(?:\.\d+)?(?:[eE][+-]?\d+)?|true|false|null|\s+|[^\s]/g,
    ) ?? [];
  return parts.map((text, position) => {
    let kind: Token["kind"] = "punctuation";
    if (text.startsWith('"')) {
      const following = parts.slice(position + 1).find((part) => !/^\s+$/.test(part));
      kind = following === ":" ? "key" : "string";
    } else if (/^-?\d/.test(text)) kind = "number";
    else if (/^(true|false|null)$/.test(text)) kind = "literal";
    return { kind, text };
  });
}
