export async function copyImage(
  address: string,
  clipboard: {
    prepare(): Promise<Blob>;
    image(value: Blob): Promise<void>;
    text(value: string): Promise<void>;
    isCurrent(): boolean;
  },
): Promise<"image" | "link" | "stale"> {
  try {
    const blob = await clipboard.prepare();
    if (!clipboard.isCurrent()) return "stale";
    await clipboard.image(blob);
    return clipboard.isCurrent() ? "image" : "stale";
  } catch {
    if (!clipboard.isCurrent()) return "stale";
    await clipboard.text(address);
    return clipboard.isCurrent() ? "link" : "stale";
  }
}

export async function loadCopyImage(
  address: string,
  image: HTMLImageElement,
): Promise<HTMLImageElement> {
  image.crossOrigin = "anonymous";
  image.src = address;
  await image.decode();
  return image;
}

export function imageBlob(image: HTMLImageElement): Promise<Blob> {
  const canvas = document.createElement("canvas");
  canvas.width = image.naturalWidth;
  canvas.height = image.naturalHeight;
  const drawing = canvas.getContext("2d");
  if (!drawing || !canvas.width || !canvas.height) throw new Error("The image is unavailable.");
  drawing.drawImage(image, 0, 0);
  return new Promise((resolve, reject) =>
    canvas.toBlob(
      (value) => (value ? resolve(value) : reject(new Error("The image could not be prepared."))),
      "image/png",
    ),
  );
}

export async function writeLink(value: string, clipboard: Clipboard | undefined): Promise<void> {
  if (!clipboard?.writeText) throw new Error("Clipboard unavailable");
  await clipboard.writeText(value);
}
