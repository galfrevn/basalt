import type { ListedCommand } from "@/host/commands";
import { glyph, type Glyph } from "@/styles/glyphs";

type MenuAction =
  | { readonly kind: "command"; readonly command: string }
  | { readonly kind: "words" };

export interface MenuItem {
  readonly label: string;
  readonly icon: Glyph;
  readonly caption: string | null;
  readonly action: MenuAction;
}

interface Definition {
  readonly command: string | null;
  readonly label: string;
  readonly icon: Glyph;
}

const modifiers = new Map([
  ["mod", "⌘"],
  ["ctrl", "⌃"],
  ["alt", "⌥"],
  ["shift", "⇧"],
]);

export function captionOf(keys: readonly string[]): string | null {
  const chord = keys.find((key) => !key.includes(" "));
  if (chord === undefined) return null;
  return chord
    .split("+")
    .map((part) => modifiers.get(part) ?? part.toUpperCase())
    .join("");
}

export function menuGroups(
  commands: readonly ListedCommand[],
  handle: string,
): readonly (readonly MenuItem[])[] {
  const definitions: readonly (readonly Definition[])[] = [
    [
      { command: "post.reply", label: "Reply", icon: glyph.reply },
      { command: "post.repost", label: "Repost", icon: glyph.repost },
      { command: "post.bookmark", label: "Bookmark", icon: glyph.bookmark },
    ],
    [
      { command: "share.link", label: "Copy link", icon: glyph.link },
      { command: "share.markdown", label: "Copy as Markdown", icon: glyph.copy },
      { command: "post.browse", label: "Open in browser", icon: glyph.outward },
    ],
    [
      { command: "assistant.explain", label: "Explain", icon: glyph.sparkle },
      { command: "assistant.translate", label: "Translate", icon: glyph.languages },
      { command: "inspector.toggle", label: "Inspect", icon: glyph.code },
    ],
    [
      { command: "quiet.hide", label: "Hide this post", icon: glyph.hidden },
      { command: "quiet.mute", label: `Mute @${handle}`, icon: glyph.mute },
      { command: null, label: "Filter a word from this post…", icon: glyph.funnel },
    ],
  ];
  return definitions
    .map((group) =>
      group.flatMap((definition): MenuItem[] => {
        const { command, label, icon } = definition;
        if (command === null) return [{ label, icon, caption: null, action: { kind: "words" } }];
        const listed = commands.find((candidate) => candidate.identifier === command);
        if (listed === undefined) return [];
        return [
          { label, icon, caption: captionOf(listed.keys), action: { kind: "command", command } },
        ];
      }),
    )
    .filter((group) => group.length > 0);
}
