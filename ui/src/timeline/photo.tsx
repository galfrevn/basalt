import type { Photo as PhotoMedia } from "@basalt/sdk";
import { useState } from "react";
import { classes } from "@/styles/classes";
import { MediaBadge } from "./badge";

export function Photo({ photo }: { photo: PhotoMedia }) {
  const [isLoaded, setLoaded] = useState(false);
  return (
    <>
      <img
        ref={(element) => {
          if (element?.complete && element.naturalWidth > 0) setLoaded(true);
        }}
        className={classes(
          "absolute inset-0 size-full object-cover opacity-0 transition-opacity duration-(--duration-considered) ease-standard motion-reduce:transition-none",
          isLoaded && "opacity-100",
        )}
        src={photo.source}
        width={photo.width}
        height={photo.height}
        alt={photo.description ?? "Image"}
        loading="lazy"
        decoding="async"
        draggable={false}
        onLoad={() => setLoaded(true)}
      />
      {photo.description && <MediaBadge label="ALT" title={photo.description} />}
    </>
  );
}
