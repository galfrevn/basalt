import type { Post } from "@basalt/sdk";
import {
  Bookmark,
  EyeOff,
  FileCode2,
  Link,
  MessageCircle,
  Repeat2,
  Share,
  Sparkles,
  Languages,
  Code2,
  VolumeX,
} from "lucide-react";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/arc/popover/popover";
import { Kbd } from "@/components/arc/kbd/kbd";
import { useHost } from "@/host/context";

function keysOf(identifier: string): readonly string[] | undefined {
  const host = useHost();
  const command = host.commands.list().find((candidate) => candidate.identifier === identifier);
  return command?.keys;
}

interface MenuAction {
  kind: "action";
  label: string;
  icon: typeof MessageCircle;
  commandId: string;
  shortcut: readonly string[] | undefined;
}

interface MenuSeparator {
  kind: "separator";
}

type Entry = MenuAction | MenuSeparator;

export function PostMenu({ post, children }: { post: Post; children: React.ReactNode }) {
  const host = useHost();
  const assistantShortcut = keysOf("assistant.explain");
  const inspectorShortcut = keysOf("inspector.toggle");
  const isAssistantEnabled = assistantShortcut !== undefined;
  const isInspectorEnabled = inspectorShortcut !== undefined;

  const entries: Entry[] = [
    {
      kind: "action",
      label: "Reply",
      icon: MessageCircle,
      commandId: "post.reply",
      shortcut: keysOf("post.reply"),
    },
    {
      kind: "action",
      label: "Repost",
      icon: Repeat2,
      commandId: "post.repost",
      shortcut: keysOf("post.repost"),
    },
    {
      kind: "action",
      label: "Bookmark",
      icon: Bookmark,
      commandId: "post.bookmark",
      shortcut: keysOf("post.bookmark"),
    },
    { kind: "separator" },
    {
      kind: "action",
      label: "Copy link",
      icon: Link,
      commandId: "share.link",
      shortcut: keysOf("share.link"),
    },
    {
      kind: "action",
      label: "Copy as Markdown",
      icon: FileCode2,
      commandId: "share.markdown",
      shortcut: keysOf("share.markdown"),
    },
    {
      kind: "action",
      label: "Open in browser",
      icon: Share,
      commandId: "post.browse",
      shortcut: keysOf("post.browse"),
    },
  ];

  if (isAssistantEnabled || isInspectorEnabled) {
    entries.push({ kind: "separator" });
  }

  if (isAssistantEnabled) {
    entries.push({
      kind: "action",
      label: "Explain",
      icon: Sparkles,
      commandId: "assistant.explain",
      shortcut: assistantShortcut,
    });
    entries.push({
      kind: "action",
      label: "Translate",
      icon: Languages,
      commandId: "assistant.translate",
      shortcut: undefined,
    });
  }

  if (isInspectorEnabled) {
    entries.push({
      kind: "action",
      label: "Inspect",
      icon: Code2,
      commandId: "inspector.toggle",
      shortcut: inspectorShortcut,
    });
  }

  entries.push({ kind: "separator" });
  entries.push({
    kind: "action",
    label: "Hide this post",
    icon: EyeOff,
    commandId: "quiet.hide",
    shortcut: keysOf("quiet.hide"),
  });
  entries.push({
    kind: "action",
    label: `Mute @${post.author.handle}`,
    icon: VolumeX,
    commandId: "quiet.mute",
    shortcut: keysOf("quiet.mute"),
  });

  return (
    <Popover>
      <PopoverTrigger asChild>{children}</PopoverTrigger>
      <PopoverContent
        className="w-[260px] border-none! bg-[#1C1F23]! px-[4px]! py-[4px]! text-left"
        align="start"
        sideOffset={4}
        style={{
          boxShadow: "inset 0 0 0 1px #2F3336, 0 16px 40px rgba(0,0,0,.65)",
        }}
      >
        {entries.map((entry, index) => {
          if (entry.kind === "separator") {
            return (
              <div
                key={"sep-" + String(index)}
                role="separator"
                className="mx-[6px] my-1 h-px bg-[#2F3336]"
              />
            );
          }
          const shortcut = entry.shortcut;
          return (
            <button
              key={entry.commandId}
              type="button"
              role="menuitem"
              className="flex h-8 cursor-pointer items-center gap-[10px] rounded-item px-[10px] text-[13px] text-foreground hover:bg-[#202327]"
              onClick={() => {
                void host.commands.run(entry.commandId);
              }}
            >
              <entry.icon
                className="size-[15px] shrink-0 text-[#8B9096]"
                strokeWidth={1.75}
                aria-hidden="true"
              />
              <span className="flex-1 whitespace-nowrap">{entry.label}</span>
              {shortcut && shortcut.length > 0 && shortcut[0] !== undefined && (
                <Kbd keys={shortcut[0]} size="sm" />
              )}
            </button>
          );
        })}
      </PopoverContent>
    </Popover>
  );
}
