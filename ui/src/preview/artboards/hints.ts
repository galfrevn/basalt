import type { Artboard } from "../artboard";
import { hintedEntries, quietHome } from "./postmenu";

export const hints: Artboard = { ...quietHome(hintedEntries), gesture: { kind: "hints" } };
