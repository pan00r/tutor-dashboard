const MAX_EDGE = 1600;

/** Redraws the photo as a fresh JPEG. That shrinks it and drops location and camera data. */
export async function cleanPhoto(file: File): Promise<File> {
  const image = await createImageBitmap(file, { imageOrientation: "from-image" }).catch(() => {
    throw new Error("Dieses Foto lässt sich nicht öffnen. Nimm ein JPG oder PNG.");
  });
  const scale = Math.min(1, MAX_EDGE / Math.max(image.width, image.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.max(1, Math.round(image.width * scale));
  canvas.height = Math.max(1, Math.round(image.height * scale));
  const context = canvas.getContext("2d")!;
  context.fillStyle = "#fff";
  context.fillRect(0, 0, canvas.width, canvas.height);
  context.drawImage(image, 0, 0, canvas.width, canvas.height);
  image.close();
  const blob = await new Promise<Blob | null>((done) => canvas.toBlob(done, "image/jpeg", 0.82));
  if (!blob) throw new Error("Das Foto konnte nicht vorbereitet werden.");
  return new File([blob], "foto.jpg", { type: "image/jpeg" });
}
