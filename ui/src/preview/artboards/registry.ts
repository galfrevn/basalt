import type { Artboard } from "../artboard";
import { columns } from "./columns";
import { compact } from "./compact";
import { digest } from "./digest";
import { expanded } from "./expanded";
import { focus } from "./focus";
import { history } from "./history";
import { home } from "./home";
import { linked } from "./linked";
import { notifications } from "./notifications";
import { palette } from "./palette";
import { reader } from "./reader";
import { split } from "./split";

export const artboards: Readonly<Record<string, Artboard>> = {
  Columns: columns,
  Compact: compact,
  Digest: digest,
  Expanded: expanded,
  Focus: focus,
  History: history,
  Home: home,
  Linked: linked,
  Notifications: notifications,
  Palette: palette,
  Reader: reader,
  Split: split,
};
