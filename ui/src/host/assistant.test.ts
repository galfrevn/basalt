import { describe, expect, test } from "bun:test";
import type { AssistantTask, Digest, Snapshot } from "@basalt/sdk";
import { plugins } from "@basalt/plugins";

import { createAssistant, type AssistantView } from "./assistant";
import { createTransport, snapshot } from "./double";
import { createHost } from "./host";
import { installKeyboard } from "./keyboard";

const task: AssistantTask = { kind: "explain", post: "first" };
const digest: Digest = { missed: 24, sections: [] };

function withProvider(provider: "local" | "remote"): Snapshot {
  return {
    ...snapshot,
    preferences: {
      ...snapshot.preferences,
      assistant: { ...snapshot.preferences.assistant, provider },
    },
  };
}

function manualFrames() {
  const frames: (() => void)[] = [];
  return {
    schedule: (callback: () => void) => void frames.push(callback),
    run: () => frames.splice(0).forEach((frame) => frame()),
    get count() {
      return frames.length;
    },
  };
}

function watched() {
  const transport = createTransport();
  const frames = manualFrames();
  const assistant = createAssistant(transport, frames.schedule);
  const views: AssistantView[] = [];
  assistant.subscribe((view) => views.push(view));
  return { transport, frames, assistant, views };
}

function press(target: EventTarget, key: string) {
  const event = Object.assign(new Event("keydown", { cancelable: true }), {
    key,
    metaKey: false,
    ctrlKey: false,
    altKey: false,
    shiftKey: false,
  });
  target.dispatchEvent(event);
}

describe("assistant", () => {
  test("streamed pieces reach the panel once per frame", async () => {
    const { transport, frames, assistant, views } = watched();
    await assistant.run(task);
    expect(transport.assistant.tasks).toEqual([task]);
    for (const piece of ["The ", "post ", "is ", "a ", "joke."])
      transport.assistant.send({ kind: "text", text: piece });
    expect(frames.count).toBe(1);
    expect(views).toHaveLength(1);
    frames.run();
    expect(views).toHaveLength(2);
    expect(assistant.current).toEqual({ phase: "streaming", task, text: "The post is a joke." });
  });

  test("the end of the stream shows the whole answer without waiting for a frame", async () => {
    const { transport, assistant } = watched();
    await assistant.run(task);
    transport.assistant.send({ kind: "text", text: "All of it" });
    transport.assistant.send({ kind: "finished" });
    expect(assistant.current).toEqual({ phase: "finished", task, text: "All of it" });
  });

  test("a remote provider asks for consent once and then runs the same task", async () => {
    const { transport, assistant } = watched();
    transport.assistant.refusal = {
      kind: "consentRequired",
      address: "https://router.example.com/api/v1",
    };
    await assistant.run(task);
    expect(assistant.current).toEqual({
      phase: "consent",
      task,
      address: "https://router.example.com/api/v1",
    });
    await assistant.consent();
    expect(transport.assistant.consents).toBe(1);
    expect(transport.assistant.tasks).toEqual([task, task]);
    expect(assistant.current.phase).toBe("streaming");
  });

  test("closing the disclosure sends nothing", async () => {
    const { transport, assistant } = watched();
    transport.assistant.refusal = { kind: "consentRequired", address: "https://example.com/v1" };
    await assistant.run(task);
    await assistant.close();
    expect(assistant.current.phase).toBe("closed");
    expect(transport.assistant.consents).toBe(0);
    expect(transport.assistant.tasks).toHaveLength(1);
  });

  test("stopping keeps what arrived, aborts the stream and ignores what comes after", async () => {
    const { transport, frames, assistant } = watched();
    await assistant.run(task);
    transport.assistant.send({ kind: "text", text: "Half " });
    await assistant.cancel();
    expect(transport.assistant.cancels).toBe(1);
    transport.assistant.send({ kind: "text", text: "more" });
    transport.assistant.send({ kind: "finished" });
    frames.run();
    expect(assistant.current).toEqual({ phase: "stopped", task, text: "Half " });
  });

  test("a refusal before the stream starts shows its reason", async () => {
    const { transport, assistant } = watched();
    transport.assistant.refusal = { kind: "missingModel" };
    await assistant.run(task);
    expect(assistant.current).toEqual({
      phase: "failed",
      task,
      text: "",
      failure: { kind: "missingModel" },
    });
  });

  test("a failure in the stream keeps the text that arrived", async () => {
    const { transport, assistant } = watched();
    await assistant.run(task);
    transport.assistant.send({ kind: "text", text: "Partial" });
    transport.assistant.send({ kind: "failed", failure: { kind: "interrupted" } });
    expect(assistant.current).toEqual({
      phase: "failed",
      task,
      text: "Partial",
      failure: { kind: "interrupted" },
    });
  });
});

