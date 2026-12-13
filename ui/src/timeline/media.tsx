import type { Media, PostIdentifier } from "@basalt/sdk";
import { useHost, useReveal, useSnapshotValue } from "@/host/context";
import { classes } from "@/styles/classes";
import { columnWidth } from "@/styles/images";
import { openPhotoLabel, Photo } from "./photo";
import { SensitiveCover } from "./sensitive";
import { singleRatio, sizedMedia } from "./slot";
import { Video } from "./video";

function cellPlacement(count: number, position: number): string | false {
  return count === 3 && position === 1 && "row-span-2";
}

export function PostMedia({
  media,
  className,
  cover,
}: {
  media: Media[];
  className?: string;
  cover?: PostIdentifier;
}) {
  const host = useHost();
  const width = useSnapshotValue((snapshot) => columnWidth[snapshot.preferences.layout.width]);
  const [isRevealed, reveal] = useReveal(cover ?? "");
  const visible = sizedMedia(media, width);
  const first = visible[0]?.item;
  if (!first) return null;
  const isSingle = visible.length === 1;
  const isCovered = cover !== undefined && !isRevealed;
  return (
    <div
      className={classes(
        "relative mt-space-2 grid gap-media-gap overflow-hidden rounded-media shadow-hairline",
        isSingle ? "max-h-media-tall w-full" : "aspect-media grid-cols-2",
        visible.length > 2 && "grid-rows-2",
        className,
      )}
      style={isSingle ? { aspectRatio: singleRatio(first) } : undefined}
    >
      {isCovered && <SensitiveCover onReveal={reveal} />}
      {visible.map(({ item, size }, position) => (
        <div
          key={`${position}-${item.source}`}
          className={classes(
            "relative min-h-0 overflow-hidden bg-surface-muted",
            isCovered && "pointer-events-none scale-sensitive blur-sensitive",
            cellPlacement(visible.length, position),
          )}
          {...(isCovered ? { "aria-hidden": true } : {})}
        >
          {item.kind === "photo" ? (
            <button
              type="button"
              aria-label={openPhotoLabel(item)}
              className="absolute inset-0 size-full cursor-pointer"
              onClick={(event) => {
                event.stopPropagation();
                event.currentTarget.focus();
                host.media.open(media, position);
              }}
            >
              <Photo photo={item} size={size} />
            </button>
          ) : (
            <Video video={item} size={size} />
          )}
        </div>
      ))}
    </div>
  );
}
