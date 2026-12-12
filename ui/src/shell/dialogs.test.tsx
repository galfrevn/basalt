import { expect, test } from "bun:test";
import { lazy } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { OnceOpened } from "./dialogs";

function countedDialog() {
  const requests = { count: 0 };
  const Dialog = lazy(() => {
    requests.count++;
    return new Promise<{ default: () => null }>(() => {});
  });
  return { requests, Dialog };
}

test("a dialog that has never opened requests none of its code", () => {
  const { requests, Dialog } = countedDialog();
  const html = renderToStaticMarkup(
    <OnceOpened isOpen={false}>
      <Dialog />
    </OnceOpened>,
  );
  expect(html).toBe("");
  expect(requests.count).toBe(0);
});

test("an opening dialog requests its code and renders it", () => {
  const { requests, Dialog } = countedDialog();
  renderToStaticMarkup(
    <OnceOpened isOpen>
      <Dialog />
    </OnceOpened>,
  );
  expect(requests.count).toBe(1);
  expect(
    renderToStaticMarkup(
      <OnceOpened isOpen>
        <p>Settings</p>
      </OnceOpened>,
    ),
  ).toBe("<p>Settings</p>");
});
