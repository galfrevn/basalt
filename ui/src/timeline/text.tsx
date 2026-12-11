import type { Fragment } from "@basalt/sdk";
import { useHost } from "@/host/context";
import { classes } from "@/styles/classes";

export function PostText({ fragments, className }: { fragments: Fragment[]; className?: string }) {
  const host = useHost();
  return (
    <div
      className={classes(
        "mt-space-1 whitespace-pre-wrap break-words text-base text-foreground",
        className,
      )}
    >
      {fragments.map((fragment, position) => {
        if (fragment.kind === "text") return <span key={position}>{fragment.text}</span>;
        const raw = fragment.kind === "mention" ? fragment.handle : fragment.label;
        const prefix = fragment.kind === "mention" ? "@" : fragment.kind === "tag" ? "#" : "";
        const label = prefix && !raw.startsWith(prefix) ? `${prefix}${raw}` : raw;
        return (
          <a
            key={position}
            href={fragment.target}
            className="text-accent underline-offset-2 hover:underline"
            onClick={(event) => {
              event.preventDefault();
              event.stopPropagation();
              void host.links.open(fragment.target);
            }}
          >
            {label}
          </a>
        );
      })}
    </div>
  );
}
