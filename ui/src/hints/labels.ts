export type HintKind = "action" | "link";

const rowLetters = "asdfghjkl";
const actionLetters = "asdfg";
const linkLetters = "jkl";

export const hintOffset: Readonly<
  Record<HintKind, { readonly left: number; readonly top: number }>
> = {
  action: { left: 0, top: -4 },
  link: { left: -6, top: -12 },
};

export function hintLabels(
  rowIndex: number,
  kinds: readonly HintKind[],
): readonly (string | null)[] {
  const row = rowLetters[rowIndex];
  if (row === undefined) return kinds.map(() => null);
  const pools: Record<HintKind, readonly string[]> = {
    action: [...actionLetters].filter((letter) => letter !== row),
    link: [...linkLetters].filter((letter) => letter !== row),
  };
  const taken: Record<HintKind, number> = { action: 0, link: 0 };
  return kinds.map((kind) => {
    const letter = pools[kind][taken[kind]];
    taken[kind] += 1;
    return letter === undefined ? null : row + letter;
  });
}
