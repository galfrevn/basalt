export function MediaBadge({ label, title }: { label: string; title?: string }) {
  return (
    <span
      className="absolute bottom-space-3 left-space-3 flex h-media-badge items-center rounded-media-badge bg-overlay px-space-1 text-sm leading-none font-bold text-overlay-foreground select-none"
      aria-hidden="true"
      {...(title === undefined ? {} : { title })}
    >
      {label}
    </span>
  );
}
