import { TextShimmer } from "@/components/arc/text-shimmer/text-shimmer";

export function Starting() {
  return (
    <main className="grid flex-1 place-items-center p-space-8 text-secondary" role="status">
      <TextShimmer>Opening your session</TextShimmer>
    </main>
  );
}
