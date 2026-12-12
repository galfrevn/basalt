const reportDelay = 200;

export function watchReports(
  scroller: EventTarget,
  view: EventTarget,
  page: EventTarget & { readonly visibilityState: DocumentVisibilityState },
  send: () => void,
): () => void {
  let timer: ReturnType<typeof setTimeout> | undefined;
  const flush = () => {
    if (timer === undefined) return;
    clearTimeout(timer);
    timer = undefined;
    send();
  };
  const schedule = () => {
    clearTimeout(timer);
    timer = setTimeout(flush, reportDelay);
  };
  const flushWhenHidden = () => {
    if (page.visibilityState === "hidden") flush();
  };
  scroller.addEventListener("scroll", schedule, { passive: true });
  view.addEventListener("pagehide", flush);
  page.addEventListener("visibilitychange", flushWhenHidden);
  schedule();
  return () => {
    scroller.removeEventListener("scroll", schedule);
    view.removeEventListener("pagehide", flush);
    page.removeEventListener("visibilitychange", flushWhenHidden);
    flush();
  };
}
