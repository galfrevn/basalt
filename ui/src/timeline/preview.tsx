import type { Preview } from "@basalt/sdk";
import { Link2 } from "lucide-react";
import { SizedImage } from "@/components/image";
import { useHost, useSnapshotValue } from "@/host/context";
import { classes } from "@/styles/classes";
import { iconSize, stroke } from "@/styles/icons";
import { columnWidth, previewThumbnailSize } from "@/styles/images";

const estimatedHeight = { large: 360, compact: 124 };
const readLabel = "Read here";
const readShape = "shrink-0 rounded-pill px-space-3 py-space-1 text-sm font-bold";

export function previewHeight(preview: Preview | null): number {
  if (preview === null) return 0;
  return preview.image?.kind === "large" ? estimatedHeight.large : estimatedHeight.compact;
}

export function previewLabel(preview: Preview): string {
  return `${preview.title}, ${preview.domain}`;
}

export function LinkPreview({ preview, isReadable }: { preview: Preview; isReadable: boolean }) {
  const host = useHost();
  const width = useSnapshotValue((snapshot) => columnWidth[snapshot.preferences.layout.width]);
  const { image } = preview;
  return (
    <div className="relative mt-space-3 overflow-hidden rounded-media border border-border transition-colors ease-standard hover:bg-hover motion-reduce:transition-none">
      <a
        href={preview.target}
        aria-label={previewLabel(preview)}
        className={classes(
          "flex min-w-0 [--focus-outline-offset:var(--focus-outline-inset)]",
          image?.kind === "large" ? "flex-col" : "min-h-preview-thumbnail",
        )}
        onClick={(event) => {
          event.preventDefault();
          event.stopPropagation();
          if (event.altKey) host.links.read(preview.target);
          else void host.links.open(preview.target);
        }}
      >
        {image?.kind === "large" && (
          <SizedImage
            className="aspect-preview w-full border-b border-border object-cover"
            address={image.address}
            size={width}
            alt=""
          />
        )}
        {image?.kind === "thumbnail" && (
          <SizedImage
            className="w-preview-thumbnail shrink-0 self-stretch border-r border-border object-cover"
            address={image.address}
            size={previewThumbnailSize}
            alt=""
          />
        )}
        <span className="flex min-w-0 flex-1 flex-col gap-space-1 px-space-3 py-space-2">
          <span className="line-clamp-2 text-base font-bold text-foreground">{preview.title}</span>
          {preview.description && (
            <span className="line-clamp-2 text-sm text-secondary">{preview.description}</span>
          )}
          <span className="mt-auto flex min-w-0 items-center gap-space-1 text-sm text-secondary">
            <Link2
              className="shrink-0"
              size={iconSize.small}
              strokeWidth={stroke.regular}
              aria-hidden="true"
            />
            <span className="min-w-0 flex-1 truncate">{preview.domain}</span>
            {isReadable && (
              <span className={classes(readShape, "invisible")} aria-hidden="true">
                {readLabel}
              </span>
            )}
          </span>
        </span>
      </a>
      {isReadable && (
        <button
          type="button"
          className={classes(
            readShape,
            "absolute right-space-3 bottom-space-2 cursor-pointer text-accent transition-colors ease-standard hover:bg-accent-subtle motion-reduce:transition-none",
          )}
          aria-label={`Read ${preview.domain} here`}
          onClick={(event) => {
            event.stopPropagation();
            host.links.read(preview.target);
          }}
        >
          {readLabel}
        </button>
      )}
    </div>
  );
}
