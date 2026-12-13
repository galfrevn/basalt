export function freezeClock(instant: string): void {
  const frozen = new Date(instant).getTime();
  const Original = Date;
  class Frozen extends Original {
    constructor(...values: readonly (string | number | Date)[]) {
      if (values.length === 0) super(frozen);
      else if (values.length === 1) super(values[0] as string | number | Date);
      else
        super(
          Number(values[0]),
          Number(values[1]),
          Number(values[2] ?? 1),
          Number(values[3] ?? 0),
          Number(values[4] ?? 0),
          Number(values[5] ?? 0),
          Number(values[6] ?? 0),
        );
    }
    static override now(): number {
      return frozen;
    }
  }
  globalThis.Date = Frozen as DateConstructor;
}
