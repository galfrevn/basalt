export type FontPurpose = "body" | "code";

const builtIn: Readonly<Record<string, string>> = {
  system: "var(--font-choice-system)",
  serif: "var(--font-choice-serif)",
  rounded: "var(--font-choice-rounded)",
  mono: "var(--font-choice-mono)",
};

const fallbacks: Readonly<Record<FontPurpose, string>> = {
  body: "var(--font-choice-system)",
  code: "var(--font-choice-mono)",
};

export function fontFamily(identifier: string, purpose: FontPurpose): string {
  const quoted = identifier.replaceAll("\\", "\\\\").replaceAll('"', '\\"');
  return builtIn[identifier] ?? `"${quoted}", ${fallbacks[purpose]}`;
}
