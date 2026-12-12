import type { Author, Line } from "@basalt/sdk";
import { classes } from "@/styles/classes";
import { AuthorAvatar } from "./author";

export function ThreadAvatar({ author, line }: { author: Author; line: Line | null }) {
  return (
    <div className="relative flex w-avatar shrink-0 flex-col items-center">
      <span
        aria-hidden="true"
        className={classes("h-post-top w-thread-line shrink-0", line?.hasLineAbove && "bg-border")}
      />
      <AuthorAvatar author={author} className="size-avatar! text-sm!" />
      <span
        aria-hidden="true"
        className={classes("w-thread-line grow", line?.hasLineBelow && "bg-border")}
      />
    </div>
  );
}
