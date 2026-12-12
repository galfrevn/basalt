export interface Restorer {
  restore(isRequested: boolean, place: () => void, acknowledge: () => void): void;
  cancel(acknowledge: () => void): void;
  release(): void;
  leave(): void;
}

export function createRestorer(): Restorer {
  let isSettled = false;
  let frame = 0;
  const release = () => cancelAnimationFrame(frame);
  return {
    restore(isRequested, place, acknowledge) {
      release();
      if (isSettled || !isRequested) return;
      place();
      frame = requestAnimationFrame(() => {
        frame = requestAnimationFrame(() => {
          place();
          isSettled = true;
          acknowledge();
        });
      });
    },
    cancel(acknowledge) {
      if (isSettled) return;
      release();
      isSettled = true;
      acknowledge();
    },
    release,
    leave() {
      release();
      isSettled = false;
    },
  };
}
