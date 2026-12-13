import * as DialogPrimitive from "@radix-ui/react-dialog";
import type { Media } from "@basalt/sdk";
import { useCallback, useEffect, useRef, useState } from "react";
import { Dialog } from "@/components/arc/dialog/dialog";
import { useHost, useMedia } from "@/host/context";
import { TrafficLights } from "@/shell/titlebar";
import { prefersReducedMotion } from "@/host/document";
import { iconSize, stroke } from "@/styles/icons";
import { copyImage, imageBlob, loadCopyImage, writeLink } from "./copy";
import { boundedPan } from "./pan";
import { Picture } from "./picture";
import { mediaPosition } from "./position";
import { fullSize } from "./size";
import { Icon } from "@/components/icon";
import { glyph } from "@/styles/glyphs";

const circleButton =
  "grid size-[40px] shrink-0 cursor-pointer place-items-center rounded-pill bg-viewer-control text-foreground transition-colors ease-standard hover:bg-control-hover motion-reduce:transition-none";
const iconButton =
  "grid size-action shrink-0 cursor-pointer place-items-center rounded-pill bg-transparent text-soft transition-colors ease-standard hover:text-foreground motion-reduce:transition-none";

export function MediaViewer() {
  const host = useHost();
  const current = useMedia();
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
  const [isAltDescriptionShown, setAltDescriptionShown] = useState(false);
  const image = useRef<HTMLImageElement>(null);
  const dialog = useRef<HTMLDivElement>(null);
  const stage = useRef<HTMLDivElement>(null);
  const copyGeneration = useRef(0);
  const dimensions = useRef({ width: 0, height: 0, stageWidth: 0, stageHeight: 0 });
  const [origin] = useState(() =>
    document.activeElement instanceof HTMLElement ? document.activeElement : null,
  );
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
  const size = fullSize(item);
  const copy = async () => {
    const generation = ++copyGeneration.current;
    const selection = host.media.current;
    const isCurrent = () =>
      generation === copyGeneration.current && selection === host.media.current;
    try {
      const result = await copyImage(address, {
        prepare: async () => {
          const copied = await loadCopyImage(host.transport.image(address, size), new Image());
          try {
            return await imageBlob(copied);
          } finally {
            copied.removeAttribute("src");
          }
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
      <DialogPrimitive.Overlay className="fixed inset-0 z-50 bg-viewer-backdrop backdrop-blur-[20px]" />
      <DialogPrimitive.Content
        ref={dialog}
        className="fixed inset-0 z-50 flex flex-col overflow-hidden text-foreground outline-hidden"
        onOpenAutoFocus={(event) => {
          event.preventDefault();
          dialog.current?.focus();
        }}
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
        <TrafficLights />
        <DialogPrimitive.Close
          className="absolute top-space-3 right-space-3 z-10 grid size-notice cursor-pointer place-items-center rounded-pill bg-viewer-control text-foreground transition-colors ease-standard hover:bg-control-hover motion-reduce:transition-none"
          aria-label="Close"
        >
          <Icon
            glyph={glyph.close}
            size={iconSize.small}
            strokeWidth={stroke.strong}
            aria-hidden="true"
          />
        </DialogPrimitive.Close>
        <div
          className="flex min-h-0 flex-1 items-center justify-center gap-space-3 overflow-hidden px-[72px] pt-[64px] pb-[96px]"
          onClick={(event) => {
            if (event.target === event.currentTarget) host.media.close();
          }}
        >
          {items.length > 1 && (
            <button
              className={`${circleButton} absolute left-space-4 top-1/2 z-10 -mt-[20px]`}
              type="button"
              disabled={position === 0}
              aria-label="Previous"
              onClick={() => move(-1)}
            >
              <Icon
                glyph={glyph.chevronLeft}
                size={iconSize.rail}
                strokeWidth={stroke.strong}
                aria-hidden="true"
              />
            </button>
          )}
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
              <Picture
                ref={image}
                address={item.original}
                size={size}
                description={item.description}
                width={item.width}
                height={item.height}
                isZoomed={isZoomed}
                onZoom={toggleZoom}
              />
            ) : (
              <video
                className="max-h-full max-w-full object-contain"
                src={host.transport.video(item, size)}
                poster={host.transport.image(item.poster, size)}
                controls
                autoPlay={!prefersReducedMotion()}
                muted={item.isLooping}
                loop={item.isLooping}
                playsInline
                aria-label={item.isLooping ? "Animated image" : "Video"}
              />
            )}
          </div>
          {items.length > 1 && (
            <button
              className={`${circleButton} absolute right-space-4 top-1/2 z-10 -mt-[20px]`}
              type="button"
              disabled={position === items.length - 1}
              aria-label="Next"
              onClick={() => move(1)}
            >
              <Icon
                glyph={glyph.chevronRight}
                size={iconSize.rail}
                strokeWidth={stroke.strong}
                aria-hidden="true"
              />
            </button>
          )}
        </div>
        <div
          role="toolbar"
          aria-label="Image"
          className="absolute bottom-[28px] left-1/2 z-10 flex h-[40px] -translate-x-1/2 items-center gap-space-1 rounded-pill bg-surface-raised pr-snug pl-context text-xs text-foreground shadow-ring whitespace-nowrap"
        >
          <span className="font-semibold tabular-nums">
            {position + 1} of {items.length}
          </span>
          <span className="mx-space-2 text-muted tabular-nums">
            {item.width} × {item.height}
          </span>
          {item.kind === "photo" && item.description && (
            <button
              className="pressable h-[24px] cursor-pointer rounded-item bg-surface px-space-2 text-key font-bold text-foreground shadow-ring transition-colors ease-standard hover:bg-row-selected motion-reduce:transition-none"
              type="button"
              aria-expanded={isAltDescriptionShown}
              aria-label={isAltDescriptionShown ? "Hide description" : "Show description"}
              onClick={() => setAltDescriptionShown(!isAltDescriptionShown)}
            >
              ALT
            </button>
          )}
          {item.kind === "photo" && isAltDescriptionShown && item.description && (
            <span className="absolute bottom-full mb-space-2 max-w-[240px] rounded-control bg-surface-raised p-space-2 text-xs text-foreground shadow-floating">
              {item.description}
            </span>
          )}
          {item.kind === "photo" && (
            <>
              <span className="mx-snug h-hint w-px bg-border" />
              <button
                className={iconButton}
                type="button"
                aria-label={isZoomed ? "Fit image" : "Actual size"}
                onClick={toggleZoom}
              >
                {isZoomed ? (
                  <Icon
                    glyph={glyph.minimize}
                    size={15}
                    strokeWidth={stroke.regular}
                    aria-hidden="true"
                  />
                ) : (
                  <Icon
                    glyph={glyph.maximize}
                    size={15}
                    strokeWidth={stroke.regular}
                    aria-hidden="true"
                  />
                )}
              </button>
            </>
          )}
          <button
            className={iconButton}
            type="button"
            aria-label="Copy image"
            onClick={() => void copy()}
          >
            <Icon
              glyph={glyph.clipboard}
              size={15}
              strokeWidth={stroke.regular}
              aria-hidden="true"
            />
          </button>
          <button
            className={iconButton}
            type="button"
            aria-label="Copy link"
            onClick={() => void copyLink()}
          >
            <Icon glyph={glyph.link} size={15} strokeWidth={stroke.regular} aria-hidden="true" />
          </button>
          <button
            className={iconButton}
            type="button"
            aria-label="Open original"
            onClick={() => void host.links.open(address)}
          >
            <Icon glyph={glyph.outward} size={15} strokeWidth={stroke.regular} aria-hidden="true" />
          </button>
        </div>
        <div
          className="pointer-events-none absolute inset-x-0 bottom-[80px] z-50 flex justify-center px-space-4"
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
