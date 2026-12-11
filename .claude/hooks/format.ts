import { isAbsolute, relative } from "node:path";

type HookInput = {
  tool_input?: {
    file_path?: string;
  };
};

const projectDirectory = process.env.CLAUDE_PROJECT_DIR ?? process.cwd();

function formatterFor(filePath: string): string[] | null {
  if (filePath.endsWith(".rs")) return ["rustfmt", "--edition", "2024", filePath];
  if (/\.(?:ts|tsx|json|css|md)$/.test(filePath)) return ["bunx", "oxfmt", filePath];
  return null;
}

function withinCheckout(projectPath: string): string {
  return projectPath.replace(/^\.claude\/worktrees\/[^/]+\//, "");
}

async function main(): Promise<void> {
  const input = await Bun.stdin.text();
  let parsed: HookInput;
  try {
    parsed = JSON.parse(input) as HookInput;
  } catch {
    return;
  }
  const filePath = parsed.tool_input?.file_path;
  if (filePath === undefined) return;
  const projectPath = withinCheckout(relative(projectDirectory, filePath));
  if (projectPath.startsWith("..") || isAbsolute(projectPath)) return;

  const formatter = formatterFor(filePath);
  if (formatter !== null) {
    const result = Bun.spawnSync({
      cmd: formatter,
      cwd: projectDirectory,
      stdout: "inherit",
      stderr: "inherit",
    });
    if (result.exitCode !== 0) process.exit(2);
  }

  const naming = Bun.spawnSync({
    cmd: ["bun", `${projectDirectory}/scripts/naming.ts`, projectPath],
    cwd: projectDirectory,
    stdout: "pipe",
    stderr: "pipe",
  });
  if (naming.exitCode !== 0) {
    process.stderr.write(naming.stdout.toString());
    process.stderr.write(naming.stderr.toString());
    process.exit(2);
  }
}

await main();
