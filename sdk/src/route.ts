import type { PostIdentifier } from "./model";

export type Destination = "home" | "search" | "notifications" | "bookmarks" | "lists" | "profile";

export type View =
  | { readonly kind: "profile"; readonly handle: string }
  | { readonly kind: "post"; readonly post: PostIdentifier };

export interface Route {
  readonly destination: Destination;
  readonly stack: readonly View[];
}
