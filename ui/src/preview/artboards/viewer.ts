import type { Media } from "@basalt/sdk";

import { photoImage, type Artboard } from "../artboard";
import { home } from "./home";

function photo(tone: string, width: number, height: number, description: string | null): Media {
  return {
    kind: "photo",
    source: photoImage(tone, width, height),
    original: photoImage(tone, width, height),
    width,
    height,
    description,
  };
}

const media: readonly Media[] = [
  photo("#1C2B38", 1600, 1000, null),
  photo("#1E2D27", 1600, 1200, "A pale ridge under a low sun"),
  photo("#3B2B4A", 1200, 1600, null),
  photo("#2B4A5E", 1600, 900, null),
];

export const viewer: Artboard = {
  ...home,
  overlay: { kind: "viewer", media, position: 1 },
};
