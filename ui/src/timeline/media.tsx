import type { Media } from "@basalt/sdk";
import { Play } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { prefersReducedMotion } from "@/host/document";
import { classes } from "@/styles/classes";
import { iconSize } from "@/styles/icons";

function Video({ media }: { media: Extract<Media, { kind: "video" }> }) {
  const video = useRef<HTMLVideoElement>(null);
  const [isPlaying, setPlaying] = useState(false);
  useEffect(() => {
    const element = video.current;
    if (!element || !media.isLooping || prefersReducedMotion()) return;
    const observer = new IntersectionObserver(([entry]) => {
      if (entry?.isIntersecting) void element.play().catch(() => {});
      else element.pause();
    });
    observer.observe(element);
    return () => observer.disconnect();
  }, [media.isLooping]);
  return (
    <div
      className="relative w-full overflow-hidden bg-surface-muted"
      style={{ aspectRatio: `${media.width} / ${media.height}` }}
    >
      <video
        ref={video}
        className="h-full w-full object-cover"
        src={media.source}
        poster={media.poster}
        muted
        playsInline
        loop={media.isLooping}
        controls={isPlaying}
        aria-label="Post video"
      />
      {!isPlaying && (
        <button
          className="absolute inset-0 m-auto grid size-icon-control cursor-pointer place-items-center rounded-pill bg-surface text-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent-strong"
          type="button"
          aria-label="Play video"
          onClick={(event) => {
            event.stopPropagation();
            setPlaying(true);
            void video.current?.play().catch(() => {});
          }}
        >
          <Play size={iconSize.large} fill="currentColor" aria-hidden="true" />
        </button>
      )}
    </div>
  );
}

export function PostMedia({ media, className }: { media: Media[]; className?: string }) {
  if (!media.length) return null;
  return (
    <div
      className={classes(
        "mt-space-3 grid gap-media-gap overflow-hidden rounded-media border border-border",
        media.length > 1 && "grid-cols-2",
        className,
      )}
    >
      {media.slice(0, 4).map((item, position) =>
        item.kind === "photo" ? (
          <img
            key={position}
            className="block h-full w-full bg-surface-muted object-cover"
            src={item.source}
            width={item.width}
            height={item.height}
            alt={item.description ?? ""}
            loading="lazy"
            style={{
              aspectRatio:
                media.length === 1 ? `${Math.max(item.width / item.height, 4 / 5)} / 1` : "1 / 1",
            }}
          />
        ) : (
          <Video key={position} media={item} />
        ),
      )}
    </div>
  );
}
