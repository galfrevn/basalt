import type { Post, PostEntry } from "@basalt/sdk";

import { flatImage, type Artboard } from "../artboard";
import { author, entry, post, snapshot, tally, words } from "./base";

const now = "2026-12-12T18:30:00Z";
const kenji = author("kenji", "Kenji Mori", "kenjimori");

const fillerA =
  "The pattern repeats in every one of these bugs. A local write and a remote write race, and the loser is decided by something nobody controls: the clock, the network, the order a queue happens to drain. The fix is never clever. It is always to make the order explicit, to stamp every change with something that does not depend on whose machine is faster, and to let the merge be a pure function of the stamps. Once that is true the test writes itself: take two copies, apply the same set of changes in two different orders, and assert that both copies end in the same state. If they do not, the bug is not in the network. It is in the merge. I keep a folder of these. Every time a sync bug ships, I add the smallest reproduction I can find and the one assertion that would have caught it. The folder is not a museum. It is a checklist I run against any new storage layer before I trust it. Deletes that arrive before their target. Edits that arrive twice. A rename that collides with a create. A clock that jumps forward an hour because the laptop was asleep. None of these are exotic, and all of them are cheap to test once you stop assuming the happy order. The happy order is the one case production never gives you. There is a second folder, smaller, for the ones I have not fixed yet. It has three entries and I look at it every Monday. Two of them are the same bug wearing different clothes, which is the most common shape a hard problem takes. The third is a genuine unknown, and I am not sure it is solvable without changing how the app stores time in the first place.";

const fillerB =
  "There is a version of this that is about people rather than machines. Two devices, two people, the same note. One of them edits the title while the other edits the body, and both are sure they have the latest copy. The software has to decide, quietly, without asking, and the decision has to be one they can live with. Most of the time that means keeping both edits and showing the reader that something changed. It is slower to build and it is the only honest answer. The alternative is to pick a winner and hide the loser, and people notice when their words disappear. So the test I would write first is not about performance. It is about honesty. Freeze one clock, shuffle one queue, drop one message, and check that nothing is silently lost. If the storage layer cannot survive that, no amount of caching will save it, because the cache is only ever a copy of a state that was already wrong. Fix the order first. Everything else is easier once the order is real. I have watched teams spend a quarter on a faster merge and a day on the test that would have found the bug, and the day was always the better trade. The merge is a pure function of the stamps, so the stamps are the whole design. Get them right and the rest is bookkeeping. Get them wrong and every screen is a guess about whose copy is newer, which is a guess the reader should never have to make. There is one more thing I would tell anyone starting this work. Write the failing test before you write the merge, and write it in the shape of a story a person would recognise. Two devices, one note, one of them asleep. If the test reads like that, the fix will too, and the fix will be something you can explain to the person whose words went missing. That is the whole job, really: make the order real, then show your work.";

const thread: readonly Post[] = [
  post(
    "sync-1",
    kenji,
    "2026-12-12T09:00:00Z",
    [
      words(
        "A list of every sync bug I have shipped, and the one test that would have caught each. None of them were exotic. All of them were about time.",
      ),
    ],
    tally(0, 0, 0, null),
  ),
  {
    ...post(
      "sync-2",
      kenji,
      "2026-12-12T09:01:00Z",
      [
        words(
          "The first one: two devices edit the same note offline, both come back online, and the one with the faster clock wins. The test is simple. Freeze one clock an hour behind and check that both edits survive.",
        ),
      ],
      tally(0, 0, 0, null),
    ),
    media: [
      {
        kind: "photo",
        source: flatImage("#2A2233", 1600, 800),
        original: flatImage("#2A2233", 1600, 800),
        width: 1600,
        height: 800,
        description: null,
      },
    ],
  },
  post(
    "sync-3",
    kenji,
    "2026-12-12T09:02:00Z",
    [
      words(
        "The second: deletes that arrive before the thing they delete. A queue that only ever sees the happy order will never show you this one, so shuffle it in the test, every time.",
      ),
    ],
    tally(0, 0, 0, null),
  ),
  post("sync-4", kenji, "2026-12-12T09:03:00Z", [words("The third…")], tally(0, 0, 0, null)),
  post("sync-5", kenji, "2026-12-12T09:04:00Z", [words(fillerA)], tally(0, 0, 0, null)),
  post("sync-6", kenji, "2026-12-12T09:05:00Z", [words(fillerB)], tally(0, 0, 0, null)),
];

const entries: readonly PostEntry[] = thread.map((value) => entry(value));

export const reader: Artboard = {
  now,
  destination: "home",
  reader: true,
  snapshot: {
    ...snapshot,
    surface: { kind: "post", identifier: "sync-1" },
    feed: {
      status: "ready",
      entries: entries.map((value) => ({ kind: "post", ...value })),
      filtered: [],
    },
    thread: [...thread],
  },
};
