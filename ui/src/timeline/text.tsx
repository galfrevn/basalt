import type { Fragment } from "@basalt/sdk";
import { ExpandableText } from "@/components/arc/expandable-text/expandable-text";
import { useHost } from "@/host/context";
import { classes } from "@/styles/classes";

const clampedLines = 8;

function label(fragment: Extract<Fragment, { target: string }>): string {
  if (fragment.kind === "link") return fragment.label;
  const prefix = fragment.kind === "mention" ? "@" : "#";
  const raw = fragment.kind === "mention" ? fragment.handle : fragment.label;
  return raw.startsWith(prefix) ? raw : `${prefix}${raw}`;
}

export function hasText(fragments: Fragment[]): boolean {
  return fragments.some((fragment) => fragment.kind !== "text" || fragment.text.trim() !== "");
}

export function Fragments({ fragments }: { fragments: Fragment[] }) {
  const host = useHost();
  return fragments.map((fragment, position) =>
    fragment.kind === "text" ? (
      <span key={position}>{fragment.text}</span>
    ) : fragment.kind === "code" ? (
      <code key={position} className="rounded-control bg-surface-muted px-space-1 font-mono">
        {fragment.text}
      </code>
    ) : fragment.kind === "codeBlock" ? (
      <span
        key={position}
        className="my-space-2 block min-w-0 rounded-control bg-surface-muted p-space-2"
      >
        <button
          type="button"
          className="block cursor-pointer text-xs text-secondary hover:text-foreground"
          onClick={(event) => {
            event.stopPropagation();
            void host.share
              .copy(fragment.text)
              .catch(() => host.failure.set("The code could not be copied."));
          }}
        >
          Copy
        </button>
        <code
          className="block overflow-x-auto whitespace-pre font-mono"
          tabIndex={0}
          aria-label={fragment.language ? `${fragment.language} code` : "Code block"}
        >
          {fragment.text}
        </code>
      </span>
    ) : (
      <a
        key={position}
        href={fragment.target}
        className="text-link underline-offset-2 hover:underline"
        onClick={(event) => {
          event.preventDefault();
          event.stopPropagation();
          if (fragment.kind === "mention")
            host.navigation.open({ kind: "profile", handle: fragment.handle, tab: "posts" });
          else void host.links.open(fragment.target);
        }}
      >
        {label(fragment)}
      </a>
    ),
  );
}

export function PostText({ fragments, className }: { fragments: Fragment[]; className?: string }) {
  if (!hasText(fragments)) return null;
  return (
    <ExpandableText
      className={classes(
        "text-base! text-foreground! [&>button]:text-link! [&>button]:font-normal!",
        className,
      )}
      lines={clampedLines}
      moreLabel="Show more"
      lessLabel="Show less"
    >
      <div className="whitespace-pre-wrap wrap-break-word">
        <Fragments fragments={fragments} />
      </div>
    </ExpandableText>
  );
}
