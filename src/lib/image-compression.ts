const FULL_MAX_WIDTH = 1600;
const CARD_MAX_WIDTH = 480;

function encodeWebP(source: CanvasImageSource, width: number, height: number, quality: number) {
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const context = canvas.getContext("2d");
  if (!context) throw new Error("Your browser could not prepare this photo.");
  context.drawImage(source, 0, 0, width, height);
  return new Promise<Blob>((resolve, reject) => {
    canvas.toBlob(
      (blob) =>
        blob ? resolve(blob) : reject(new Error("Your browser could not compress this photo.")),
      "image/webp",
      quality,
    );
  });
}

export async function compressPropertyImage(file: File) {
  const bitmap = await createImageBitmap(file, { imageOrientation: "from-image" });
  try {
    const scale = Math.min(1, FULL_MAX_WIDTH / bitmap.width);
    const width = Math.max(1, Math.round(bitmap.width * scale));
    const height = Math.max(1, Math.round(bitmap.height * scale));
    const full = await encodeWebP(bitmap, width, height, 0.8);
    const thumbScale = Math.min(1, CARD_MAX_WIDTH / width);
    const thumbnail = await encodeWebP(
      bitmap,
      Math.max(1, Math.round(width * thumbScale)),
      Math.max(1, Math.round(height * thumbScale)),
      0.8,
    );
    return { full, thumbnail };
  } finally {
    bitmap.close();
  }
}
