import { expect, test } from "bun:test";

import { checkPath } from "./naming";

test("a_bad_folder_above_an_exempt_file_is_reported", () => {
  const violations = checkPath("Bad_Folder/package.json");
  expect(violations).toHaveLength(1);
  expect(violations[0]?.reason).toContain("Bad_Folder");
});

test("an_exempt_file_name_at_the_root_is_allowed", () => {
  expect(checkPath("package.json")).toEqual([]);
});

test("a_path_glob_exception_exempts_everything_under_it", () => {
  expect(checkPath("ui/src/components/arc/Bad_Name.tsx")).toEqual([]);
});

test("a_generated_folder_below_a_bad_folder_is_exempt", () => {
  expect(checkPath("Bad_Folder/generated/Post.ts")).toEqual([]);
});

test("a_test_file_keeps_a_one_word_base_and_is_allowed", () => {
  expect(checkPath("scripts/rules.test.ts")).toEqual([]);
});

test("a_file_with_a_two_word_base_is_reported", () => {
  expect(checkPath("scripts/badName.ts")).not.toEqual([]);
});
