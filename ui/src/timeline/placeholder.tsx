import { classes } from "@/styles/classes";

const actions = ["replies", "reposts", "likes", "bookmarks", "views"];

function Bar({ className }: { className: string }) {
  return (
    <span className="flex h-line items-center">
      <span className={classes("h-space-3 rounded-pill bg-placeholder", className)} />
    </span>
  );
}

export function Placeholder({ position }: { position: number }) {
  return (
    <div
      className="flex items-start gap-space-2 border-b border-border reading-padding pt-post-top pb-post-bottom motion-safe:animate-pulse"
      aria-hidden="true"
    >
      <span className="size-avatar shrink-0 rounded-pill bg-placeholder" />
      <span className="flex min-w-0 flex-1 flex-col">
        <Bar className={position % 2 ? "w-2/5" : "w-1/3"} />
        <Bar className={position % 3 ? "w-11/12" : "w-3/4"} />
        <span className="mt-space-1 flex h-action items-center">
          {actions.map((action) => (
            <span className="flex flex-1 items-center" key={action}>
              <span className="size-icon-action rounded-pill bg-placeholder" />
            </span>
          ))}
          <span className="-mr-action-inset grid size-action place-items-center">
            <span className="size-icon-action rounded-pill bg-placeholder" />
          </span>
        </span>
      </span>
    </div>
  );
}
