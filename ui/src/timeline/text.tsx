import type { Fragment } from "@basalt/sdk";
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
              void host.links.open(fragment.target);
            }}
          >
            {label}
          </a>
        );
      })}
    </ExpandableText>
  );
}
