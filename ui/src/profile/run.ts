import {
  isSameSurface,
  shownSurface,
  type Destination,
  type HomeTab,
  type Route,
} from "@basalt/sdk";
import type { EntryIdentifier, Layout, PostEntry, Surface } from "@basalt/sdk";
import { invoke } from "@tauri-apps/api/core";
import type { ApplicationHost } from "@/host/host";
import { isFirstPostReported } from "@/host/startup";
import { observesLongTasks, rounded, startMeter } from "./meter";

interface Original {
  readonly theme: string;
  readonly layout: Layout;
  readonly destination: Destination;
  readonly surface: Surface | null;
  readonly depth: number;
  readonly selection: EntryIdentifier | null;
  readonly scrollTop: number;
}

interface Scenario {
  readonly name: string;
  readonly isAvailable?: () => boolean;
  run(): Promise<void>;
}

const informational = 3;
const settleMilliseconds = 1500;
const pauseMilliseconds = 400;
const paintDeadlineMilliseconds = 30000;
const idleMilliseconds = 1200;
const scrollMilliseconds = 4000;
const scrollPixelsPerSecond = 1400;
const selectionSteps = 40;
const selectionSpacingMilliseconds = 33;
const highRefreshHertz = 90;
const scrollTolerancePixels = 4;

const delay = (milliseconds: number) =>
  new Promise<void>((resolve) => setTimeout(resolve, milliseconds));

function isNative(): boolean {
  return "__TAURI_INTERNALS__" in window;
}

async function record(kind: string, detail: object): Promise<void> {
  const line = `profile ${kind} ${JSON.stringify(detail)}`;
  console.info(line);
  if (!isNative()) return;
  try {
    await invoke("plugin:log|log", { level: informational, message: line });
  } catch {
    console.warn("The profile line could not reach the application log.");
  }
}

function scrollerElement(): HTMLElement | null {
  const feed = document.querySelector<HTMLElement>('[role="feed"]');
  return feed?.closest<HTMLElement>('[role="region"]') ?? null;
}

function postEntries(host: ApplicationHost): readonly PostEntry[] {
  return host.snapshot.feed.entries.flatMap((entry) => (entry.kind === "post" ? [entry] : []));
}

async function waitForFirstPaint(host: ApplicationHost): Promise<boolean> {
  const deadline = performance.now() + paintDeadlineMilliseconds;
  while (performance.now() < deadline) {
    if (isFirstPostReported() && postEntries(host).length > 0) {
      await delay(settleMilliseconds);
      return true;
    }
    await delay(100);
  }
  return false;
}

async function scrollSteadily(durationMilliseconds: number): Promise<void> {
  const scroller = scrollerElement();
  if (scroller === null) return;
  const origin = scroller.scrollTop;
  const startedAt = performance.now();
  await new Promise<void>((resolve) => {
    const advance = (timestamp: number) => {
      const elapsed = timestamp - startedAt;
      if (elapsed >= durationMilliseconds) {
        resolve();
        return;
      }
      scroller.scrollTop = origin + (scrollPixelsPerSecond * elapsed) / 1000;
      requestAnimationFrame(advance);
    };
    requestAnimationFrame(advance);
  });
}

async function repeat(action: () => Promise<void>, times: number, spacing: number): Promise<void> {
  for (let step = 0; step < times; step += 1) {
    await action();
    await delay(spacing);
  }
}

function capture(host: ApplicationHost, route: Route): Original {
  return {
    theme: host.snapshot.preferences.theme,
    layout: host.snapshot.preferences.layout,
    destination: route.destination,
    surface: route.surface,
    depth: route.stack.length,
    selection: host.selection.current,
    scrollTop: scrollerElement()?.scrollTop ?? 0,
  };
}

async function restore(host: ApplicationHost, original: Original): Promise<void> {
  host.media.close();
  if (host.palette.isOpen) host.palette.toggle();
  if (host.panels.open !== null) host.panels.toggle(host.panels.open);
  for (let depth = host.navigation.current.stack.length; depth > original.depth; depth -= 1)
    host.navigation.back();
  if (host.navigation.current.destination !== original.destination)
    host.navigation.go(original.destination, original.surface ?? undefined);
  else if (original.surface !== null) host.navigation.select(original.surface);
  await host.layout.update(original.layout);
  await host.themes.apply(original.theme);
  await delay(settleMilliseconds);
  host.selection.set(original.selection);
  const scroller = scrollerElement();
  if (scroller !== null) scroller.scrollTop = original.scrollTop;
  await delay(pauseMilliseconds);
}

function changedSince(host: ApplicationHost, original: Original): readonly string[] {
  const { preferences } = host.snapshot;
  const route = host.navigation.current;
  const changed: string[] = [];
  if (preferences.theme !== original.theme) changed.push("theme");
  if (JSON.stringify(preferences.layout) !== JSON.stringify(original.layout))
    changed.push("layout");
  if (route.destination !== original.destination) changed.push("destination");
  if (!isSameSurface(route.surface, original.surface)) changed.push("surface");
  if (route.stack.length !== original.depth) changed.push("depth");
  if (host.selection.current !== original.selection) changed.push("selection");
  const scrollTop = scrollerElement()?.scrollTop ?? 0;
  if (Math.abs(scrollTop - original.scrollTop) > scrollTolerancePixels) changed.push("scrollTop");
  return changed;
}

