import { expect, test } from "bun:test";
import { renderToStaticMarkup } from "react-dom/server";
import { HostProvider } from "@/host/context";
import { createTransport, snapshot } from "@/host/double";
import { createHost } from "@/host/host";
import { HiddenPost } from "./filtered";

test("quieted posts offer an accessible way to undo their rule", () => {
  const entry = snapshot.feed.entries[0];
  if (!entry) throw new Error("missing post");
  const host = createHost(createTransport());
  for (const [kind, label] of [
    ["hidden", "Undo hiding"],
    ["muted", "Unmute"],
  ] as const) {
    const markup = renderToStaticMarkup(
      <HostProvider host={host}>
        <HiddenPost filtered={{ entry, reason: { kind } }} />
      </HostProvider>,
    );
    expect(markup).toContain(label);
  }
});
