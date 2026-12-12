import * as DialogPrimitive from "@radix-ui/react-dialog";
import type { Media } from "@basalt/sdk";
import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { Dialog } from "@/components/arc/dialog/dialog";
import { motionTokens } from "@/components/arc/motion-tokens";
import { useHost } from "@/host/context";
import { prefersReducedMotion } from "@/host/document";
import { copyImage, writeImage } from "./copy";
import { mediaPosition } from "./position";

const control =
  "rounded-control bg-overlay px-space-3 py-space-2 text-overlay-foreground focus-visible:outline-2 focus-visible:outline-accent";

export function MediaViewer() {
  const host = useHost();
  const current = useSyncExternalStore(
    (notify) => {
      const subscription = host.media.subscribe(notify);
      return () => subscription.dispose();
    },
    () => host.media.current,
    () => null,
  );
  return (
    <Dialog
      open={current !== null}
      onOpenChange={(open) => {
        if (!open) host.media.close();
      }}
    >
      {current && <Viewer items={current.items} initialPosition={current.position} />}
    </Dialog>
  );
}

function Viewer({ items, initialPosition }: { items: Media[]; initialPosition: number }) {
  const host = useHost();
  const [position, setPosition] = useState(initialPosition);
  const [isZoomed, setZoomed] = useState(false);
  const [message, setMessage] = useState("");
  const image = useRef<HTMLImageElement>(null);
  const [origin] = useState(() =>
    document.activeElement instanceof HTMLElement ? document.activeElement : null,
  );
  const thumbnail = useRef<DOMRect | undefined>(undefined);
  const pan = useRef({ horizontal: 0, vertical: 0 });
  const drag = useRef<{ horizontal: number; vertical: number } | null>(null);
  const item = items[position];
  useEffect(() => {
    thumbnail.current = origin?.getBoundingClientRect();
    return () => origin?.focus();
  }, [origin]);
  useEffect(() => {
    const element = image.current;
    if (!element || !isZoomed) return;
    const scroll = (event: WheelEvent) => {
      event.preventDefault();
      pan.current.horizontal -= event.deltaX;
      pan.current.vertical -= event.deltaY;
      element.style.transform = `translate(${pan.current.horizontal}px, ${pan.current.vertical}px)`;
    };
    element.addEventListener("wheel", scroll, { passive: false });
    return () => element.removeEventListener("wheel", scroll);
  }, [isZoomed]);
  if (!item) return null;

  const move = (offset: number) => {
    setPosition(mediaPosition(position, offset, items.length));
    setZoomed(false);
    pan.current = { horizontal: 0, vertical: 0 };
    if (image.current) image.current.style.transform = "";
    setMessage("");
  };
  const toggleZoom = () => {
    setZoomed(!isZoomed);
    pan.current = { horizontal: 0, vertical: 0 };
    if (image.current) image.current.style.transform = "";
  };
  const applyPan = () => {
    if (image.current)
      image.current.style.transform = `translate(${pan.current.horizontal}px, ${pan.current.vertical}px)`;
  };
  const address = item.kind === "photo" ? item.original : item.source;
  const copy = async () => {
    try {
      const result = await copyImage(address, {
        image: writeImage,
        text: (value) => navigator.clipboard.writeText(value),
      });
      setMessage(result === "image" ? "Image copied" : "Image unavailable; link copied");
    } catch {
      setMessage("Copy failed");
    }
  };
  return (
    <DialogPrimitive.Portal>
      <DialogPrimitive.Overlay className="fixed inset-0 z-50 bg-overlay" />
      <DialogPrimitive.Content
        className="fixed inset-0 z-50 flex flex-col overflow-hidden text-overlay-foreground outline-none"
        onKeyDown={(event) => {
          if (event.key === "Escape") {
            event.preventDefault();
            host.media.close();
          }
          if (event.key === "ArrowLeft") {
            event.preventDefault();
            move(-1);
          }
          if (event.key === "ArrowRight") {
            event.preventDefault();
            move(1);
          }
          if (event.key.toLowerCase() === "z" && item.kind === "photo") {
            event.preventDefault();
            toggleZoom();
          }
          event.stopPropagation();
        }}
        onCloseAutoFocus={(event) => {
          event.preventDefault();
          origin?.focus();
        }}
        onClick={(event) => {
          if (event.target === event.currentTarget) host.media.close();
        }}
      >
        <DialogPrimitive.Title className="sr-only">Media viewer</DialogPrimitive.Title>
        <DialogPrimitive.Description className="sr-only">
          View media from the selected post
        </DialogPrimitive.Description>
        <header className="flex items-center justify-between gap-space-3 p-space-3">
          <span>
            {position + 1} of {items.length}
          </span>
          <DialogPrimitive.Close className={control} aria-label="Close media viewer">
            Close
          </DialogPrimitive.Close>
        </header>
        <div
          className="flex min-h-0 flex-1 items-center justify-center gap-space-3 overflow-hidden px-space-3"
          onClick={(event) => {
            if (event.target === event.currentTarget) host.media.close();
          }}
        >
          <button
            className={control}
            type="button"
            disabled={position === 0}
            aria-label="Previous media"
            onClick={() => move(-1)}
          >
            Previous
          </button>
          <div
            className="flex h-full min-h-0 min-w-0 flex-1 items-center justify-center overflow-hidden"
            onClick={(event) => {
              if (event.target === event.currentTarget) host.media.close();
            }}
          >
            {item.kind === "photo" ? (
              <img
                ref={image}
                src={item.original}
                alt={item.description ?? "Image"}
                draggable={false}
                decoding="async"
                className={
                  isZoomed ? "max-w-none cursor-grab" : "max-h-full max-w-full object-contain"
                }
                style={isZoomed ? { width: item.width || undefined } : undefined}
                onDoubleClick={toggleZoom}
                onLoad={(event) => {
                  if (!thumbnail.current || prefersReducedMotion() || position !== initialPosition)
                    return;
                  const target = event.currentTarget.getBoundingClientRect();
                  if (!target.width || !target.height) return;
                  const source = thumbnail.current;
                  event.currentTarget.animate(
                    [
                      {
                        opacity: 0,
                        transform: `translate(${source.left + source.width / 2 - target.left - target.width / 2}px, ${source.top + source.height / 2 - target.top - target.height / 2}px) scale(${source.width / target.width}, ${source.height / target.height})`,
                      },
                      { opacity: 1, transform: "translate(0, 0) scale(1)" },
                    ],
                    {
                      duration: motionTokens.duration.standard * 1000,
                      easing: `cubic-bezier(${motionTokens.ease.enter.join(",")})`,
                    },
                  );
                  thumbnail.current = undefined;
                }}
                onPointerDown={(event) => {
                  if (isZoomed) {
                    drag.current = { horizontal: event.clientX, vertical: event.clientY };
                    event.currentTarget.setPointerCapture(event.pointerId);
                  }
                }}
                onPointerMove={(event) => {
                  if (!drag.current) return;
                  pan.current.horizontal += event.clientX - drag.current.horizontal;
                  pan.current.vertical += event.clientY - drag.current.vertical;
                  drag.current = { horizontal: event.clientX, vertical: event.clientY };
                  applyPan();
                }}
                onPointerUp={() => {
                  drag.current = null;
                }}
                onPointerCancel={() => {
                  drag.current = null;
                }}
              />
            ) : (
              <video
                className="max-h-full max-w-full object-contain"
                src={item.source}
                poster={item.poster}
                controls
                autoPlay
                muted={item.isLooping}
                loop={item.isLooping}
                playsInline
                aria-label={item.isLooping ? "Animated image" : "Video"}
              />
            )}
          </div>
          <button
            className={control}
            type="button"
            disabled={position === items.length - 1}
            aria-label="Next media"
            onClick={() => move(1)}
          >
            Next
          </button>
        </div>
        <footer className="flex max-h-viewer-bar flex-wrap items-center justify-center gap-space-3 overflow-auto p-space-3">
          <span>
            {item.width} × {item.height}
          </span>
          {item.kind === "photo" && item.description && (
            <details>
              <summary>ALT</summary>
              <p>{item.description}</p>
            </details>
          )}
          {item.kind === "photo" && (
            <button className={control} type="button" onClick={toggleZoom}>
              {isZoomed ? "Fit image" : "Actual size"}
            </button>
          )}
          {item.kind === "photo" && (
            <button className={control} type="button" onClick={() => void copy()}>
              Copy image
            </button>
          )}
          <button
            className={control}
            type="button"
            onClick={() =>
              void navigator.clipboard.writeText(address).then(
                () => setMessage("Link copied"),
                () => setMessage("Copy failed"),
              )
            }
          >
            Copy link
          </button>
          <button className={control} type="button" onClick={() => void host.links.open(address)}>
            Open original
          </button>
          <span role="status">{message}</span>
        </footer>
      </DialogPrimitive.Content>
    </DialogPrimitive.Portal>
  );
}
