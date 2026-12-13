import { expect, test } from "bun:test";
import { renderToStaticMarkup } from "react-dom/server";
import { HostProvider } from "../host/context";
import { createTransport, snapshot } from "../host/double";
import { createHost, type ApplicationHost } from "../host/host";
import { Toast } from "./toast";

async function started() {
  const transport = createTransport();
  const host = createHost(transport);
  await host.start();
  transport.emit(snapshot);
  return { transport, host };
}

function shown(host: ApplicationHost) {
  return renderToStaticMarkup(
    <HostProvider host={host}>
      <Toast />
    </HostProvider>,
  );
}

test("a quiet moment shows no notice at all", async () => {
  const { host } = await started();
  expect(shown(host)).not.toContain("Please try again.");
  expect(shown(host)).not.toContain("Post hidden");
});

test("something that went wrong says so and asks for another try", async () => {
  const { host } = await started();
  host.failure.set("The filter could not be updated.");
  const markup = shown(host);
  expect(markup).toContain("The filter could not be updated.");
  expect(markup).toContain("Please try again.");
});

test("hiding a post offers to undo it", async () => {
  const { host } = await started();
  await host.filter.setHidden("post-1", true);
  const markup = shown(host);
  expect(markup).toContain("Post hidden");
  expect(markup).toContain("Undo");
});

test("showing a post again offers nothing", async () => {
  const { host } = await started();
  await host.filter.setHidden("post-1", true);
  await host.filter.setHidden("post-1", false);
  expect(shown(host)).not.toContain("Post hidden");
});

test("a hide the site refused offers no undo", async () => {
  const transport = createTransport();
  const host = createHost(transport);
  await host.start();
  transport.emit(snapshot);
  transport.setHidden = async () => {
    throw new Error("refused");
  };
  await host.filter.setHidden("post-1", true);
  const markup = shown(host);
  expect(markup).not.toContain("Post hidden");
  expect(markup).toContain("The filter could not be updated.");
});
