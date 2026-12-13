import type { Artboard } from "../artboard";
import { words } from "./base";
import { home } from "./home";

export const hover: Artboard = {
  ...home,
  gesture: { kind: "hover", left: 140, top: 135 },
  portraits: [
    {
      identifier: "theo",
      name: "Theo Marsh",
      handle: "theomarsh",
      avatar: null,
      banner: null,
      isVerified: false,
      bio: [words("Maps, trails and the occasional bad photo of a mountain. Cartographer by day.")],
      location: null,
      followers: 5902,
      following: 318,
      isFollowingReader: true,
    },
  ],
};
