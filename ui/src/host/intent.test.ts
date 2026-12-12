import type { Entry, Portrait, Snapshot } from "@basalt/sdk";
import { describe, expect, test } from "bun:test";

import { createTransport, snapshot } from "./double";
import { createHost } from "./host";
import { personAnchor } from "./hover";
import { installIntent } from "./intent";

const delays = { selection: 30, pointer: 20 };
const rested = () => Bun.sleep(60);

class Node {
  private readonly attributes: Map<string, string>;

  constructor(
    readonly parent: Node | null,
    attributes: Record<string, string>,
  ) {
    this.attributes = new Map(Object.entries(attributes));
  }

  closest(selectors: string): Node | null {
    const name = selectors.slice(1, -1);
    if (this.attributes.has(name)) return this;
    return this.parent?.closest(selectors) ?? null;
  }

  getAttribute(name: string): string | null {
    return this.attributes.get(name) ?? null;
  }
}

function row(identifier: string): Node {
  return new Node(null, { "data-row": identifier });
}

function withPhoto(entry: Entry): Entry {
  if (entry.kind !== "post" || entry.identifier !== "first") return entry;
  return {
    ...entry,
    post: {
      ...entry.post,
      media: [
        {
          kind: "video",
          source: "clip.mp4",
          poster: "poster.jpg",
          width: 640,
          height: 360,
          isLooping: false,
        },
        {
          kind: "photo",
          source: "photo.jpg",
          original: "photo.jpg",
          width: 1600,
          height: 900,
          description: null,
        },
      ],
    },
  } as Entry;
}

const withPhotos: Snapshot = {
  ...snapshot,
  feed: { ...snapshot.feed, entries: snapshot.feed.entries.map(withPhoto) },
};

function portrait(handle: string): Portrait {
  return {
    identifier: handle,
    name: handle,
    handle,
    avatar: `${handle}.jpg`,
    isVerified: false,
    bio: [],
    followers: null,
    following: null,
    isFollowingReader: null,
    banner: null,
    location: null,
  };
}

async function setup() {
  const double = createTransport();
  const asked: string[] = [];
  const connection = {
    ...double,
    snapshot: async () => withPhotos,
    image: (address: string, size: number) => {
      asked.push(address);
      return `${address}@${size}`;
    },
    portrait: async (handle: string) => portrait(handle),
  };
  const host = createHost(connection);
  await host.start();
  const window = new EventTarget();
  const installation = installIntent(host, window, delays);
  const send = (type: string, target: unknown) => {
    const event = new Event(type);
    Object.defineProperty(event, "target", { value: target });
    Object.defineProperty(event, "pointerType", { value: "mouse" });
    Object.defineProperty(event, "relatedTarget", { value: target });
    window.dispatchEvent(event);
  };
  return { host, prefetched: double.prefetched, asked, send, installation };
}

describe("intent", () => {
  test("a selection resting on a post prefetches its first photo at the viewer's size", async () => {
    const { host, prefetched } = await setup();
    host.selection.set("first");
    await rested();
    expect(prefetched).toEqual([["photo.jpg@1600"]]);
  });

  test("a selection that moves on before resting prefetches nothing for the post it left", async () => {
    const { host, prefetched, asked } = await setup();
    host.selection.set("first");
    host.selection.set("second");
    await rested();
    expect(asked).toEqual([]);
    expect(prefetched).toEqual([]);
  });

  test("a pointer resting on a row prefetches like a resting selection", async () => {
    const { send, prefetched } = await setup();
    send("pointerover", row("first"));
    await rested();
    expect(prefetched).toEqual([["photo.jpg@1600"]]);
  });

  test("scrolling before the pointer rests cancels it", async () => {
    const { send, prefetched, asked } = await setup();
    send("pointerover", row("first"));
    send("scroll", null);
    await rested();
    expect(asked).toEqual([]);
    expect(prefetched).toEqual([]);
  });

  test("a pointer resting on an author prefetches the avatar at the profile size", async () => {
    const { send, prefetched } = await setup();
    send("pointerover", new Node(row("first"), personAnchor("mara")));
    await rested();
    expect(prefetched).toEqual([["mara.jpg@134"]]);
  });

  test("a pointer that stays on one row asks once, and nothing is asked after removal", async () => {
    const { send, asked, installation, host } = await setup();
    const first = row("first");
    send("pointerover", first);
    await rested();
    send("pointerover", first);
    await rested();
    expect(asked).toEqual(["photo.jpg"]);
    installation.dispose();
    send("pointerover", new Node(first, personAnchor("mara")));
    host.selection.set("first");
    await rested();
    expect(asked).toEqual(["photo.jpg"]);
  });
});
