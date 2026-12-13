import {
  ArrowUpRight,
  Bookmark,
  Code,
  Copy,
  EyeOff,
  Filter,
  Languages,
  Link,
  MessageCircle,
  Repeat2,
  Sparkle,
  VolumeX,
  type LucideIcon,
} from "lucide-react";
import type { ListedCommand } from "@/host/commands";

export type MenuAction =
  | { readonly kind: "command"; readonly command: string }
  | { readonly kind: "words" };

export interface MenuItem {
  readonly label: string;
  readonly icon: LucideIcon;
  readonly caption: string | null;
  readonly action: MenuAction;
}

interface Definition {
  readonly command: string | null;
  readonly label: string;
  readonly icon: LucideIcon;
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
      { command: "post.reply", label: "Reply", icon: MessageCircle },
      { command: "post.repost", label: "Repost", icon: Repeat2 },
      { command: "post.bookmark", label: "Bookmark", icon: Bookmark },
    ],
    [
      { command: "share.link", label: "Copy link", icon: Link },
      { command: "share.markdown", label: "Copy as Markdown", icon: Copy },
      { command: "post.browse", label: "Open in browser", icon: ArrowUpRight },
    ],
    [
      { command: "assistant.explain", label: "Explain", icon: Sparkle },
      { command: "assistant.translate", label: "Translate", icon: Languages },
      { command: "inspector.toggle", label: "Inspect", icon: Code },
    ],
    [
      { command: "quiet.hide", label: "Hide this post", icon: EyeOff },
      { command: "quiet.mute", label: `Mute @${handle}`, icon: VolumeX },
      { command: null, label: "Filter a word from this post…", icon: Filter },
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
