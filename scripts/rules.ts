import { readFileSync } from "node:fs";
import { relative } from "node:path";

type Language = "rust" | "typescript" | "css";

type Violation = {
  path: string;
  line: number;
  rule: string;
};

type Source = {
  path: string;
  language: Language;
  content: string;
  codeLines: string[];
  commentLines: number[];
};

type Rule = {
  name: string;
  check: (source: Source) => Violation[];
};

type MaskState = "code" | "line" | "block" | "single" | "double" | "template" | "regex" | "raw";

type MaskResult = {
  codeLines: string[];
  commentLines: number[];
};

type RawStart = {
  length: number;
  hashes: number;
};

const regexPrefixes = [
  "",
  "(",
  ",",
  "=",
  ":",
  "[",
  "!",
  "&",
  "|",
  "?",
  "{",
  "}",
  ";",
  "+",
  "-",
  "*",
  "%",
  "~",
  "^",
];

function matchRawStart(content: string, start: number): RawStart | null {
  let cursor = start;
  if (content[cursor] === "b") cursor += 1;
  if (content[cursor] !== "r") return null;
  cursor += 1;
  let hashes = 0;
  while (content[cursor] === "#") {
    hashes += 1;
    cursor += 1;
  }
  if (content[cursor] !== '"') return null;
  return { length: cursor + 1 - start, hashes };
}

function matchRustCharacterLiteral(content: string, index: number): number | null {
  if (content[index] !== "'") return null;
  const next = content[index + 1];
  if (next === undefined || next === "\n") return null;
  if (next === "\\") {
    let cursor = index + 1;
    while (cursor < content.length) {
      const character = content[cursor];
      if (character === "\\") {
        cursor += 2;
        continue;
      }
      if (character === "'") return cursor + 1 - index;
      if (character === "\n") return null;
      cursor += 1;
    }
    return null;
  }
  if (next === "'") return null;
  if (content[index + 2] === "'") return 3;
  return null;
}

export function maskSource(content: string, language: Language): MaskResult {
  const codeLines: string[] = [];
  const commentLines: number[] = [];
  let masked = "";
  let state: MaskState = "code";
  let rawHashes = 0;
  let inCharacterClass = false;
  let lastCode = "";
  let index = 0;

  while (index < content.length) {
    const character = content[index] as string;
    const following = content[index + 1];

    if (character === "\n") {
      codeLines.push(masked);
      masked = "";
      if (state === "line") state = "code";
      index += 1;
      continue;
    }

    if (state === "line") {
      masked += " ";
      index += 1;
      continue;
    }

    if (state === "block") {
      if (character === "*" && following === "/") {
        masked += "  ";
        state = "code";
        index += 2;
        continue;
      }
      masked += " ";
      index += 1;
      continue;
    }

    if (state === "raw") {
      const closing = '"' + "#".repeat(rawHashes);
      if (content.startsWith(closing, index)) {
        masked += " ".repeat(closing.length);
        state = "code";
        index += closing.length;
        continue;
      }
      masked += " ";
      index += 1;
      continue;
    }

    if (state === "single" || state === "double" || state === "template" || state === "regex") {
      if (character === "\\" && following !== undefined && following !== "\n") {
        masked += "  ";
        index += 2;
        continue;
      }
      if (state === "regex") {
        if (character === "[") inCharacterClass = true;
        else if (character === "]") inCharacterClass = false;
        else if (character === "/" && !inCharacterClass) {
          masked += " ";
          state = "code";
          lastCode = "/";
          index += 1;
          continue;
        }
        masked += " ";
        index += 1;
        continue;
      }
      const delimiter = state === "single" ? "'" : state === "double" ? '"' : "`";
      if (character === delimiter) {
        masked += " ";
        state = "code";
        lastCode = delimiter;
        index += 1;
        continue;
      }
      masked += " ";
      index += 1;
      continue;
    }

    if (language !== "css" && character === "/" && following === "/") {
      commentLines.push(codeLines.length + 1);
      state = "line";
      masked += " ";
      index += 1;
      continue;
    }

    if (character === "/" && following === "*") {
      commentLines.push(codeLines.length + 1);
      state = "block";
      masked += " ";
      index += 1;
      continue;
    }

    if (character === "/" && regexPrefixes.includes(lastCode)) {
      state = "regex";
      inCharacterClass = false;
      masked += " ";
      index += 1;
      continue;
    }

    if (character === '"') {
      state = "double";
      masked += " ";
      index += 1;
      continue;
    }

    if (character === "`") {
      state = "template";
      masked += " ";
      index += 1;
      continue;
    }

    if (character === "'" && language !== "rust") {
      state = "single";
      masked += " ";
      index += 1;
      continue;
    }

    if (language === "rust") {
      const characterLength = matchRustCharacterLiteral(content, index);
      if (characterLength !== null) {
        masked += " ".repeat(characterLength);
        index += characterLength;
        continue;
      }
      const rawStart = matchRawStart(content, index);
      if (rawStart !== null) {
        state = "raw";
        rawHashes = rawStart.hashes;
        masked += " ".repeat(rawStart.length);
        index += rawStart.length;
        continue;
      }
    }

    masked += character;
    if (character !== " " && character !== "\t") lastCode = character;
    index += 1;
  }

  codeLines.push(masked);
  return { codeLines, commentLines };
}

