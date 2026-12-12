import type { Author, Line } from "@basalt/sdk";
import { classes } from "@/styles/classes";
import { avatarSize } from "@/styles/images";
import { AuthorAvatar } from "./author";

export function ThreadAvatar({
  author,
  line,
  hasSpaceAbove = true,
}: {
  author: Author;
  line: Line | null;
  hasSpaceAbove?: boolean;
}) {
  const drawsLineAbove = hasSpaceAbove && line?.hasLineAbove === true;
  return (
    <div className="relative flex w-avatar shrink-0 flex-col items-center">
      <span
        aria-hidden="true"
        className={classes(
          "w-thread-line shrink-0",
          hasSpaceAbove ? "h-post-top" : "h-0",
          drawsLineAbove && "bg-border",
        )}
      />
      <AuthorAvatar
        author={author}
        size={avatarSize.regular}
        className="size-avatar! text-sm!"
        isBesideName
      />
      <span
        aria-hidden="true"
        className={classes("w-thread-line grow", line?.hasLineBelow && "bg-border")}
      />
    </div>
  );
}
