import type { Fragment } from "@basalt/sdk";
import { openUrl } from "@tauri-apps/plugin-opener";
import { ExpandableText } from "@/components/arc/expandable-text/expandable-text";
import { useHost } from "@/host/context";

export function PostText({ fragments }: { fragments: Fragment[] }) {
  const host = useHost();
  return (
    <ExpandableText className="post-text" lines={6}>
      {fragments.map((fragment, position) => {
        if (fragment.kind === "text") return <span key={position}>{fragment.text}</span>;
        const label = fragment.kind === "mention" ? fragment.handle : fragment.label;
        return (
          <a
            key={position}
            href={fragment.target}
            onClick={(event) => {
              event.preventDefault();
              event.stopPropagation();
              const opening =
                "__TAURI_INTERNALS__" in window
                  ? openUrl(fragment.target)
                  : Promise.resolve(window.open(fragment.target, "_blank", "noopener,noreferrer"));
              void opening.catch(() => host.failure.set("The link could not be opened."));
            }}
          >
            {label}
          </a>
        );
      })}
    </ExpandableText>
  );
}
