import type { Video as VideoMedia } from "@basalt/sdk";
import { type RefObject, useEffect, useRef, useState } from "react";
import { useHost } from "@/host/context";
import { prefersReducedMotion } from "@/host/document";
import { iconSize } from "@/styles/icons";
import { MediaBadge } from "./badge";
import { Icon } from "@/components/icon";
import { glyph } from "@/styles/glyphs";

const autoplayVisibility = 0.5;

function usePlaybackWhileVisible(
  video: RefObject<HTMLVideoElement | null>,
  isAutoplaying: boolean,
) {
  useEffect(() => {
    const element = video.current;
    if (!element) return;
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (!entry) return;
        const isMostlyVisible = entry.intersectionRatio >= autoplayVisibility;
        if (isAutoplaying && isMostlyVisible) void element.play().catch(() => {});
        else if (isAutoplaying || !entry.isIntersecting) element.pause();
      },
      { threshold: [0, autoplayVisibility] },
    );
    observer.observe(element);
    return () => observer.disconnect();
  }, [video, isAutoplaying]);
}

export function Video({ video: media, size }: { video: VideoMedia; size: number }) {
  const host = useHost();
  const video = useRef<HTMLVideoElement>(null);
  const [isStarted, setStarted] = useState(false);
  const [isAutoplaying] = useState(() => media.isLooping && !prefersReducedMotion());
  usePlaybackWhileVisible(video, isAutoplaying);
  const label = media.isLooping ? "Animated image" : "Video";
  return (
    <>
      <video
        ref={video}
        className="absolute inset-0 size-full object-cover"
        src={host.transport.video(media, size)}
        poster={host.transport.image(media.poster, size)}
        width={media.width}
        height={media.height}
        preload="none"
        muted
        playsInline
        disablePictureInPicture
        loop={media.isLooping}
        controls={isStarted}
        aria-label={label}
      />
      {!isStarted && !isAutoplaying && (
        <button
          className="absolute inset-0 m-auto grid size-media-play cursor-pointer place-items-center rounded-pill bg-accent text-overlay-foreground shadow-media-play transition-transform duration-(--duration-fast) ease-standard hover:scale-105 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-accent-strong motion-reduce:transition-none motion-reduce:hover:scale-100"
          type="button"
          aria-label={media.isLooping ? "Play animated image" : "Play video"}
          onClick={(event) => {
            event.stopPropagation();
            setStarted(true);
            void video.current?.play().catch(() => {});
          }}
        >
          <Icon
            glyph={glyph.play}
            className="translate-x-px"
            size={iconSize.play}
            fill="currentColor"
            strokeWidth={0}
            aria-hidden="true"
          />
        </button>
      )}
      {media.isLooping && !isStarted && <MediaBadge label="GIF" />}
    </>
  );
}
