import { expect, test } from "bun:test";

import { checkPackageScripts, maskSource, reportLine } from "./rules";

test("a_rust_char_literal_quote_does_not_open_a_string", () => {
  const { codeLines } = maskSource("let quote = '\"';\nlet marker = 1;", "rust");
  expect(codeLines[0]).not.toContain('"');
  expect(codeLines[1]).toContain("marker");
});

test("a_rust_char_literal_escape_does_not_open_a_string", () => {
  const { codeLines } = maskSource("let quote = '\\'';\nlet marker = 1;", "rust");
  expect(codeLines[1]).toContain("marker");
});

test("a_rust_lifetime_does_not_open_a_string", () => {
  const { codeLines } = maskSource("fn borrow<'a>(value: &'a str) -> &'a str { value }", "rust");
  expect(codeLines[0]).toBe("fn borrow<'a>(value: &'a str) -> &'a str { value }");
});

test("a_css_url_is_not_a_comment", () => {
  const { commentLines } = maskSource(".a { background: url(https://example.com); }", "css");
  expect(commentLines).toEqual([]);
});

test("a_css_block_comment_is_still_a_comment", () => {
  const { commentLines } = maskSource("/* hidden */", "css");
  expect(commentLines).toEqual([1]);
});

test("a_pnpm_script_is_reported", () => {
  const violations = checkPackageScripts("package.json", '{"scripts":{"build":"pnpm build"}}');
  expect(violations).toHaveLength(1);
  expect(violations[0]?.rule).toContain("pnpm");
});

test("a_yarn_script_is_reported", () => {
  const violations = checkPackageScripts("package.json", '{"scripts":{"build":"yarn build"}}');
  expect(violations).toHaveLength(1);
});

test("an_npm_script_is_reported", () => {
  const violations = checkPackageScripts("package.json", '{"scripts":{"build":"npm run build"}}');
  expect(violations).toHaveLength(1);
});

test("a_bun_script_is_not_reported", () => {
  const violations = checkPackageScripts("package.json", '{"scripts":{"build":"bun run build"}}');
  expect(violations).toEqual([]);
});

test("the_report_line_names_the_rule", () => {
  const line = reportLine("no-comments", {
    path: "scripts/rules.ts",
    line: 4,
    rule: "comments are not allowed",
  });
  expect(line).toBe("scripts/rules.ts:4: no-comments: comments are not allowed");
});
