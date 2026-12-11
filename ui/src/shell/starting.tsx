import { TextShimmer } from "@/components/arc/text-shimmer/text-shimmer";

export function Starting() {
  return (
    <main className="center" role="status">
      <TextShimmer>Opening your session</TextShimmer>
    </main>
  );
}
