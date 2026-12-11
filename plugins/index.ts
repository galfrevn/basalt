import type { Plugin } from "@basalt/sdk";

import { appearance } from "./appearance";
import { navigation } from "./navigation";
import { panels } from "./panels";

export const plugins: readonly Plugin[] = [appearance, navigation, panels];
