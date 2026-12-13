import { expect, test } from "bun:test";
import { renderToStaticMarkup } from "react-dom/server";
import { HostProvider } from "@/host/context";
import { createTransport } from "@/host/double";
import { createHost } from "@/host/host";
import { AssistantPanel } from "./panel";

async function rendered() {
  const transport = createTransport();
  const host = createHost(transport);
  await host.start();
  const render = () =>
    renderToStaticMarkup(
      <HostProvider host={host}>
        <AssistantPanel />
      </HostProvider>,
    );
  return { transport, host, render };
}

test("the disclosure names the provider address and what is sent before anything is", async () => {
  const { transport, host, render } = await rendered();
  transport.assistant.refusal = {
    kind: "consentRequired",
    address: "https://router.example.com/api/v1",
  };
  await host.assistant.run({ kind: "explain", post: "first" });
  const markup = render();
  expect(markup).toContain("Send posts to this provider?");
  expect(markup).toContain("https://router.example.com/api/v1");
  expect(markup).toContain("authors&#x27; names");
  expect(transport.assistant.consents).toBe(0);
});

test("a failure explains what to change and offers the settings", async () => {
  const { transport, host, render } = await rendered();
  transport.assistant.refusal = { kind: "missingKey" };
  await host.assistant.run({ kind: "translate", post: "first" });
  const markup = render();
  expect(markup).toContain("Translation");
  expect(markup).toContain("Save a key for the remote provider in Settings.");
  expect(markup).toContain("Open settings");
});

test("an empty missed summary says nothing is new", async () => {
  const { transport, host, render } = await rendered();
  transport.assistant.refusal = { kind: "nothingToRead" };
  await host.assistant.run({ kind: "missed", tab: "following" });
  expect(render()).toContain("Nothing new since you last read.");
});

test("the answer quotes the post it is about and names where it runs", async () => {
  const { transport, host, render } = await rendered();
  await host.assistant.run({ kind: "explain", post: "first" });
  transport.assistant.send({ kind: "text", text: "A point" });
  const markup = render();
  expect(markup).toContain("Reader");
  expect(markup).toContain("On this Mac · small-model");
  expect(markup).toContain("Stop");
});

test("a summary of what you missed quotes no post", async () => {
  const { host, render } = await rendered();
  await host.assistant.run({ kind: "missed", tab: "forYou" });
  expect(render()).not.toContain("Reader");
});

test("a finished answer can be copied and the panel renders nothing when closed", async () => {
  const { transport, host, render } = await rendered();
  await host.assistant.run({ kind: "summarize", post: "first" });
  transport.assistant.send({ kind: "text", text: "- One point" });
  transport.assistant.send({ kind: "finished" });
  expect(render()).toContain("- One point");
  expect(render()).toContain("Copy");
  await host.assistant.close();
  expect(render()).toBe("");
});
