export interface Prefetch {
  ahead(sources: readonly string[]): () => void;
  intend(sources: readonly string[]): void;
}

type Idle = (callback: () => void) => void;

const idleTimeout = 300;

function whenIdle(callback: () => void): void {
  if (typeof window !== "undefined" && window.requestIdleCallback)
    window.requestIdleCallback(callback, { timeout: idleTimeout });
  else setTimeout(callback, 0);
}

function isSame(left: readonly string[], right: readonly string[]): boolean {
  return left.length === right.length && left.every((source, index) => source === right[index]);
}

export function createPrefetch(
  send: (sources: readonly string[]) => Promise<void>,
  idle: Idle = whenIdle,
): Prefetch {
  let ahead: readonly string[] = [];
  let intended: readonly string[] = [];
  let sent: readonly string[] = [];
  let isScheduled = false;
  const flush = () => {
    isScheduled = false;
    const wanted = [...new Set([...intended, ...ahead])];
    if (isSame(wanted, sent)) return;
    sent = wanted;
    void send(wanted).catch(() => {});
  };
  const schedule = () => {
    if (isScheduled) return;
    isScheduled = true;
    idle(flush);
  };
  return {
    ahead(sources) {
      ahead = sources;
      schedule();
      return () => {
        if (ahead !== sources) return;
        ahead = [];
        schedule();
      };
    },
    intend(sources) {
      intended = sources;
      schedule();
    },
  };
}
