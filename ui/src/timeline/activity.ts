import { isSameSurface, shownSurface, type Route, type Surface } from "@basalt/sdk";

export function isActiveSurface(route: Route, surface: Surface): boolean {
  return isSameSurface(shownSurface(route), surface);
}