async function started() {
  const transport = createTransport();
  const host = createHost(transport);
  host.activate(plugins);
  await host.start();
  return { transport, host };
}

describe("assistant plugin", () => {
  test("each command asks about the selected post only after a gesture", async () => {
    const { transport, host } = await started();
    expect(transport.assistant.tasks).toEqual([]);
    await host.commands.run("assistant.explain");
    expect(transport.assistant.tasks).toEqual([]);
    host.selection.set("second");
    expect(host.commands.bound("a e")?.identifier).toBe("assistant.explain");
    expect(host.commands.bound("a t")?.identifier).toBe("assistant.translate");
    await host.commands.run("assistant.explain");
    await host.commands.run("assistant.translate");
    await host.commands.run("assistant.summarize");
    await host.commands.run("assistant.missed");
    expect(transport.assistant.tasks).toEqual([
      { kind: "explain", post: "second" },
      { kind: "translate", post: "second" },
      { kind: "summarize", post: "second" },
      { kind: "missed", tab: "forYou" },
    ]);
  });

  test("summarizing on an open post asks about its whole conversation", async () => {
    const { transport, host } = await started();
    const conversation: Snapshot = { ...snapshot, surface: { kind: "post", identifier: "first" } };
    transport.emit(conversation);
    await host.commands.run("assistant.summarize");
    expect(transport.assistant.tasks).toEqual([{ kind: "summarize", post: "first" }]);
  });

  test("turning the plugin off removes its commands and closes its panel", async () => {
    const { transport, host } = await started();
    host.selection.set("first");
    await host.commands.run("assistant.explain");
    expect(host.assistant.current.phase).toBe("streaming");
    await host.plugins.setEnabled("assistant", false);
    expect(host.assistant.current.phase).toBe("closed");
    expect(transport.assistant.cancels).toBe(1);
    expect(host.commands.bound("a e")).toBeUndefined();
  });

  test("a local model writes the digest summary and a remote one withdraws it", async () => {
    const { transport, host } = await started();
    const summarizer = host.digest.summarizer;
    if (!summarizer) throw new Error("the summarizer was not offered");
    const summary = summarizer(digest, new AbortController().signal);
    await Promise.resolve();
    expect(transport.assistant.tasks).toEqual([{ kind: "missed", tab: "forYou" }]);
    transport.assistant.send({ kind: "text", text: "Two threads " });
    transport.assistant.send({ kind: "text", text: "about cold start." });
    transport.assistant.send({ kind: "finished" });
    expect(await summary).toBe("Two threads about cold start.");
    expect(host.assistant.current.phase).toBe("closed");
    transport.emit(withProvider("remote"));
    expect(host.digest.summarizer).toBeNull();
    transport.emit(withProvider("local"));
    expect(host.digest.summarizer).not.toBeNull();
    await host.plugins.setEnabled("assistant", false);
    expect(host.digest.summarizer).toBeNull();
  });

  test("escape stops a streaming answer and a second escape closes the panel", async () => {
    const { transport, host } = await started();
    const target = new EventTarget();
    installKeyboard(host, target);
    host.selection.set("first");
    await host.commands.run("assistant.translate");
    press(target, "Escape");
    await Promise.resolve();
    expect(host.assistant.current.phase).toBe("stopped");
    expect(transport.assistant.cancels).toBe(1);
    expect(host.navigation.current.destination).toBe("home");
    press(target, "Escape");
    await Promise.resolve();
    expect(host.assistant.current.phase).toBe("closed");
  });
});
