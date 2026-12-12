import { expect, test } from "bun:test";
import { watchReports } from "./report";

function setup() {
  const scroller = new EventTarget();
  const view = new EventTarget();
  const page = Object.assign(new EventTarget(), {
    visibilityState: "visible" as DocumentVisibilityState,
  });
  let sent = 0;
  const stop = watchReports(scroller, view, page, () => {
    sent += 1;
  });
  return { scroller, view, page, stop, sent: () => sent };
}

function wait(duration: number) {
  return new Promise((resolve) => setTimeout(resolve, duration));
}

test("leaving the page sends the pending position at once and only once", async () => {
  const watched = setup();
  watched.scroller.dispatchEvent(new Event("scroll"));
  watched.view.dispatchEvent(new Event("pagehide"));
  expect(watched.sent()).toBe(1);
  await wait(250);
  expect(watched.sent()).toBe(1);
  watched.stop();
  expect(watched.sent()).toBe(1);
});

test("hiding the page sends the pending position but becoming visible does not", () => {
  const watched = setup();
  watched.scroller.dispatchEvent(new Event("scroll"));
  watched.page.dispatchEvent(new Event("visibilitychange"));
  expect(watched.sent()).toBe(0);
  watched.page.visibilityState = "hidden";
  watched.page.dispatchEvent(new Event("visibilitychange"));
  expect(watched.sent()).toBe(1);
  watched.stop();
  expect(watched.sent()).toBe(1);
});

test("scrolling sends one position after the scroll settles", async () => {
  const watched = setup();
  watched.scroller.dispatchEvent(new Event("scroll"));
  await wait(100);
  watched.scroller.dispatchEvent(new Event("scroll"));
  expect(watched.sent()).toBe(0);
  await wait(250);
  expect(watched.sent()).toBe(1);
  watched.stop();
  expect(watched.sent()).toBe(1);
});

test("stopping sends a pending position", () => {
  const watched = setup();
  watched.stop();
  expect(watched.sent()).toBe(1);
  watched.scroller.dispatchEvent(new Event("scroll"));
  watched.view.dispatchEvent(new Event("pagehide"));
  expect(watched.sent()).toBe(1);
});
