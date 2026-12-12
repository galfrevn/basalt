import type { Post } from "@basalt/sdk";
import { Link2 } from "lucide-react";
import { memo } from "react";
import { useHost, useSnapshotValue } from "@/host/context";
import { linkAnchor } from "@/host/hover";
import { readableLink } from "@/host/linked";
import { iconSize, stroke } from "@/styles/icons";
import { LinkPreview } from "./preview";

export function linkParts(address: string): { site: string; path: string } {
  try {
    const url = new URL(address);
    const path = `${url.pathname}${url.search}`;
    return { site: url.hostname.replace(/^www\./, ""), path: path === "/" ? "" : path };
  } catch {
    return { site: address, path: "" };
  }
}

export const PostLink = memo(function PostLink({ post }: { post: Post }) {
  const host = useHost();
  const isEnabled = useSnapshotValue(
    (snapshot) => !snapshot.preferences.disabledPlugins.includes("links"),
  );
  if (post.preview !== null) return <LinkPreview preview={post.preview} isReadable={isEnabled} />;
  const address = readableLink(post);
  if (!isEnabled || address === null) return null;
  const { site, path } = linkParts(address);
  return (
    <div className="mt-space-3 flex min-w-0 items-center gap-space-2 rounded-surface border border-border py-space-1 pr-space-1 pl-space-3 text-sm">
      <Link2
        className="shrink-0 text-secondary"
        size={iconSize.small}
        strokeWidth={stroke.regular}
        aria-hidden="true"
      />
      <a
        href={address}
        {...linkAnchor(address)}
        className="min-w-0 flex-1 truncate text-secondary hover:underline"
        onClick={(event) => {
          event.preventDefault();
          event.stopPropagation();
          if (event.altKey) host.links.read(address);
          else void host.links.open(address);
        }}
      >
        <span className="text-foreground">{site}</span>
        {path}
      </a>
      <button
        type="button"
        className="shrink-0 cursor-pointer rounded-pill px-space-3 py-space-1 font-bold text-accent transition-colors ease-standard hover:bg-accent-subtle motion-reduce:transition-none"
        aria-label={`Read ${site} here`}
        onClick={(event) => {
          event.stopPropagation();
          host.links.read(address);
        }}
      >
        Read here
      </button>
    </div>
  );
});
