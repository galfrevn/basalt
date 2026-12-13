import { tokenize } from "./token";

function Highlight({ text }: { text: string }) {
  const colors = {
    key: "text-accent",
    string: "text-tone-green whitespace-pre-wrap",
    number: "text-warning",
    literal: "text-tone-pink",
    punctuation: "text-secondary",
  };
  return tokenize(text).map((token, position) => (
    <span key={position} className={colors[token.kind]}>
      {token.text}
    </span>
  ));
}

export function Tree({
  value,
  label,
  hasComma = false,
}: {
  value: unknown;
  label?: string;
  hasComma?: boolean;
}) {
  const prefix = label === undefined ? "" : `${JSON.stringify(label)}: `;
  const suffix = hasComma ? "," : "";
  if (typeof value !== "object" || value === null)
    return (
      <div>
        <Highlight text={`${prefix}${JSON.stringify(value) ?? "null"}${suffix}`} />
      </div>
    );
  const isArray = Array.isArray(value);
  const entries: [string, unknown][] = Object.entries(value);
  const opening = isArray ? "[" : "{";
  const closing = isArray ? "]" : "}";
  return (
    <details open>
      <summary className="cursor-pointer list-none [&::-webkit-details-marker]:hidden">
        <Highlight text={`${prefix}${opening}`} />
      </summary>
      <div className="pl-space-3">
        {entries.map(([key, child], position) => (
          <Tree
            key={key}
            value={child}
            hasComma={position < entries.length - 1}
            {...(isArray ? {} : { label: key })}
          />
        ))}
      </div>
      <span className="text-secondary">
        {closing}
        {suffix}
      </span>
    </details>
  );
}
