// Use the same full-resolution source as the website for all native sizes.
import { readFile, readdir } from "node:fs/promises";
import { createRequire } from "node:module";
const sharp = createRequire(new URL("../../server/package.json", import.meta.url))("sharp");
const mark = await readFile(new URL("../branding/techvstore.png", import.meta.url));
const background = "#062f2b";
const android = "android/app/src/main/res/";
const ios = "ios/App/App/Assets.xcassets/";
async function draw(path, width, height, size, transparent = false) {
  const side = Math.round(size);
  const left = Math.floor((width - side) / 2);
  const top = Math.floor((height - side) / 2);
  const fill = transparent ? "#00000000" : background;
  const image = sharp(mark).resize(side, side, { fit: "contain", background: fill });
  if (width !== side || height !== side) image.extend({
    left, top, right: width - side - left, bottom: height - side - top, background: fill,
  });
  // iOS requires a square, opaque icon. The OS applies the device mask.
  if (!transparent) image.flatten({ background });
  await image.png({ compressionLevel: 9 }).toFile(path);
}
for (const [dpi, scale] of Object.entries({mdpi:1,hdpi:1.5,xhdpi:2,xxhdpi:3,xxxhdpi:4})) {
  const dir = android + "mipmap-" + dpi + "/";
  for (const file of ["ic_launcher.png", "ic_launcher_round.png"])
    await draw(dir + file, 48 * scale, 48 * scale, 48 * scale, true);
  await draw(dir + "ic_launcher_foreground.png", 108 * scale, 108 * scale, 68 * scale, true);
}
for (const folder of (await readdir(android)).filter(name => /^drawable($|-(land|port)-)/.test(name))) {
  const path = android + folder + "/splash.png";
  const {width, height} = await sharp(path).metadata();
  await draw(path, width, height, Math.min(width, height) * .32);
}
await draw(ios + "AppIcon.appiconset/AppIcon-512@2x.png", 1024, 1024, 1024);
for (const name of (await readdir(ios + "Splash.imageset")).filter(f => f.endsWith(".png")))
  await draw(ios + "Splash.imageset/" + name, 2732, 2732, 430);