function findLine(content: string, needle: string): number {
  const index = content.split("\n").findIndex((line) => line.includes(needle));
  return index === -1 ? 1 : index + 1;
}

const noComments: Rule = {
  name: "no-comments",
  check: (source) =>
    source.commentLines.map((line) => ({
      path: source.path,
      line,
      rule: "comments are not allowed",
    })),
};

const forbiddenMarkers = ["TODO", "FIXME", "HACK", "XXX"];

const noMarkers: Rule = {
  name: "no-markers",
  check: (source) =>
    source.codeLines.flatMap((line, index) =>
      forbiddenMarkers
        .filter((marker) => line.includes(marker))
        .map((marker) => ({
          path: source.path,
          line: index + 1,
          rule: `"${marker}" is not allowed`,
        })),
    ),
};

const forbiddenRustMacros = ["dbg!", "todo!", "unimplemented!"];

function isCrateRoot(path: string): boolean {
  if (path === "app/src/main.rs") return true;
  const segments = path.split("/");
  return (
    segments[segments.length - 1] === "lib.rs" &&
    segments[segments.length - 2] === "src" &&
    segments[segments.length - 4] === "crates"
  );
}

function startsWithDenyAttribute(content: string): boolean {
  const firstLine = content.split("\n").find((line) => line.trim().length > 0) ?? "";
  return firstLine.trim() === "#![deny(unused, dead_code)]";
}

const rustRules: Rule = {
  name: "rust",
  check: (source) => {
    if (source.language !== "rust") return [];
    const violations: Violation[] = [];
    source.codeLines.forEach((line, index) => {
      for (const macro of forbiddenRustMacros) {
        if (line.includes(macro)) {
          violations.push({
            path: source.path,
            line: index + 1,
            rule: `"${macro}" is not allowed`,
          });
        }
      }
      if (!source.path.includes("crates/contract/") && line.includes("serde_json::Value")) {
        violations.push({
          path: source.path,
          line: index + 1,
          rule: "serde_json::Value is only allowed under crates/contract",
        });
      }
    });
    if (isCrateRoot(source.path) && !startsWithDenyAttribute(source.content)) {
      violations.push({
        path: source.path,
        line: 1,
        rule: "crate root must start with the deny attribute",
      });
    }
    return violations;
  },
};

const anyPatterns = [new RegExp(":\\s*any\\b"), new RegExp("\\bas\\s+any\\b"), new RegExp("<any>")];
const packageManagerPattern = new RegExp("\\b(?:npm|npx|pnpm|yarn)\\b");

export function checkPackageScripts(path: string, content: string): Violation[] {
  const violations: Violation[] = [];
  let parsed: unknown;
  try {
    parsed = JSON.parse(content);
  } catch {
    return violations;
  }
  const scripts = (parsed as { scripts?: Record<string, string> }).scripts;
  if (scripts === undefined) return violations;
  for (const [name, value] of Object.entries(scripts)) {
    if (packageManagerPattern.test(value)) {
      violations.push({
        path,
        line: findLine(content, `"${name}"`),
        rule: "package scripts must not use npm, npx, pnpm or yarn",
      });
    }
  }
  return violations;
}

const typescriptRules: Rule = {
  name: "typescript",
  check: (source) => {
    const violations: Violation[] = [];
    if (source.language === "typescript") {
      source.codeLines.forEach((line, index) => {
        if (anyPatterns.some((pattern) => pattern.test(line))) {
          violations.push({ path: source.path, line: index + 1, rule: "any is not allowed" });
        }
      });
    }
    if (source.path.endsWith("package.json")) {
      violations.push(...checkPackageScripts(source.path, source.content));
    }
    return violations;
  },
};

const abbreviatedNames = [
  "id",
  "config",
  "cfg",
  "msg",
  "err",
  "e",
  "i",
  "idx",
  "ctx",
  "res",
  "btn",
  "args",
  "params",
];

