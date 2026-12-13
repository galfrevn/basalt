const shortestWord = 3;

export function candidateWords(text: string, filtered: readonly string[]): readonly string[] {
  const taken = new Set(filtered.map((word) => word.toLowerCase()));
  const words: string[] = [];
  for (const candidate of text.toLowerCase().split(/[^\p{L}\p{N}]+/u)) {
    if (candidate.length < shortestWord || taken.has(candidate)) continue;
    taken.add(candidate);
    words.push(candidate);
  }
  return words;
}
