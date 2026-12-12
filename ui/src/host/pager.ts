export function createPager(load: () => Promise<unknown>): (count: number) => void {
  let requested: number | null = null;
  return (count) => {
    if (requested === count) return;
    requested = count;
    void load()
      .catch(() => {})
      .finally(() => {
        if (requested === count) requested = null;
      });
  };
}
