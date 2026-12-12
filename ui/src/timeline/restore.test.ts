import { afterEach, beforeEach, expect, test } from "bun:test";
import { createRestorer } from "./restore";

const frames = new Map<number, FrameRequestCallback>();
const previous = {
  request: globalThis.requestAnimationFrame,
  cancel: globalThis.cancelAnimationFrame,
};

beforeEach(() => {
  let next = 0;
  globalThis.requestAnimationFrame = (callback) => {
    next += 1;
    frames.set(next, callback);
    return next;
  };
  globalThis.cancelAnimationFrame = (handle) => void frames.delete(handle);
});

afterEach(() => {
  frames.clear();
  globalThis.requestAnimationFrame = previous.request;
  globalThis.cancelAnimationFrame = previous.cancel;
});

function runFrames() {
  for (const [handle, callback] of frames) {
    frames.delete(handle);
    callback(0);
  }
}

function counters() {
  const counted = { placed: 0, acknowledged: 0 };
  return {
    counted,
    place: () => void (counted.placed += 1),
    acknowledge: () => void (counted.acknowledged += 1),
  };
}

test("a restore lands once, then acknowledges and ignores the same request again", () => {
  const restorer = createRestorer();
  const { counted, place, acknowledge } = counters();
  restorer.restore(true, place, acknowledge);
  runFrames();
  expect(counted).toEqual({ placed: 2, acknowledged: 1 });
  restorer.restore(true, place, acknowledge);
  runFrames();
  expect(counted).toEqual({ placed: 2, acknowledged: 1 });
});

test("a reader scroll before the restore lands cancels its correction for good", () => {
  const restorer = createRestorer();
  const { counted, place, acknowledge } = counters();
  restorer.restore(true, place, acknowledge);
  restorer.cancel(acknowledge);
  runFrames();
  expect(counted).toEqual({ placed: 1, acknowledged: 1 });
  restorer.cancel(acknowledge);
  restorer.restore(true, place, acknowledge);
  runFrames();
  expect(counted).toEqual({ placed: 1, acknowledged: 1 });
});

test("a reader scroll before any request arrives cancels the later request", () => {
  const restorer = createRestorer();
  const { counted, place, acknowledge } = counters();
  restorer.cancel(acknowledge);
  restorer.restore(true, place, acknowledge);
  runFrames();
  expect(counted).toEqual({ placed: 0, acknowledged: 1 });
});

test("a replaced feed without the target drops the pending correction", () => {
  const restorer = createRestorer();
  const { counted, place, acknowledge } = counters();
  restorer.restore(true, place, acknowledge);
  restorer.release();
  restorer.restore(false, place, acknowledge);
  runFrames();
  expect(counted).toEqual({ placed: 1, acknowledged: 0 });
});

test("each visit to a feed lands its own restore", () => {
  const restorer = createRestorer();
  const { counted, place, acknowledge } = counters();
  restorer.cancel(acknowledge);
  restorer.leave();
  restorer.restore(true, place, acknowledge);
  runFrames();
  expect(counted).toEqual({ placed: 2, acknowledged: 2 });
  restorer.leave();
  restorer.restore(true, place, acknowledge);
  runFrames();
  expect(counted).toEqual({ placed: 4, acknowledged: 3 });
});
