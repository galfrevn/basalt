import type { Digest } from "@basalt/sdk";
import { Sparkles } from "lucide-react";
import { useEffect, useEffectEvent, useState } from "react";
import { TextShimmer } from "@/components/arc/text-shimmer/text-shimmer";
import { useSummarizer } from "@/host/context";
import { iconSize, stroke } from "@/styles/icons";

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
      className="flex flex-col gap-space-2 rounded-media bg-surface-muted px-space-4 py-section shadow-ring-subtle"
    >
      <span className="inline-flex items-center gap-snug text-xs font-semibold text-secondary">
        <Sparkles size={iconSize.glyph} strokeWidth={stroke.strong} aria-hidden="true" />
        Summary
      </span>
      {isWriting ? (
        <TextShimmer>Writing a summary</TextShimmer>
      ) : (
        <p className="text-label leading-summary text-foreground">
          {written.text ?? (
            <span className="text-secondary">The summary could not be written.</span>
          )}
        </p>
      )}
    </section>
  );
}
