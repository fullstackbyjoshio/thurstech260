/** Admin-side image pipeline (Blueprint §D): thumb 400px q0.78 + detail 1000px q0.82, WebP, hard 2 MB cap on the bucket. */
async function toWebp(img: ImageBitmap, width: number, quality: number): Promise<Blob> {
  const w = Math.min(width, img.width), h = Math.round((img.height * w) / img.width);
  const c = document.createElement("canvas"); c.width = w; c.height = h;
  c.getContext("2d")!.drawImage(img, 0, 0, w, h);
  return new Promise((res, rej) => c.toBlob((b) => (b ? res(b) : rej(new Error("encode failed"))), "image/webp", quality));
}
export async function makeProductImages(file: File) {
  if (!["image/jpeg", "image/png", "image/webp"].includes(file.type)) throw new Error("Use a JPG, PNG or WebP image");
  const bmp = await createImageBitmap(file);
  const [thumb, detail] = await Promise.all([toWebp(bmp, 400, 0.78), toWebp(bmp, 1000, 0.82)]);
  return { thumb, detail, width: Math.min(1000, bmp.width), height: Math.round((bmp.height * Math.min(1000, bmp.width)) / bmp.width) };
}
