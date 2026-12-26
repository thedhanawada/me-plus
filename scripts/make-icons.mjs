// Draws the site's other icons from public/favicon.svg: favicon.ico for anything that
// still asks for one, and apple-touch-icon.png for a phone's home screen. Run it again
// only if the mark changes:
//
//   node scripts/make-icons.mjs
//
// sharp is not a direct dependency of this project; Astro installs it.
import { readFileSync, statSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';

const PUBLIC = fileURLToPath(new URL('../public/', import.meta.url));
const mark = readFileSync(`${PUBLIC}favicon.svg`);

// The mark is drawn on a 32 unit square; ask for enough dots to fill the size wanted.
const drawn = (size) => sharp(mark, { density: (72 * size) / 32 }).resize(size, size).png({ compressionLevel: 9 });

// An .ico file is a short directory followed by the images themselves, here as PNG.
const sizes = [16, 32, 48];
const images = await Promise.all(sizes.map((size) => drawn(size).toBuffer()));
const directory = Buffer.alloc(6 + 16 * sizes.length);
directory.writeUInt16LE(1, 2); // this is an icon
directory.writeUInt16LE(sizes.length, 4);
let offset = directory.length;
sizes.forEach((size, i) => {
  const entry = 6 + 16 * i;
  directory.writeUInt8(size, entry); // width
  directory.writeUInt8(size, entry + 1); // height
  directory.writeUInt16LE(1, entry + 4); // colour planes
  directory.writeUInt16LE(32, entry + 6); // bits per pixel
  directory.writeUInt32LE(images[i].length, entry + 8);
  directory.writeUInt32LE(offset, entry + 12);
  offset += images[i].length;
});
writeFileSync(`${PUBLIC}favicon.ico`, Buffer.concat([directory, ...images]));
await drawn(180).toFile(`${PUBLIC}apple-touch-icon.png`);

for (const name of ['favicon.ico', 'apple-touch-icon.png']) {
  console.log(`${name}  ${(statSync(PUBLIC + name).size / 1024).toFixed(1)} KB`);
}
