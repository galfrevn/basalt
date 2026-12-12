import type { Photo as PhotoMedia } from "@basalt/sdk";
import { SizedImage } from "@/components/image";
import { MediaBadge } from "./badge";

export function openPhotoLabel(photo: PhotoMedia): string {
  return photo.description ? `Open image, ${photo.description}` : "Open image";
}

export function Photo({ photo, size }: { photo: PhotoMedia; size: number }) {
  return (
    <>
      <SizedImage
        className="absolute inset-0 size-full object-cover"
        address={photo.original}
        size={size}
        width={photo.width}
        height={photo.height}
        alt={photo.description ?? "Image"}
      />
      {photo.description && <MediaBadge label="ALT" title={photo.description} />}
    </>
  );
}
