import { photoImage, type Artboard } from "../artboard";
import { author, entry, post, snapshot, tally, words } from "./base";

const offline = post(
  "offline",
  author("mara", "Mara Ellison", "maraellison", true),
  "2026-12-12T16:30:00Z",
  [
    words(
      "Shipped the new offline mode today. Every screen now opens from cache first and refreshes quietly in the background.",
    ),
  ],
  tally(48, 112, 1200, 84000),
);

export function postPiece(photoTone: string): Artboard {
  return {
    now: "2026-12-12T18:30:00Z",
    destination: "home",
    piece: { kind: "post", entry: "offline" },
    snapshot: {
      ...snapshot,
      feed: {
        status: "ready",
        entries: [
          {
            kind: "post",
            ...entry({
              ...offline,
              media: [
                {
                  kind: "photo",
                  source: photoImage(photoTone, 1600, 900),
                  original: photoImage(photoTone, 1600, 900),
                  width: 1600,
                  height: 900,
                  description: null,
                },
              ],
            }),
          },
        ],
        filtered: [],
      },
    },
  };
}
