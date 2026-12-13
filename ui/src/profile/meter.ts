const shortBudgetMilliseconds = 1000 / 120;
const longBudgetMilliseconds = 1000 / 60;

export interface FrameStatistics {
  readonly frames: number;
  readonly medianMilliseconds: number;
  readonly percentile95Milliseconds: number;
  readonly percentile99Milliseconds: number;
  readonly longestMilliseconds: number;
  readonly overShortBudget: number;
  readonly overLongBudget: number;
  readonly longTasks: number;
  readonly longestTaskMilliseconds: number;
}

export interface Meter {
  stop(): FrameStatistics;
}

export function rounded(value: number): number {
  return Math.round(value * 100) / 100;
}

export function percentileOf(sorted: readonly number[], fraction: number): number {
  if (sorted.length === 0) return 0;
  const position = Math.min(
    sorted.length - 1,
    Math.max(0, Math.ceil(fraction * sorted.length) - 1),
  );
  return sorted[position] ?? 0;
}

export function summarize(
  intervals: readonly number[],
  taskDurations: readonly number[],
): FrameStatistics {
  const sorted = [...intervals].toSorted((left, right) => left - right);
  return {
    frames: intervals.length,
    medianMilliseconds: rounded(percentileOf(sorted, 0.5)),
    percentile95Milliseconds: rounded(percentileOf(sorted, 0.95)),
    percentile99Milliseconds: rounded(percentileOf(sorted, 0.99)),
    longestMilliseconds: rounded(sorted.at(-1) ?? 0),
    overShortBudget: intervals.filter((interval) => interval > shortBudgetMilliseconds).length,
    overLongBudget: intervals.filter((interval) => interval > longBudgetMilliseconds).length,
    longTasks: taskDurations.length,
    longestTaskMilliseconds: rounded(Math.max(0, ...taskDurations)),
  };
}

export function observesLongTasks(): boolean {
  return (
    typeof PerformanceObserver !== "undefined" &&
    (PerformanceObserver.supportedEntryTypes?.includes("longtask") ?? false)
  );
}

export function startMeter(): Meter {
  const intervals: number[] = [];
  const taskDurations: number[] = [];
  let previous: number | null = null;
  let pending = requestAnimationFrame(function measure(timestamp) {
    if (previous !== null) intervals.push(timestamp - previous);
    previous = timestamp;
    pending = requestAnimationFrame(measure);
  });
  const observer = observesLongTasks()
    ? new PerformanceObserver((list) => {
        for (const entry of list.getEntries()) taskDurations.push(entry.duration);
      })
    : null;
  observer?.observe({ entryTypes: ["longtask"] });
  return {
    stop() {
      cancelAnimationFrame(pending);
      observer?.disconnect();
      return summarize(intervals, taskDurations);
    },
  };
}
