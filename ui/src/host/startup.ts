import type { Transport } from "./transport";

const firstPost = "first-post";

export function isFirstPostReported(): boolean {
  return performance.getEntriesByName(firstPost).length > 0;
}

export function reportFirstPost(transport: Pick<Transport, "painted">) {
  if (isFirstPostReported()) return;
  performance.mark(firstPost);
  if (performance.getEntriesByName("preview-start").length > 0)
    performance.measure("preview-startup", "preview-start", firstPost);
  void transport.painted().catch(() => {});
}
