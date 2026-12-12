import type { Surface } from "./model";

export type Destination =
  | "home"
  | "search"
  | "notifications"
  | "bookmarks"
  | "lists"
  | "profile"
  | "digest"
  | "history";

export interface Route {
  readonly destination: Destination;
  readonly surface: Surface | null;
  readonly stack: readonly Surface[];
}
