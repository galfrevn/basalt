function score(text: string, needle: string): number {
  const value = text.toLowerCase();
  const position = value.indexOf(needle);
  if (position === 0) return 100;
  if (position > 0) return 70;
  let cursor = 0;
  for (const character of value) {
    if (character === needle[cursor]) cursor += 1;
  }
  return cursor === needle.length ? 20 : 0;
}

export function scoreMatch(title: string, group: string, query: string): number {
  const words = query.trim().toLowerCase().split(/\s+/).filter(Boolean);
  if (!words.length) return 1;
  let total = 0;
  for (const word of words) {
    const matched = Math.max(score(title, word), score(group, word));
    if (!matched) return 0;
    total += matched;
  }
  return total;
}
