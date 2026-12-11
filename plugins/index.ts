import type { Plugin } from "@basalt/sdk";

import { appearance } from "./appearance";
import { destinations } from "./destinations";
import { layout } from "./layout";
import { navigation } from "./navigation";
import { panels } from "./panels";

export const plugins: readonly Plugin[] = [navigation, destinations, appearance, layout, panels];
