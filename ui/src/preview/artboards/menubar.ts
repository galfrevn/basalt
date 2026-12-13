import type { Artboard } from "../artboard";
import { snapshot, words } from "./base";

export const menuBar: Artboard = {
  now: "2026-12-12T09:41:00Z",
  destination: "home",
  snapshot: {
    ...snapshot,
    unreadNotifications: 3,
    tray: {
      notifications: [
        {
          identifier: "liked",
          kind: "liked",
          message: [words("Theo Marsh and 12 others liked your post")],
          names: ["Theo Marsh"],
          createdAt: "2026-12-12T09:37:00Z",
          isUnread: true,
        },
        {
          identifier: "reposted",
          kind: "reposted",
          message: [words("Noor Haddad reposted your post")],
          names: ["Noor Haddad"],
          createdAt: "2026-12-12T09:19:00Z",
          isUnread: false,
        },
        {
          identifier: "replied",
          kind: "mentioned",
          message: [words("Mara Ellison replied: “Lazy routes, mostly.”")],
          names: ["Mara Ellison"],
          createdAt: "2026-12-12T08:41:00Z",
          isUnread: false,
        },
      ],
      newPosts: 12,
      missed: 86,
      pausedUntil: null,
    },
  },
};
