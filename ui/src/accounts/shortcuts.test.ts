import { expect, test } from "bun:test";
import { plugins } from "@basalt/plugins";
import { createTransport, snapshot } from "@/host/double";
import { createHost } from "@/host/host";
import { installKeyboard } from "@/host/keyboard";
import { sampleAccounts } from "@/preview/snapshot";

function press(target: EventTarget, code: string) {
  target.dispatchEvent(
    Object.assign(new Event("keydown", { cancelable: true }), {
      key: "@",
      code,
      metaKey: false,
      ctrlKey: true,
      altKey: false,
      shiftKey: true,
    }),
  );
}

async function reading() {
  const transport = createTransport();
  const host = createHost(transport);
  await host.start();
  host.activate(plugins);
  transport.emit({ ...snapshot, accounts: [...sampleAccounts] });
  const target = new EventTarget();
  const keyboard = installKeyboard(host, target);
  return { transport, target, keyboard };
}

test("control shift and a digit switch to the account in that place", async () => {
  const { transport, target, keyboard } = await reading();
  press(target, "Digit2");
  keyboard.dispose();
  expect(transport.accountRequests).toEqual(["switch second"]);
});

test("the digit of the account already being read switches nothing", async () => {
  const { transport, target, keyboard } = await reading();
  press(target, "Digit1");
  keyboard.dispose();
  expect(transport.accountRequests).toEqual([]);
});
