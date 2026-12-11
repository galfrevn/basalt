import type { Disposable, Listener } from "@basalt/sdk";

export interface Store<Value> {
  readonly value: Value;
  set(value: Value): void;
  subscribe(listener: Listener<Value>): Disposable;
}

export function createStore<Value>(initial: Value): Store<Value> {
  let value = initial;
  const listeners = new Set<Listener<Value>>();
  return {
    get value() {
      return value;
    },
    set(next) {
      value = next;
      for (const listener of listeners) listener(next);
    },
    subscribe(listener) {
      listeners.add(listener);
      return { dispose: () => void listeners.delete(listener) };
    },
  };
}
