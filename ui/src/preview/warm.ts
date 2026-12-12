const downloads = 4;

export function createWarmer(): (sources: readonly string[]) => Promise<void> {
  const finished = new Map<string, HTMLImageElement>();
  const running = new Set<string>();
  let queue: string[] = [];
  const next = () => {
    while (running.size < downloads) {
      const source = queue.shift();
      if (source === undefined) return;
      running.add(source);
      const picture = new Image();
      const settle = () => {
        running.delete(source);
        finished.set(source, picture);
        next();
      };
      picture.addEventListener("load", settle, { once: true });
      picture.addEventListener("error", settle, { once: true });
      picture.src = source;
    }
  };
  return async (sources) => {
    queue = [...new Set(sources)].filter((source) => !finished.has(source) && !running.has(source));
    next();
  };
}
