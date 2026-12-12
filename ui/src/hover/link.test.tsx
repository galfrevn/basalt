import { expect, test } from "bun:test";
import { renderToStaticMarkup } from "react-dom/server";
import { LinkCard } from "./link";

test("a link card shows the domain without www and the full address", () => {
  const markup = renderToStaticMarkup(
    <LinkCard address="https://www.example.org/guides/migrating-to-version-two" />,
  );
  expect(markup).toContain(">example.org<");
  expect(markup).toContain(">https://www.example.org/guides/migrating-to-version-two<");
});

test("an address that is not a valid URL is shown as it is", () => {
  const markup = renderToStaticMarkup(<LinkCard address="not a link" />);
  expect(markup.match(/>not a link</g)).toHaveLength(2);
});