const rustLetPattern = new RegExp("\\blet\\s+(?:mut\\s+)?([A-Za-z_][A-Za-z0-9_]*)", "g");
const rustFunctionPattern = new RegExp("\\bfn\\s+[A-Za-z0-9_]*\\s*\\(([^)]*)\\)", "g");
const typescriptVariablePattern = new RegExp(
  "\\b(?:const|let|var)\\s+([A-Za-z_$][A-Za-z0-9_$]*)",
  "g",
);
const typescriptFunctionPattern = new RegExp("\\bfunction\\s+[A-Za-z0-9_$]*\\s*\\(([^)]*)\\)", "g");
const parenthesizedArrowPattern = new RegExp("\\(([^)]*)\\)\\s*=>", "g");
const bareArrowPattern = new RegExp("\\b([A-Za-z_$][A-Za-z0-9_$]*)\\s*=>", "g");

function parameterNames(text: string | undefined): string[] {
  if (text === undefined) return [];
  return text
    .split(",")
    .map((part) =>
      (part.split(":")[0] ?? "")
        .replace(/^&/, "")
        .replace(/^mut\s+/, "")
        .trim(),
    )
    .filter((part) => /^[A-Za-z_$][A-Za-z0-9_$]*$/.test(part));
}

function collectRustNames(line: string): string[] {
  const names: string[] = [];
  for (const match of line.matchAll(rustLetPattern)) {
    const name = match[1];
    if (name !== undefined) names.push(name);
  }
  for (const match of line.matchAll(rustFunctionPattern)) {
    names.push(...parameterNames(match[1]));
  }
  return names;
}

function collectTypescriptNames(line: string): string[] {
  const names: string[] = [];
  for (const match of line.matchAll(typescriptVariablePattern)) {
    const name = match[1];
    if (name !== undefined) names.push(name);
  }
  for (const match of line.matchAll(typescriptFunctionPattern)) {
    names.push(...parameterNames(match[1]));
  }
  for (const match of line.matchAll(parenthesizedArrowPattern)) {
    names.push(...parameterNames(match[1]));
  }
  for (const match of line.matchAll(bareArrowPattern)) {
    const name = match[1];
    if (name !== undefined) names.push(name);
  }
  return names;
}

function namesIn(line: string, language: Language): string[] {
  if (language === "rust") return collectRustNames(line);
  if (language === "typescript") return collectTypescriptNames(line);
  return [];
}

const noAbbreviatedNames: Rule = {
  name: "no-abbreviated-names",
  check: (source) =>
    source.codeLines.flatMap((line, index) =>
      namesIn(line, source.language)
        .filter((name) => abbreviatedNames.includes(name))
        .map((name) => ({
          path: source.path,
          line: index + 1,
          rule: `abbreviated name "${name}" is not allowed`,
        })),
    ),
};

const rules: Rule[] = [noComments, noMarkers, rustRules, typescriptRules, noAbbreviatedNames];

const checkedExtensions = [".rs", ".ts", ".tsx", ".css"];

function isIgnored(path: string): boolean {
  return (
    path.includes("/generated/") ||
    path.startsWith("generated/") ||
    path.startsWith("ui/src/components/arc/") ||
    path.startsWith("target/") ||
    path.includes("node_modules/")
  );
}

function isChecked(path: string): boolean {
  if (isIgnored(path)) return false;
  if (path.endsWith("package.json")) return true;
  return checkedExtensions.some((extension) => path.endsWith(extension));
}

function detectLanguage(path: string): Language {
  if (path.endsWith(".rs")) return "rust";
  if (path.endsWith(".css")) return "css";
  return "typescript";
}

function normalizePath(path: string): string {
  return relative(process.cwd(), path).split("\\").join("/");
}

function readSource(path: string): Source | null {
  let content: string;
  try {
    content = readFileSync(path, "utf8");
  } catch {
    return null;
  }
  const language = detectLanguage(path);
  const masked = maskSource(content, language);
  return {
    path,
    language,
    content,
    codeLines: masked.codeLines,
    commentLines: masked.commentLines,
  };
}

function listRepositoryFiles(): string[] {
  const result = Bun.spawnSync({
    cmd: ["git", "ls-files", "--cached", "--others", "--exclude-standard"],
    stdout: "pipe",
    stderr: "ignore",
  });
  return result.stdout
    .toString()
    .split("\n")
    .filter((line) => line.length > 0);
}

export function reportLine(name: string, violation: Violation): string {
  return `${violation.path}:${violation.line}: ${name}: ${violation.rule}`;
}

export function main(): void {
  const filePaths = process.argv.slice(2);
  const paths = filePaths.length > 0 ? filePaths.map(normalizePath) : listRepositoryFiles();
  const sources = paths
    .filter((path) => isChecked(path))
    .map((path) => readSource(path))
    .filter((source): source is Source => source !== null);
  const violations = sources.flatMap((source) =>
    rules.flatMap((rule) =>
      rule.check(source).map((violation) => ({ name: rule.name, violation })),
    ),
  );
  for (const { name, violation } of violations) {
    console.error(reportLine(name, violation));
  }
  if (violations.length > 0) process.exit(1);
}

if (import.meta.main) main();
