import { describe, expect, test } from "bun:test";

import { createPager } from "./pager";

function loads() {
  const finishers: (() => void)[] = [];
  let started = 0;
  const load = () => {
    started += 1;
    return new Promise<void>((resolve) => void finishers.push(resolve));
  };
  const finish = async () => {
    finishers.shift()?.();
    await Bun.sleep(0);
  };
  return { load, finish, started: () => started };
}

describe("pager", () => {
  test("a page that is already requested is not requested again while it loads", () => {
    const { load, started } = loads();
    const request = createPager(load);
    request(20);
    request(20);
    expect(started()).toBe(1);
  });

  test("a page that lands asks for the next one before the first request settles", () => {
    const { load, started } = loads();
    const request = createPager(load);
    request(20);
    request(29);
    expect(started()).toBe(2);
  });

  test("a request that settles without a new page can be asked again", async () => {
    const { load, finish, started } = loads();
    const request = createPager(load);
    request(20);
    await finish();
    request(20);
    expect(started()).toBe(2);
  });

  test("a request that fails can be asked again", async () => {
    let started = 0;
    const request = createPager(() => {
      started += 1;
      return Promise.reject(new Error("offline"));
    });
    request(20);
    await Bun.sleep(0);
    request(20);
    expect(started).toBe(2);
  });
});
