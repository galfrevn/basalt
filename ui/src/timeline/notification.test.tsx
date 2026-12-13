import { expect, test } from "bun:test";
import type { Author, NotificationEntry } from "@basalt/sdk";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { HostProvider } from "../host/context";
import { createHost } from "../host/host";
import { createPreview } from "../host/preview";
import { Byline } from "./author";
import { NotificationRow } from "./notification";

const person: Author = {
  identifier: "ann",
  name: "Ann",
  handle: "ann",
  avatar: null,
  isVerified: false,
};

function render(element: React.ReactNode): string {
  return renderToStaticMarkup(
    <HostProvider host={createHost(createPreview())}>{element}</HostProvider>,
  );
}

test("invalid dates do not render a time element in post bylines", () => {
  for (const createdAt of ["", "invalid"]) {
    expect(render(createElement(Byline, { author: person, createdAt }))).not.toContain("<time");
  }
});

test("notification names are bold only as whole words and the strip stops after three avatars", () => {
  const people = [
    person,
    ...Array.from({ length: 8 }, (_, position) => ({
      ...person,
      identifier: `p${position}`,
      name: `Person${position}`,
    })),
  ];
  const entry: NotificationEntry = {
    identifier: "notification",
    notification: {
      identifier: "notification",
      kind: "liked",
      people,
      peopleCount: 9,
      message: [{ kind: "text", text: "Annabelle and Ann liked your post" }],
      createdAt: "invalid",
      post: null,
      target: null,
      isUnread: false,
    },
  };
  const markup = render(
    createElement(NotificationRow, { entry, position: 1, total: 1, isSelected: false }),
  );
  expect(markup).toContain("Annabelle and <strong");
  expect(markup).toContain(">Ann</strong>");
  expect(markup).toContain('aria-label="Person1"');
  expect(markup).not.toContain('aria-label="Person2"');
  expect(markup).not.toContain("<time");
});

test("the longest name wins where names overlap and the list of actors is bold as one clause", () => {
  const people = [
    person,
    { ...person, identifier: "lee", name: "Ann Lee" },
    { ...person, identifier: "bob", name: "Bob (he/him)" },
  ];
  const entry: NotificationEntry = {
    identifier: "notification",
    notification: {
      identifier: "notification",
      kind: "liked",
      people,
      peopleCount: 3,
      message: [{ kind: "text", text: "Ann Lee, Ann Leex, Bob (he/him) and Ann liked your post" }],
      createdAt: "invalid",
      post: null,
      target: null,
      isUnread: false,
    },
  };
  const markup = render(
    createElement(NotificationRow, { entry, position: 1, total: 1, isSelected: false }),
  );
  const bold = [...markup.matchAll(/<strong[^>]*>([^<]*)<\/strong>/g)].map((match) => match[1]);
  expect(bold).toEqual(["Ann Lee, Ann", "Bob (he/him) and Ann"]);
});

test("a notification bolds its actors and the others they stand for, not the words between", () => {
  const people = [
    person,
    { ...person, identifier: "lee", name: "Lee" },
    { ...person, identifier: "kim", name: "Kim" },
  ];
  const entry: NotificationEntry = {
    identifier: "notification",
    notification: {
      identifier: "notification",
      kind: "liked",
      people,
      peopleCount: 20,
      message: [{ kind: "text", text: "Ann, Lee and 18 others liked a post Kim shared" }],
      createdAt: "invalid",
      post: null,
      target: null,
      isUnread: false,
    },
  };
  const markup = render(
    createElement(NotificationRow, { entry, position: 1, total: 1, isSelected: false }),
  );
  const bold = [...markup.matchAll(/<strong[^>]*>([^<]*)<\/strong>/g)].map((match) => match[1]);
  expect(bold).toEqual(["Ann, Lee and 18 others", "Kim"]);
});
