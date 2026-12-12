import { isBrowsable, isSameSurface, type Route, type Surface } from "@basalt/sdk";

export type PostSurface = Extract<Surface, { kind: "post" }>;

export interface Split {
  readonly base: Surface;
  readonly depth: number;
  readonly reading: PostSurface | null;
}

export function splitOf(route: Route): Split | null {
  const chain = [route.surface, ...route.stack];
  const top = chain.length - 1;
  for (let depth = top; depth >= 0; depth--) {
    const surface = chain[depth];
    if (surface === undefined || surface === null) return null;
    if (surface.kind === "post") continue;
    if (!isBrowsable(surface)) return null;
    const shown = chain[top];
    return { base: surface, depth, reading: shown?.kind === "post" ? shown : null };
  }
  return null;
}

export function columnOf(route: Route, columns: readonly Surface[]): number {
  return columns.findIndex((column) => isSameSurface(column, route.surface));
}
