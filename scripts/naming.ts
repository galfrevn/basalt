import { relative } from "node:path";

type Violation = {
  path: string;
  reason: string;
};

const exceptions = [
  "Cargo.toml",
  "Cargo.lock",
  "package.json",
  "bun.lock",
  "tsconfig.json",
  "knip.json",
  "components.json",
  "rust-toolchain.toml",
  "lefthook.yml",
  "commitlint.config.ts",
  "vite.config.ts",
  "tauri.conf.json",
  "build.rs",
  "README.md",
  "CLAUDE.md",
  "AGENTS.md",
  "vite-env.d.ts",
  "LICENSE",
  "app/icons/**",
  "app/gen/**",
  "ui/src/components/arc/**",
  "**/generated/**",
  "fixtures/**",
];

const singleWord = new RegExp("^[a-z0-9]+$");

function normalizePath(path: string): string {
  return relative(process.cwd(), path).split("\\").join("/");
}

function escapeRegExp(character: string): string {
  return character.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function globToRegExp(pattern: string): RegExp {
  let source = "^";
  let index = 0;
  while (index < pattern.length) {
    const character = pattern[index] as string;
    if (character === "*" && pattern[index + 1] === "*") {
      if (pattern[index + 2] === "/") {
        source += "(?:.*/)?";
        index += 3;
      } else {
        source += ".*";
        index += 2;
      }
      continue;
    }
    if (character === "*") {
      source += "[^/]*";
      index += 1;
      continue;
    }
    if (character === "?") {
      source += "[^/]";
      index += 1;
      continue;
    }
    source += escapeRegExp(character);
    index += 1;
  }
  return new RegExp(`${source}$`);
}

function isPathException(path: string): boolean {
  return exceptions.some((pattern) => pattern.includes("/") && globToRegExp(pattern).test(path));
}

function isFileNameException(name: string): boolean {
  return exceptions.some((pattern) => !pattern.includes("/") && globToRegExp(pattern).test(name));
}

function checkFileName(path: string, name: string): Violation | null {
  const [base, ...extensions] = name.split(".");
  if (base === undefined || !singleWord.test(base)) {
    return { path, reason: `file name "${name}" is not one lowercase word` };
  }
  for (const extension of extensions) {
    if (!singleWord.test(extension)) {
      return { path, reason: `extension "${extension}" is not lowercase` };
    }
  }
  return null;
}

export function checkPath(path: string): Violation[] {
  if (isPathException(path)) return [];
  const segments = path.split("/");
  const name = segments[segments.length - 1] ?? path;
  const violations: Violation[] = [];
  segments.forEach((segment, index) => {
    if (segment.startsWith(".")) return;
    if (index === segments.length - 1) {
      if (isFileNameException(name)) return;
      const violation = checkFileName(path, segment);
      if (violation !== null) violations.push(violation);
      return;
    }
    if (!singleWord.test(segment)) {
      violations.push({ path, reason: `folder "${segment}" is not one lowercase word` });
    }
  });
  return violations;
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

export function main(): void {
  const filePaths = process.argv.slice(2);
  const paths = filePaths.length > 0 ? filePaths.map(normalizePath) : listRepositoryFiles();
  const violations = paths.flatMap(checkPath);
  for (const violation of violations) {
    console.error(`${violation.path}: ${violation.reason}`);
  }
  if (violations.length > 0) process.exit(1);
}

if (import.meta.main) main();
