type HookInput = {
  tool_input?: {
    command?: string;
  };
};

type BlockedPattern = {
  pattern: RegExp;
  reason: string;
};

const blockedPatterns: BlockedPattern[] = [
  {
    pattern: /(^|[;&|(\s/])(?:npm|npx|pnpm|yarn)(?=\s|$)/,
    reason: "use bun, bunx and cargo instead of npm, npx, pnpm or yarn",
  },
  {
    pattern: /\bgit\s+rebase\b/,
    reason: "rebase is not allowed, merge instead",
  },
  {
    pattern: /\bgit\s+push\b[^\n]*(?:--force-with-lease|--force|(?:^|\s)-f(?:\s|$))/,
    reason: "force push is not allowed",
  },
  {
    pattern: /\bgit\s+push\b[^\n]*\s\+[^\s]/,
    reason: "force push is not allowed",
  },
];

export function blockedReason(command: string): string | null {
  for (const blocked of blockedPatterns) {
    if (blocked.pattern.test(command)) return blocked.reason;
  }
  return null;
}

async function main(): Promise<void> {
  const input = await Bun.stdin.text();
  let parsed: HookInput;
  try {
    parsed = JSON.parse(input) as HookInput;
  } catch {
    return;
  }
  const command = parsed.tool_input?.command;
  if (command === undefined) return;
  const reason = blockedReason(command);
  if (reason !== null) {
    process.stderr.write(`${reason}\n`);
    process.exit(2);
  }
}

if (import.meta.main) await main();
