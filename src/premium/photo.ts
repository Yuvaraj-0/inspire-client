// Re-encode and downsample before sending. Two images fit inside Express's 100 KB JSON limit.
export async function photo(file: File, size = 320) {
  if (!["image/png", "image/jpeg", "image/webp"].includes(file.type) || file.size > 5242880)
    throw Error("Use PNG, JPG or WebP up to 5 MB.");
  const image = await createImageBitmap(file, {imageOrientation:"from-image"}).catch(() => {
    throw Error("This photo could not be opened. Choose a valid JPEG, PNG or WebP.");
  });
  try {
    for (let n = size; n >= 96; n = Math.floor(n * 0.75)) {
      const scale = Math.min(1, n / Math.max(image.width, image.height));
      const c = document.createElement("canvas");
      c.width = Math.max(1, image.width * scale);
      c.height = Math.max(1, image.height * scale);
      const ctx = c.getContext("2d")!;
      ctx.fillStyle = "white";
      ctx.fillRect(0, 0, c.width, c.height);
      ctx.drawImage(image, 0, 0, c.width, c.height);
      const data = c.toDataURL("image/jpeg", 0.78);
      if (data.length <= 40000) return data;
    }
    throw Error("Use a smaller photo.");
  } finally {
    image.close();
  }
}
