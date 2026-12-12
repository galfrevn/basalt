type Fields = { [key: string]: unknown };

function isRecord(value: unknown): value is Fields {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function identifierOf(value: unknown): string | undefined {
  if (!isRecord(value)) return undefined;
  const { identifier } = value;
  return typeof identifier === "string" ? identifier : undefined;
}

function shareList(previous: readonly unknown[], next: readonly unknown[]): readonly unknown[] {
  const byIdentifier = new Map<string, unknown>();
  for (const item of previous) {
    const identifier = identifierOf(item);
    if (identifier !== undefined) byIdentifier.set(identifier, item);
  }
  let isUnchanged = previous.length === next.length;
  const shared = next.map((item, position) => {
    const identifier = identifierOf(item);
    const counterpart =
      identifier === undefined ? previous[position] : byIdentifier.get(identifier);
    const kept = counterpart === undefined ? item : share(counterpart, item);
    if (kept !== previous[position]) isUnchanged = false;
    return kept;
  });
  return isUnchanged ? previous : shared;
}

function shareRecord(previous: Fields, next: Fields): Fields {
  const keys = Object.keys(next);
  let isUnchanged = keys.length === Object.keys(previous).length;
  const shared: Fields = {};
  for (const key of keys) {
    const kept = share(previous[key], next[key]);
    if (kept !== previous[key]) isUnchanged = false;
    shared[key] = kept;
  }
  return isUnchanged ? previous : shared;
}

export function share<Value>(previous: Value, next: Value): Value {
  if (Object.is(previous, next)) return previous;
  if (Array.isArray(previous) && Array.isArray(next)) return shareList(previous, next) as Value;
  if (isRecord(previous) && isRecord(next)) return shareRecord(previous, next) as Value;
  return next;
}
