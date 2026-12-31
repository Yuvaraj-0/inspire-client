// Compile the supplied artwork into the shared website assets. Run with
// node branding/build.mjs from client. Uses the project's Sharp installation.
import { readFile, writeFile } from "node:fs/promises";
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";

const sharp = createRequire(new URL("../../server/package.json", import.meta.url))("sharp");
const original = await readFile(new URL("./techvstore.png", import.meta.url));
const asset = name => fileURLToPath(new URL("../public/" + name, import.meta.url));
const mark = size => sharp(original).resize(size, size, { fit: "contain", background: "#00000000" });

// Leave the shared URL in place for cached pages, the seller app and legacy links.
// A self-contained SVG works when used as an image without a second network request.
const web = await mark(192).png({ compressionLevel: 9 }).toBuffer();
await writeFile(asset("techvstore.svg"), `<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" width="192" height="192" viewBox="0 0 192 192"><image width="192" height="192" xlink:href="data:image/png;base64,${web.toString("base64")}"/></svg>\n`);
await mark(180).flatten({ background: "#062f2b" }).png().toFile(asset("techvstore-touch.png"));

// Match the seller PWA to the existing home screen logo.
for (const size of [192, 512]) {
  await mark(size).flatten({ background: "#062f2b" }).png().toFile(asset("seller-" + size + ".png"));
}

// ICO uses a six-byte header, followed by one directory entry per PNG.
const sizes = [16, 32, 48, 64];
const frames = await Promise.all(sizes.map(size => mark(size).png().toBuffer()));
const directory = Buffer.alloc(6 + 16 * frames.length);
directory.writeUInt16LE(1, 2);
directory.writeUInt16LE(frames.length, 4);
let offset = directory.length;
frames.forEach((frame, i) => {
  const pos = 6 + 16 * i;
  directory[pos] = directory[pos + 1] = sizes[i];
  directory.writeUInt16LE(1, pos + 4);
  directory.writeUInt16LE(32, pos + 6);
  directory.writeUInt32LE(frame.length, pos + 8);
  directory.writeUInt32LE(offset, pos + 12);
  offset += frame.length;
});
await writeFile(asset("favicon.ico"), Buffer.concat([directory, ...frames]));

// The sharing card uses the platform wordmark and a dedicated logo slot.
const rings = Array.from({ length: 10 }, (_, i) => `<circle r="${140 + 22 * i}"/>`).join("");
const card = `<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="630">
  <rect width="1200" height="630" fill="#f4f4ef"/>
  <g fill="none" stroke="#c8ddd2" stroke-width="2">
    <g transform="translate(1200 0)">${rings}</g>
    <g transform="translate(0 630)">${rings}</g>
  </g>
  <text x="389" y="361" font-family="Helvetica Neue, Arial, sans-serif" font-weight="bold" font-size="124" letter-spacing="-6" fill="#102f2a">TechVStore</text>
</svg>`;
await sharp(Buffer.from(card)).composite([{ input: await mark(168).png().toBuffer(), left: 180, top: 231 }])
  .png({compressionLevel:9}).toFile(asset("techvstore-share.png"));
