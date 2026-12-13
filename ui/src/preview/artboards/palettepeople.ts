import type { Person } from "@basalt/sdk";

import type { Artboard } from "../artboard";
import { home } from "./home";

function person(handle: string, name: string, isFollowed: boolean, followsReader: boolean): Person {
  return {
    identifier: handle,
    name,
    handle,
    permalink: `https://example.org/${handle}`,
    avatar: null,
    bio: [],
    isVerified: false,
    followers: null,
    isFollowed,
    followsReader,
  };
}

const people: readonly Person[] = [
  person("maraellison", "Mara Ellison", false, true),
  person("mateo", "Mateo Ortega", false, false),
  person("mayaarden", "Maya Arden", true, false),
];

export const palettepeople: Artboard = {
  ...home,
  overlay: { kind: "palette", query: "@ma" },
  people,
};
