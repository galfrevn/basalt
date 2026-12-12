export async function copyImage(
  address: string,
  clipboard: { image(value: string): Promise<void>; text(value: string): Promise<void> },
): Promise<"image" | "link"> {
  try {
    await clipboard.image(address);
    return "image";
  } catch {
    await clipboard.text(address);
    return "link";
  }
}

export async function writeImage(address: string): Promise<void> {
  await navigator.clipboard.write([new ClipboardItem({ "image/png": imageBlob(address) })]);
}

async function imageBlob(address: string): Promise<Blob> {
  const response = await fetch(address);
  if (!response.ok) throw new Error("The image could not be fetched.");
  const bitmap = await createImageBitmap(await response.blob());
  try {
    const canvas = document.createElement("canvas");
    canvas.width = bitmap.width;
    canvas.height = bitmap.height;
    const drawing = canvas.getContext("2d");
    if (!drawing) throw new Error("The image could not be prepared.");
    drawing.drawImage(bitmap, 0, 0);
    return await new Promise<Blob>((resolve, reject) =>
      canvas.toBlob(
        (value) => (value ? resolve(value) : reject(new Error("The image could not be prepared."))),
        "image/png",
      ),
    );
  } finally {
    bitmap.close();
  }
}
