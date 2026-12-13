type Modifier = "mod" | "ctrl" | "alt" | "shift";

const modifierOrder: readonly Modifier[] = ["mod", "ctrl", "alt", "shift"];

const modifierNames = new Map<string, Modifier>([
  ["mod", "mod"],
  ["cmd", "mod"],
  ["command", "mod"],
  ["meta", "mod"],
  ["ctrl", "ctrl"],
  ["control", "ctrl"],
  ["alt", "alt"],
  ["option", "alt"],
  ["shift", "shift"],
]);

const keyNames = new Map<string, string>([
  ["enter", "enter"],
  ["return", "enter"],
  ["escape", "escape"],
  ["esc", "escape"],
  ["space", "space"],
  ["tab", "tab"],
  ["backspace", "backspace"],
  ["delete", "delete"],
  ["up", "up"],
  ["arrowup", "up"],
  ["down", "down"],
  ["arrowdown", "down"],
  ["left", "left"],
  ["arrowleft", "left"],
  ["right", "right"],
  ["arrowright", "right"],
  ["home", "home"],
  ["end", "end"],
  ["pageup", "pageup"],
  ["pagedown", "pagedown"],
  ["plus", "+"],
  [".", "."],
]);

const physicalLetter = new RegExp("^Key([A-Z])$");
const physicalDigit = new RegExp("^Digit([0-9])$");

export interface Keystroke {
  readonly key: string;
  readonly code?: string;
  readonly metaKey: boolean;
  readonly ctrlKey: boolean;
  readonly altKey: boolean;
  readonly shiftKey?: boolean;
}

function isLetter(character: string): boolean {
  return character.toLowerCase() !== character.toUpperCase();
}

function isDigit(character: string): boolean {
  return character >= "0" && character <= "9";
}

function canonicalKey(key: string): string | undefined {
  if (key === " ") return "space";
  const named = keyNames.get(key.toLowerCase());
  if (named !== undefined) return named;
  if (key.length === 1) return isLetter(key) ? key.toLowerCase() : key;
  return undefined;
}

function implicitlyShifted(key: string): boolean {
  return key.length === 1 && !isLetter(key) && !isDigit(key);
}

function chord(modifiers: ReadonlySet<Modifier>, key: string): string {
  return [...modifierOrder.filter((modifier) => modifiers.has(modifier)), key].join("+");
}

export function parseKeys(text: string): string {
  return text.split(" ").map(parseChord).join(" ");
}

function parseChord(text: string): string {
  const parts = text.split("+");
  const written = parts.pop() ?? "";
  const modifiers = new Set<Modifier>();
  for (const part of parts) {
    const modifier = modifierNames.get(part.toLowerCase());
    if (!modifier) throw new Error(`"${part}" is not a modifier; use mod, ctrl, alt or shift`);
    if (modifiers.has(modifier)) throw new Error(`"${part}" is written twice`);
    modifiers.add(modifier);
  }
  if (written === "") throw new Error('a key is missing; write "plus" for the plus key');
  if (written.length === 1 && isLetter(written) && written !== written.toLowerCase())
    throw new Error(`write "shift+${written.toLowerCase()}" or "${written.toLowerCase()}"`);
  const key = canonicalKey(written);
  if (key === undefined) throw new Error(`"${written}" is not a key`);
  if (modifiers.has("shift") && implicitlyShifted(key))
    throw new Error(`"${key}" already includes shift; write it without shift`);
  return chord(modifiers, key);
}

export function chordOf(keystroke: Keystroke): string | undefined {
  const letter = keystroke.altKey ? physicalLetter.exec(keystroke.code ?? "")?.[1] : undefined;
  const digit = keystroke.shiftKey ? physicalDigit.exec(keystroke.code ?? "")?.[1] : undefined;
  const key = letter?.toLowerCase() ?? digit ?? canonicalKey(keystroke.key);
  if (key === undefined) return undefined;
  const modifiers = new Set<Modifier>();
  if (keystroke.metaKey) modifiers.add("mod");
  if (keystroke.ctrlKey) modifiers.add("ctrl");
  if (keystroke.altKey) modifiers.add("alt");
  if (keystroke.shiftKey && !implicitlyShifted(key)) modifiers.add("shift");
  return chord(modifiers, key);
}
