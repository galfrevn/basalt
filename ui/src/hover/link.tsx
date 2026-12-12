import { Globe } from "lucide-react";
import { stroke } from "@/styles/icons";

function domainOf(address: string): string {
  try {
    return new URL(address).hostname.replace(/^www\./, "");
  } catch {
    return address;
  }
}

export function LinkCard({ address }: { address: string }) {
  return (
    <div className="flex min-w-0 items-start gap-space-3">
      <span className="grid size-control shrink-0 place-items-center rounded-control bg-surface-muted text-secondary">
        <Globe className="size-icon-action" strokeWidth={stroke.regular} aria-hidden="true" />
      </span>
      <div className="min-w-0 flex-1">
        <div className="truncate text-base font-bold text-foreground">{domainOf(address)}</div>
        <div className="line-clamp-3 text-sm break-all text-secondary">{address}</div>
      </div>
    </div>
  );
}
