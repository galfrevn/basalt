import type { Media } from "@basalt/sdk";
import { Play } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { prefersReducedMotion } from "@/host/document";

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
    <div className="video" style={{ aspectRatio: `${media.width} / ${media.height}` }}>
      <video
        ref={video}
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
          className="play"
          type="button"
          aria-label="Play video"
          onClick={(event) => {
            event.stopPropagation();
            setPlaying(true);
            void video.current?.play().catch(() => {});
          }}
        >
          <Play size={24} fill="currentColor" aria-hidden="true" />
        </button>
      )}
    </div>
  );
}

export function PostMedia({ media }: { media: Media[] }) {
  if (!media.length) return null;
  return (
    <div className="media" data-grid={media.length > 1 || undefined}>
      {media.slice(0, 4).map((item, position) =>
        item.kind === "photo" ? (
          <img
            key={position}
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
