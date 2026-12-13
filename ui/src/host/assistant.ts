import type {
  AssistantEvent,
  AssistantFailure,
  AssistantTask,
  Disposable,
  Listener,
  PostIdentifier,
} from "@basalt/sdk";

import { createStore } from "./store";
import type { Transport } from "./transport";

export type AssistantView =
  | { readonly phase: "closed" }
  | { readonly phase: "consent"; readonly task: AssistantTask; readonly address: string }
  | { readonly phase: "streaming"; readonly task: AssistantTask; readonly text: string }
  | { readonly phase: "finished"; readonly task: AssistantTask; readonly text: string }
  | { readonly phase: "stopped"; readonly task: AssistantTask; readonly text: string }
  | {
      readonly phase: "failed";
      readonly task: AssistantTask;
      readonly text: string;
      readonly failure: AssistantFailure;
    };

export type Schedule = (callback: () => void) => void;

export interface Assistant {
  readonly current: AssistantView;
  subscribe(listener: Listener<AssistantView>): Disposable;
  run(task: AssistantTask): Promise<void>;
  write(task: AssistantTask, signal: AbortSignal): Promise<string>;
  translate(post: PostIdentifier): Promise<void>;
  consent(): Promise<void>;
  cancel(): Promise<void>;
  dismiss(): Promise<void>;
  close(): Promise<void>;
}

const closed: AssistantView = { phase: "closed" };

function isFailure(value: unknown): value is AssistantFailure {
  return typeof value === "object" && value !== null && "kind" in value;
}

const nextFrame: Schedule = (callback) => {
  if (typeof requestAnimationFrame === "function") requestAnimationFrame(callback);
  else setTimeout(callback, 16);
};

export function createAssistant(transport: Transport, schedule: Schedule = nextFrame): Assistant {
  const view = createStore<AssistantView>(closed);
  let run = 0;
  let pending = "";
  let isScheduled = false;

  const flush = () => {
    isScheduled = false;
    const current = view.value;
    if (pending === "" || current.phase !== "streaming") return;
    view.set({ ...current, text: current.text + pending });
    pending = "";
  };

  const settle = (change: (text: string) => AssistantView) => {
    flush();
    pending = "";
    const current = view.value;
    if (current.phase === "streaming") view.set(change(current.text));
  };

  const receive = (owner: number, task: AssistantTask) => (event: AssistantEvent) => {
    if (owner !== run) return;
    if (event.kind === "text") {
      pending += event.text;
      if (!isScheduled) {
        isScheduled = true;
        schedule(flush);
      }
    } else if (event.kind === "finished") {
      settle((text) => ({ phase: "finished", task, text }));
    } else {
      settle((text) => ({ phase: "failed", task, text, failure: event.failure }));
    }
  };

  let abandonWriting: (() => void) | null = null;

  const takeOver = () => {
    const abandon = abandonWriting;
    abandonWriting = null;
    abandon?.();
  };

  const write = (task: AssistantTask, signal: AbortSignal) =>
    new Promise<string>((resolve, reject) => {
      if (view.value.phase === "streaming") {
        reject(new Error("The assistant is answering something else."));
        return;
      }
      takeOver();
      let text = "";
      let isSettled = false;
      const give = (finish: () => void) => {
        if (isSettled) return;
        isSettled = true;
        if (abandonWriting === abandon) abandonWriting = null;
        finish();
      };
      const abandon = () => give(() => reject(new Error("The assistant started something else.")));
      abandonWriting = abandon;
      signal.addEventListener(
        "abort",
        () =>
          give(() => {
            void transport.cancelAssistant();
            reject(new Error("The summary was no longer needed."));
          }),
        { once: true },
      );
      void transport
        .runAssistant(task, (event) => {
          if (isSettled) return;
          if (event.kind === "text") text += event.text;
          else if (event.kind === "finished") give(() => resolve(text));
          else give(() => reject(event.failure));
        })
        .catch((cause: unknown) => give(() => reject(cause)));
    });

  const start = async (task: AssistantTask) => {
    takeOver();
    const owner = ++run;
    pending = "";
    view.set({ phase: "streaming", task, text: "" });
    try {
      await transport.runAssistant(task, receive(owner, task));
    } catch (cause) {
      if (owner !== run) return;
      const failure: AssistantFailure = isFailure(cause) ? cause : { kind: "unreachable" };
      view.set(
        failure.kind === "consentRequired"
          ? { phase: "consent", task, address: failure.address }
          : { phase: "failed", task, text: "", failure },
      );
    }
  };

  const cancel = async () => {
    takeOver();
    if (view.value.phase !== "streaming") return;
    run += 1;
    const current = view.value;
    view.set({ phase: "stopped", task: current.task, text: current.text + pending });
    pending = "";
    await transport.cancelAssistant();
  };

  const close = async () => {
    takeOver();
    const wasStreaming = view.value.phase === "streaming";
    run += 1;
    pending = "";
    view.set(closed);
    if (wasStreaming) await transport.cancelAssistant();
  };

  return {
    get current() {
      return view.value;
    },
    subscribe: view.subscribe,
    run: start,
    write,
    translate: (post) => transport.translatePost(post),
    async consent() {
      const current = view.value;
      if (current.phase !== "consent") return;
      await transport.consentAssistant();
      await start(current.task);
    },
    cancel,
    dismiss: () => (view.value.phase === "streaming" ? cancel() : close()),
    close,
  };
}
