import { describe, expect, test } from "bun:test";

import { createPrefetch } from "./prefetch";

function setup() {
  const sent: (readonly string[])[] = [];
  const waiting: (() => void)[] = [];
  const prefetch = createPrefetch(
    async (sources) => {
      sent.push(sources);
    },
    (callback) => waiting.push(callback),
  );
  const idle = () => waiting.splice(0).forEach((callback) => callback());
  return { prefetch, sent, idle };
}

describe("prefetch", () => {
  test("the images a reader is about to open go before the rows ahead, each once", () => {
    const { prefetch, sent, idle } = setup();
    prefetch.ahead(["avatar", "photo", "avatar"]);
    prefetch.intend(["full photo", "photo"]);
    idle();
    expect(sent).toEqual([["full photo", "photo", "avatar"]]);
  });

  test("updates within one idle period are sent together and only when idle", () => {
    const { prefetch, sent, idle } = setup();
    prefetch.ahead(["first"]);
    prefetch.ahead(["second"]);
    prefetch.ahead(["third"]);
    expect(sent).toEqual([]);
    idle();
    expect(sent).toEqual([["third"]]);
  });

  test("an unchanged wish is not sent again", () => {
    const { prefetch, sent, idle } = setup();
    prefetch.ahead(["a", "b"]);
    idle();
    prefetch.ahead(["a", "b"]);
    idle();
    expect(sent).toEqual([["a", "b"]]);
  });

  test("releasing the rows ahead empties the wish so queued downloads stop", () => {
    const { prefetch, sent, idle } = setup();
    const release = prefetch.ahead(["a"]);
    idle();
    release();
    idle();
    expect(sent).toEqual([["a"], []]);
  });

  test("releasing an older set leaves the newer one in place", () => {
    const { prefetch, sent, idle } = setup();
    const releaseOlder = prefetch.ahead(["older"]);
    prefetch.ahead(["newer"]);
    idle();
    releaseOlder();
    idle();
    expect(sent).toEqual([["newer"]]);
  });
});
