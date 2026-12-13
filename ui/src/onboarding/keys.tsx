import { useEffect, useState } from "react";
import { useHost } from "@/host/context";
import { chordOf, parseKeys } from "@/host/keys";
import { capsOf, Keycap } from "./keycap";
import { Sample } from "./sample";

export interface Practice {
  readonly isSelected: boolean;
  readonly isLiked: boolean;
  readonly isBookmarked: boolean;
  readonly tried: ReadonlySet<string>;
}

export const untried: Practice = {
  isSelected: false,
  isLiked: false,
  isBookmarked: false,
  tried: new Set(),
};

export function afterCommand(practice: Practice, identifier: string): Practice {
  const tried = new Set(practice.tried).add(identifier);
  switch (identifier) {
    case "selection.next":
      return { ...practice, tried, isSelected: true };
    case "selection.previous":
      return { ...practice, tried, isSelected: false };
    case "post.like":
      return {
        ...practice,
        tried,
        isLiked: practice.isSelected ? !practice.isLiked : practice.isLiked,
      };
    case "post.bookmark":
      return {
        ...practice,
        tried,
        isBookmarked: practice.isSelected ? !practice.isBookmarked : practice.isBookmarked,
      };
    default:
      return { ...practice, tried };
  }
}

const lessons: readonly { readonly commands: readonly string[]; readonly label: string }[] = [
  { commands: ["selection.next", "selection.previous"], label: "Move between posts" },
  { commands: ["post.open"], label: "Open the post" },
  { commands: ["post.browse"], label: "Open it in the browser" },
  { commands: ["post.like", "post.bookmark"], label: "Like and bookmark" },
  { commands: ["theme.toggle"], label: "Switch theme" },
  { commands: ["panel.filtered"], label: "Show what was filtered" },
  { commands: ["palette.toggle"], label: "Reach every command" },
];

const invited = "selection.next";

export function KeysStep() {
  const host = useHost();
  const [practice, setPractice] = useState(untried);
  const [held, setHeld] = useState<string | null>(null);
  useEffect(() => {
    const press = (event: KeyboardEvent) => {
      if (event.repeat) return;
      const chord = chordOf(event);
      const command = chord === undefined ? undefined : host.commands.bound(chord);
      if (command === undefined) return;
      setHeld(command.identifier);
      setPractice((current) => afterCommand(current, command.identifier));
    };
    const release = () => setHeld(null);
    window.addEventListener("keydown", press);
    window.addEventListener("keyup", release);
    window.addEventListener("blur", release);
    return () => {
      window.removeEventListener("keydown", press);
      window.removeEventListener("keyup", release);
      window.removeEventListener("blur", release);
    };
  }, [host]);
  const chordFor = (identifier: string) => {
    const written = host.commands.list().find((command) => command.identifier === identifier)
      ?.keys[0];
    return written === undefined ? undefined : parseKeys(written);
  };
  return (
    <>
      <div className="grid grid-cols-2 gap-x-space-8 gap-y-control-inset">
        {lessons.map((lesson) => (
          <div key={lesson.label} className="flex items-center gap-control-inset">
            <span className="flex min-w-keys gap-snug">
              {lesson.commands.map((identifier) => {
                const chord = chordFor(identifier);
                if (chord === undefined) return null;
                const isLit =
                  held === identifier || (identifier === invited && !practice.tried.has(invited));
                return capsOf(chord).map((cap) => (
                  <Keycap key={`${identifier}-${cap}`} cap={cap} isLit={isLit} />
                ));
              })}
            </span>
            <span className="text-sm text-foreground">{lesson.label}</span>
          </div>
        ))}
      </div>
      <Sample
        isSelected={practice.isSelected}
        isLiked={practice.isLiked}
        isBookmarked={practice.isBookmarked}
      />
    </>
  );
}
