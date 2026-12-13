import { expect, test } from "bun:test";
import { renderToStaticMarkup } from "react-dom/server";
import { HostProvider } from "@/host/context";
import { createHost } from "@/host/host";
import { createPreview } from "@/host/preview";
import { FilterChoices } from "./rules";

async function shown() {
  const host = createHost(createPreview());
  await host.start();
  return {
    host,
    markup: renderToStaticMarkup(
      <HostProvider host={host}>
        <FilterChoices />
      </HostProvider>,
    ),
  };
}

test("every rule has a row and the proposals are marked and switched off", async () => {
  const { markup } = await shown();
  expect(markup).toMatch(/aria-checked="true"[^>]*aria-label="Ads"/);
  expect(markup).toMatch(/aria-checked="true"[^>]*aria-label="Engagement bait"/);
  expect(markup).toMatch(/aria-checked="true"[^>]*aria-label="Word list"/);
  expect(markup).toMatch(/aria-checked="false"[^>]*aria-label="Replies with only emoji"/);
  expect(markup).toMatch(/aria-checked="false"[^>]*aria-label="Accounts younger than 30 days"/);
  expect(markup).toMatch(/aria-checked="false"[^>]*aria-label="Same post, many accounts"/);
  expect(markup.match(/Proposal/g)).toHaveLength(3);
});

test("the header and each switched on rule carry the count for the week", async () => {
  const { host, markup } = await shown();
  const week = host.snapshot.filteredThisWeek;
  expect(markup).toContain(`${week.total} hidden this week`);
  const ads = week.counts.find((count) => count.rule === "ads");
  expect(markup).toContain(`${ads?.count ?? 0} this week`);
});

test("a rule that is switched off shows no count", async () => {
  const { markup } = await shown();
  expect(markup).toContain("—");
});

test("the word list says how many words it holds and shows each one", async () => {
  const { host, markup } = await shown();
  const words = host.snapshot.preferences.filters.words;
  expect(markup).toContain(`${words.length} words · whole words only`);
  for (const word of words) expect(markup).toContain(`aria-label="Remove ${word}"`);
});

test("switching a rule off saves the remaining rules", async () => {
  const host = createHost(createPreview());
  await host.start();
  await host.filter.setRules({
    ...host.snapshot.preferences.filters,
    enabled: host.snapshot.preferences.filters.enabled.filter((rule) => rule !== "ads"),
  });
  expect(host.snapshot.preferences.filters.enabled).not.toContain("ads");
});

test("a muted account is listed with the day it was muted and a way to undo it", async () => {
  const host = createHost(createPreview());
  await host.start();
  await host.filter.setMuted("GrowthHacks", true);
  const markup = renderToStaticMarkup(
    <HostProvider host={host}>
      <FilterChoices />
    </HostProvider>,
  );
  expect(markup).toContain("@growthhacks");
  expect(markup).toContain("Muted today");
  expect(markup).toContain('aria-label="Unmute growthhacks"');
});
