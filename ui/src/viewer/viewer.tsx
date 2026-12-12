import * as DialogPrimitive from "@radix-ui/react-dialog";
import type { Media } from "@basalt/sdk";
import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from "react";
import { Dialog } from "@/components/arc/dialog/dialog";
import { motionTokens } from "@/components/arc/motion-tokens";
import { useHost } from "@/host/context";
import { prefersReducedMotion } from "@/host/document";
import { copyImage, imageBlob, writeLink } from "./copy";
import { boundedPan } from "./pan";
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
      {current && (
        <Viewer key={current.revision} items={current.items} initialPosition={current.position} />
      )}
    </Dialog>
  );
}

function Viewer({ items, initialPosition }: { items: Media[]; initialPosition: number }) {
  const host = useHost();
  const [position, setPosition] = useState(initialPosition);
  const [isZoomed, setZoomed] = useState(false);
  const [message, setMessage] = useState("");
  const image = useRef<HTMLImageElement>(null);
  const stage = useRef<HTMLDivElement>(null);
  const copyGeneration = useRef(0);
  const dimensions = useRef({ width: 0, height: 0, stageWidth: 0, stageHeight: 0 });
  const [origin] = useState(() =>
    document.activeElement instanceof HTMLElement ? document.activeElement : null,
  );
  const thumbnail = useRef<DOMRect | undefined>(undefined);
  const pan = useRef({ horizontal: 0, vertical: 0 });
  const drag = useRef<{ horizontal: number; vertical: number } | null>(null);
  const item = items[position];
  useEffect(() => {
    if (!message) return;
    const timer = window.setTimeout(() => setMessage(""), 4000);
    return () => window.clearTimeout(timer);
  }, [message]);
  const applyPan = useCallback(() => {
    const { width, height, stageWidth, stageHeight } = dimensions.current;
    pan.current = boundedPan(pan.current, width, height, stageWidth, stageHeight);
    if (image.current)
      image.current.style.transform = `translate(${pan.current.horizontal}px, ${pan.current.vertical}px)`;
  }, []);
  useEffect(() => {
    thumbnail.current = origin?.getBoundingClientRect();
    return () => origin?.focus();
  }, [origin]);
  useEffect(() => {
    const element = stage.current;
    const picture = image.current;
    if (!element || !picture || !isZoomed) return;
    const measure = () => {
      dimensions.current = {
        width: picture.offsetWidth,
        height: picture.offsetHeight,
        stageWidth: element.clientWidth,
        stageHeight: element.clientHeight,
      };
      applyPan();
    };
    const observer = new ResizeObserver(measure);
    observer.observe(element);
    observer.observe(picture);
    measure();
    const scroll = (event: WheelEvent) => {
      event.preventDefault();
      pan.current.horizontal -= event.deltaX;
      pan.current.vertical -= event.deltaY;
      applyPan();
    };
    element.addEventListener("wheel", scroll, { passive: false });
    return () => {
      observer.disconnect();
      element.removeEventListener("wheel", scroll);
    };
  }, [isZoomed, applyPan]);
  if (!item) return null;

  const move = (offset: number) => {
    copyGeneration.current += 1;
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
  const address = item.kind === "photo" ? item.original : item.source;
  const copy = async () => {
    const generation = ++copyGeneration.current;
    const selection = host.media.current;
    const isCurrent = () =>
      generation === copyGeneration.current && selection === host.media.current;
    try {
      const result = await copyImage(address, {
        prepare: async () => {
          if (!image.current) throw new Error("Image unavailable");
          return imageBlob(image.current);
        },
        image: async (blob) => {
          if (!navigator.clipboard?.write || typeof ClipboardItem === "undefined")
            throw new Error("Clipboard unavailable");
          await navigator.clipboard.write([new ClipboardItem({ "image/png": blob })]);
        },
        text: (value) => writeLink(value, navigator.clipboard),
        isCurrent,
      });
      if (result !== "stale")
        setMessage(result === "image" ? "Image copied" : "Image unavailable; link copied");
    } catch {
      if (isCurrent()) setMessage("Copy failed");
    }
  };
  const copyLink = async () => {
    const generation = ++copyGeneration.current;
    const selection = host.media.current;
    try {
      await writeLink(address, navigator.clipboard);
      if (generation === copyGeneration.current && selection === host.media.current)
        setMessage("Link copied");
    } catch {
      if (generation === copyGeneration.current && selection === host.media.current)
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
          if (isZoomed && ["ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown"].includes(event.key)) {
            event.preventDefault();
            const step = Number.parseFloat(
              getComputedStyle(event.currentTarget).getPropertyValue("--viewer-pan-step"),
            );
            if (event.key === "ArrowLeft") pan.current.horizontal += step;
            if (event.key === "ArrowRight") pan.current.horizontal -= step;
            if (event.key === "ArrowUp") pan.current.vertical += step;
            if (event.key === "ArrowDown") pan.current.vertical -= step;
            applyPan();
          } else if (event.key === "ArrowLeft") {
            event.preventDefault();
            move(-1);
          } else if (event.key === "ArrowRight") {
            event.preventDefault();
            move(1);
          }
          if (event.key.toLowerCase() === "z" && item.kind === "photo") {
            event.preventDefault();
            toggleZoom();
          }
          if (event.key === "0" && isZoomed) {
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
            ref={stage}
            className="flex h-full min-h-0 min-w-0 flex-1 items-center justify-center overflow-hidden"
            onClick={(event) => {
              if (!isZoomed && event.target === event.currentTarget) host.media.close();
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
          >
            {item.kind === "photo" ? (
              <img
                ref={image}
                src={item.original}
                crossOrigin="anonymous"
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
              />
            ) : (
              <video
                className="max-h-full max-w-full object-contain"
                src={item.source}
                poster={item.poster}
                controls
                autoPlay={!prefersReducedMotion()}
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
          <button className={control} type="button" onClick={() => void copyLink()}>
            Copy link
          </button>
          <button className={control} type="button" onClick={() => void host.links.open(address)}>
            Open original
          </button>
        </footer>
        <div
          className="pointer-events-none absolute inset-x-0 bottom-notice-offset flex justify-center px-space-4"
          role="status"
          aria-live="polite"
        >
          {message && (
            <span className="rounded-pill border border-border bg-surface-raised px-space-4 py-space-2 text-sm text-foreground shadow-floating">
              {message}
            </span>
          )}
        </div>
      </DialogPrimitive.Content>
    </DialogPrimitive.Portal>
  );
}
