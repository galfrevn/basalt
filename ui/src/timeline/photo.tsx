import type { Photo as PhotoMedia } from "@basalt/sdk";
import { MediaBadge } from "./badge";

export function openPhotoLabel(photo: PhotoMedia): string {
  return photo.description ? `Open image, ${photo.description}` : "Open image";
}

export function Photo({ photo }: { photo: PhotoMedia }) {
  return (
    <>
      <img
        className="absolute inset-0 size-full object-cover"
        src={photo.source}
        width={photo.width}
        height={photo.height}
        alt={photo.description ?? "Image"}
        decoding="async"
        draggable={false}
      />
      {photo.description && <MediaBadge label="ALT" title={photo.description} />}
    </>
  );
}
