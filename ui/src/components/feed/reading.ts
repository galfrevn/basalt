export function createReading(initialRequest: number) {
  let consumed = initialRequest;
  return {
    top(request: number, isActive: boolean, reveal: () => void) {
      if (request === consumed) return;
      consumed = request;
      if (isActive) reveal();
    },
    page(
      request: "up" | "down" | "bottom",
      actions: {
        page: (direction: number) => number;
        bottom: () => number;
        select: (index: number, source: "keyboard") => void;
        reachEnd: () => void;
      },
    ) {
      const index =
        request === "bottom" ? actions.bottom() : actions.page(request === "down" ? 1 : -1);
      if (index >= 0) actions.select(index, "keyboard");
      if (request === "bottom") actions.reachEnd();
    },
  };
}
