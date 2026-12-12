import type { Post, Reason } from "@basalt/sdk";
import type { ReactNode } from "react";

function Row({ label, children }: { label: string; children: ReactNode }) {
  return (
    <tr className="border-b border-border-subtle align-top">
      <th className="py-space-2 pr-space-3 text-left font-normal text-muted">{label}</th>
      <td className="break-all py-space-2 text-secondary">{children}</td>
    </tr>
  );
}

export function Facts({ post, reason }: { post: Post; reason: Reason | null }) {
  const date = new Date(post.createdAt);
  const isValid = !Number.isNaN(date.getTime());
  const links = post.text.flatMap((fragment) =>
    fragment.kind === "link" ? [fragment.target] : [],
  );
  return (
    <table className="w-full text-xs">
      <tbody>
        <Row label="Created (ISO)">{isValid ? date.toISOString() : post.createdAt}</Row>
        <Row label="Created (local)">{isValid ? date.toLocaleString() : "Unknown"}</Row>
        <Row label="Language">Unknown</Row>
        <Row label="Media">
          {post.media.length
            ? post.media.map((media, position) => (
                <div key={position}>
                  {media.kind} · {media.width} × {media.height}
                  <br />
                  {media.kind === "photo" ? media.original : media.source}
                </div>
              ))
            : "None"}
        </Row>
        <Row label="Links">
          {links.length ? links.map((link, position) => <div key={position}>{link}</div>) : "None"}
        </Row>
        {Object.entries(post.counts).map(([label, count]) => (
          <Row key={label} label={label.charAt(0).toUpperCase() + label.slice(1)}>
            {count ?? "Unknown"}
          </Row>
        ))}
        <Row label="Liked">{post.isLiked ? "Yes" : "No"}</Row>
        <Row label="Reposted">{post.isReposted ? "Yes" : "No"}</Row>
        <Row label="Bookmarked">{post.isBookmarked ? "Yes" : "No"}</Row>
        <Row label="Filtered">{reason ? JSON.stringify(reason) : "No"}</Row>
      </tbody>
    </table>
  );
}
