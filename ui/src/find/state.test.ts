import type { EntryIdentifier, FindMatch, Found } from "@basalt/sdk";
import { expect, test } from "bun:test";

import { createFind, findTally, type Find } from "./state";

const settled = () => Bun.sleep(0);

function match(entry: string): FindMatch {
  return { entry, ranges: [{ start: 0, end: 4 }], quoted: [] };
}

function open(answers: Record<string, Found>): { find: Find; selected: EntryIdentifier[] } {
  const selected: EntryIdentifier[] = [];
  const find = createFind({
    find: async (query) => answers[query] ?? { loaded: 0, matches: [] },
    select: (entry) => void selected.push(entry),
  });
  find.open();
  return { find, selected };
}

test("the bar opens with what the engine counts and no matches of its own", async () => {
  const { find } = open({ "": { loaded: 30, matches: [] } });
  await settled();
  expect(find.current.isOpen).toBe(true);
  expect(find.current.loaded).toBe(30);
  expect(find.current.matches).toEqual([]);
});

test("a typed query lands on the first match and selects its post", async () => {
  const { find, selected } = open({ cold: { loaded: 30, matches: [match("a"), match("b")] } });
  find.ask("cold");
  await settled();
  expect(find.current.position).toBe(0);
  expect(selected).toEqual(["a"]);
});

test("stepping walks the matches in order and wraps at both ends", async () => {
  const { find, selected } = open({
    cold: { loaded: 30, matches: [match("a"), match("b"), match("c")] },
  });
  find.ask("cold");
  await settled();
  find.step(1);
  find.step(1);
  find.step(1);
  find.step(-1);
  expect(selected).toEqual(["a", "b", "c", "a", "c"]);
  expect(find.current.position).toBe(2);
});

test("a query that matches nothing leaves no match to step to", async () => {
  const { find, selected } = open({ zzz: { loaded: 30, matches: [] } });
  find.ask("zzz");
  await settled();
  find.step(1);
  expect(find.current.position).toBe(-1);
  expect(selected).toEqual([]);
});

test("new posts keep the reader on the match they were reading", async () => {
  const answers: Record<string, Found> = {
    cold: { loaded: 30, matches: [match("a"), match("b")] },
  };
  const { find, selected } = open(answers);
  find.ask("cold");
  await settled();
  find.step(1);
  answers["cold"] = { loaded: 31, matches: [match("fresh"), match("a"), match("b")] };
  find.refresh();
  await settled();
  expect(find.current.loaded).toBe(31);
  expect(find.current.position).toBe(2);
  expect(selected).toEqual(["a", "b"]);
});

test("the tally names the match, the matches and the posts they were found in", async () => {
  const { find } = open({
    "": { loaded: 180, matches: [] },
    cold: { loaded: 180, matches: [match("a"), match("b")] },
    zzz: { loaded: 180, matches: [] },
  });
  await settled();
  expect(findTally(find.current)).toBe("180 loaded posts");
  find.ask("cold");
  await settled();
  expect(findTally(find.current)).toBe("1 of 2 in 180 loaded posts");
  find.ask("zzz");
  await settled();
  expect(findTally(find.current)).toBe("No matches in 180 loaded posts");
});

test("closing forgets the query and answers that arrive late", async () => {
  const { find } = open({ cold: { loaded: 30, matches: [match("a")] } });
  find.ask("cold");
  find.close();
  await settled();
  expect(find.current.isOpen).toBe(false);
  expect(find.current.query).toBe("");
  expect(find.current.matches).toEqual([]);
});
