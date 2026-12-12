import type { Digest } from "@basalt/sdk";
import { useEffect, useEffectEvent, useState } from "react";
import { TextShimmer } from "@/components/arc/text-shimmer/text-shimmer";
import { useSummarizer } from "@/host/context";

export function Summary({ digest }: { digest: Digest }) {
  const summarizer = useSummarizer();
  const key = digest.sections
    .flatMap((section) => section.entries.map((entry) => entry.identifier))
    .join(" ");
  const [written, setWritten] = useState<{ key: string; text: string | null } | null>(null);
  const current = useEffectEvent(() => digest);
  useEffect(() => {
    if (!summarizer || key === "") return;
    const controller = new AbortController();
    summarizer(current(), controller.signal).then(
      (text) => {
        if (!controller.signal.aborted) setWritten({ key, text });
      },
      () => {
        if (!controller.signal.aborted) setWritten({ key, text: null });
      },
    );
    return () => controller.abort();
  }, [summarizer, key]);
  if (!summarizer || key === "") return null;
  const isWriting = written?.key !== key;
  return (
    <section
      aria-label="Summary"
      aria-busy={isWriting}
      className="rounded-surface bg-surface-muted px-space-4 py-space-3 text-base text-foreground"
    >
      {isWriting ? (
        <TextShimmer>Writing a summary</TextShimmer>
      ) : (
        (written.text ?? <span className="text-secondary">The summary could not be written.</span>)
      )}
    </section>
  );
}