function scenariosFor(
  host: ApplicationHost,
  tab: HomeTab,
  original: Original,
): readonly Scenario[] {
  const otherTab: HomeTab = tab === "forYou" ? "following" : "forYou";
  const photo = () =>
    postEntries(host).find((entry) => entry.post.media[0]?.kind === "photo")?.post ?? null;
  return [
    {
      name: "home.scroll",
      run: () => scrollSteadily(scrollMilliseconds),
    },
    {
      name: "selection.next",
      run: () =>
        repeat(
          () => host.commands.run("selection.next"),
          selectionSteps,
          selectionSpacingMilliseconds,
        ),
    },
    {
      name: "home.tab",
      run: async () => {
        host.navigation.select({ kind: "home", tab: otherTab });
        await delay(1200);
        host.navigation.select({ kind: "home", tab });
        await delay(1200);
      },
    },
    {
      name: "palette",
      run: async () => {
        await host.commands.run("palette.toggle");
        await delay(600);
        await host.commands.run("palette.toggle");
        await delay(600);
      },
    },
    {
      name: "settings",
      run: async () => {
        await host.commands.run("panel.settings");
        await delay(800);
        await host.commands.run("panel.settings");
        await delay(600);
      },
    },
    {
      name: "post.open",
      isAvailable: () => postEntries(host).length > 0,
      run: async () => {
        const entry = postEntries(host)[0];
        if (entry === undefined) return;
        host.selection.set(entry.identifier);
        await delay(200);
        host.navigation.open({ kind: "post", identifier: entry.post.identifier });
        await delay(1600);
        host.navigation.back();
        await delay(800);
      },
    },
    {
      name: "media.viewer",
      isAvailable: () => photo() !== null,
      run: async () => {
        const post = photo();
        if (post === null) return;
        host.media.open([...post.media], 0);
        await delay(1000);
        host.media.close();
        await delay(600);
      },
    },
    {
      name: "theme.toggle",
      run: async () => {
        await host.commands.run("theme.toggle");
        await delay(700);
        await host.commands.run("theme.toggle");
        await delay(700);
      },
    },
    {
      name: "layout.compact",
      run: async () => {
        await host.layout.update({ density: "compact" });
        await delay(1000);
        await host.layout.update({ density: original.layout.density });
        await delay(600);
      },
    },
    {
      name: "layout.focus",
      run: async () => {
        await host.layout.update({ isFocusMode: true });
        await delay(1000);
        await host.layout.update({ isFocusMode: original.layout.isFocusMode });
        await delay(600);
      },
    },
    {
      name: "layout.split",
      run: async () => {
        await host.layout.update({ arrangement: "split" });
        await delay(1400);
        await host.layout.update({ arrangement: original.layout.arrangement });
        await delay(800);
      },
    },
  ];
}

export async function runProfile(host: ApplicationHost): Promise<void> {
  if (!(await waitForFirstPaint(host))) {
    await record("stopped", { reason: "no feed painted" });
    return;
  }
  const route = host.navigation.current;
  if (route.destination !== "home") {
    host.navigation.go("home");
    await delay(settleMilliseconds);
  }
  const shown = shownSurface(host.navigation.current);
  const tab: HomeTab = shown?.kind === "home" ? shown.tab : "forYou";
  const idle = startMeter();
  await delay(idleMilliseconds);
  const display = idle.stop();
  const original = capture(host, route);
  const refreshHertz =
    display.medianMilliseconds > 0 ? Math.round(1000 / display.medianMilliseconds) : 0;
  await record("display", {
    refreshIntervalMilliseconds: display.medianMilliseconds,
    refreshHertz,
    isHighRefreshRate: refreshHertz >= highRefreshHertz,
    areLongTasksObserved: observesLongTasks(),
    idleFrames: display.frames,
  });
  const startedAt = performance.now();
  for (const scenario of scenariosFor(host, tab, original)) {
    if (scenario.isAvailable?.() === false) {
      await record("scenario", { name: scenario.name, isSkipped: true });
      continue;
    }
    const meter = startMeter();
    const openedAt = performance.now();
    await scenario.run();
    const statistics = meter.stop();
    await record("scenario", {
      name: scenario.name,
      durationMilliseconds: rounded(performance.now() - openedAt),
      ...statistics,
    });
    await delay(pauseMilliseconds);
  }
  await restore(host, original);
  const changed = changedSince(host, original);
  await record("done", {
    durationMilliseconds: rounded(performance.now() - startedAt),
    isRestored: changed.length === 0,
    changed,
    originalScrollTop: Math.round(original.scrollTop),
    finalScrollTop: Math.round(scrollerElement()?.scrollTop ?? 0),
  });
}
