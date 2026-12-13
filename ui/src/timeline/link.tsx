import type { Post } from "@basalt/sdk";
import { memo } from "react";
import { useHost, useSnapshotValue } from "@/host/context";
import { linkAnchor } from "@/host/hover";
import { readableLink } from "@/host/linked";
import { classes } from "@/styles/classes";
import { iconSize, stroke } from "@/styles/icons";
import { LinkPreview } from "./preview";
import { Icon } from "@/components/icon";
import { glyph } from "@/styles/glyphs";

export function linkParts(address: string): { site: string; path: string } {
  try {
    const url = new URL(address);
    const path = `${url.pathname}${url.search}`;
    return { site: url.hostname.replace(/^www\./, ""), path: path === "/" ? "" : path };
  } catch {
    return { site: address, path: "" };
  }
}

export const PostLink = memo(function PostLink({
  post,
  hasSpaceAbove = true,
}: {
  post: Post;
  hasSpaceAbove?: boolean;
}) {
  const host = useHost();
  const isEnabled = useSnapshotValue(
    (snapshot) => !snapshot.preferences.disabledPlugins.includes("links"),
  );
  if (post.preview !== null) return <LinkPreview preview={post.preview} isReadable={isEnabled} />;
  const address = readableLink(post);
  if (!isEnabled || address === null) return null;
  const { site, path } = linkParts(address);
  return (
    <div
      className={classes(
        "flex min-w-0 items-center gap-space-3 rounded-media py-cozy pr-cozy pl-space-3 text-sm shadow-ring",
        hasSpaceAbove && "mt-space-2",
      )}
    >
      <span
        className="grid size-thumbnail-small shrink-0 place-items-center rounded-control bg-surface-raised text-secondary"
        aria-hidden="true"
      >
        <Icon glyph={glyph.link} size={iconSize.small} strokeWidth={stroke.regular} />
      </span>
      <a
        href={address}
        {...linkAnchor(address)}
        className="flex min-w-0 flex-1 flex-col hover:underline"
        onClick={(event) => {
          event.preventDefault();
          event.stopPropagation();
          if (event.altKey) host.links.read(address);
          else void host.links.open(address);
        }}
      >
        <span className="truncate font-semibold text-foreground">{site}</span>
        <span className="truncate text-xs text-muted">{path}</span>
      </a>
      <button
        type="button"
        className="pressable flex h-title-action shrink-0 cursor-pointer items-center rounded-pill bg-accent-subtle px-space-3 text-xs font-semibold text-accent transition-colors ease-standard hover:bg-accent hover:text-accent-foreground motion-reduce:transition-none"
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
