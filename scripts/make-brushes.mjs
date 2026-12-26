// Paints the hand-coated edges that every print on the site wears, and the two page
// textures, and writes them to public/brush/. Run it again only if you want different
// brushwork:
//
//   node scripts/make-brushes.mjs
//
// A sheet is coated twice with a wide flat brush, across and then down. Each bristle
// lands and lifts at its own point and runs dry toward the end of its stroke, which
// is what leaves the ragged edge. The result is a greyscale image used as a CSS
// luminance mask: white is coated, black is bare paper.
//
// sharp is not a direct dependency of this project; Astro installs it.
import { mkdirSync, statSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';

const OUT = fileURLToPath(new URL('../public/brush/', import.meta.url));

// name, width, height, seed. Portrait, landscape and square sheets for photographs,
// and one wide strip that sits behind a few lines of text.
const SHEETS = [
  ['p1', 640, 800, 11],
  ['p2', 640, 800, 23],
  ['p3', 640, 800, 59],
  ['p4', 640, 800, 83],
  ['l1', 800, 600, 37],
  ['l2', 800, 600, 71],
  ['l3', 800, 600, 97],
  ['s1', 640, 640, 41],
  ['s2', 640, 640, 67],
  ['w1', 1000, 250, 29],
];

function mulberry32(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const round = (n) => Math.round(n * 10) / 10;

function coat(width, height, seed) {
  const rand = mulberry32(seed);
  const between = (lo, hi) => lo + (hi - lo) * rand();
  const margin = Math.min(width, height) * 0.06;
  const paths = [];

  const bristle = (across, from, to, sideways, bend, weight, alpha, dash) => {
    const mid = (from + to) / 2;
    const d = sideways
      ? `M${round(from)} ${round(across)}Q${round(mid)} ${round(across + bend)} ${round(to)} ${round(across)}`
      : `M${round(across)} ${round(from)}Q${round(across + bend)} ${round(mid)} ${round(across)} ${round(to)}`;
    paths.push(
      `<path d="${d}" stroke-width="${round(weight)}" stroke-opacity="${Math.round(alpha * 100) / 100}"${dash ? ` stroke-dasharray="${dash}"` : ''}/>`,
    );
  };

  function pass(sideways) {
    const length = sideways ? width : height;
    const span = sideways ? height : width;
    const brush = span / between(6.2, 8.2);
    const limit = span - margin * between(0.55, 0.95);
    let at = margin * between(0.55, 0.95);
    let forward = rand() < 0.5;

    while (at < limit - 4) {
      const strokeWidth = Math.min(brush, limit - at);
      const lands = margin * between(0.5, 1.2);
      const lifts = length - margin * between(0.5, 1.2);
      const bend = between(-1, 1) * margin * 0.22;
      const bristles = Math.round(strokeWidth / 1.1);
      let clump = 0;

      for (let i = 0; i < bristles; i++) {
        // Neighbouring bristles clump, so they share most of their raggedness.
        if (i % 5 === 0) clump = rand() ** 2 * margin * 0.75 * (rand() < 0.5 ? -0.5 : 1);
        const across = at + (i / bristles) * strokeWidth + between(-0.5, 0.5);
        const straggle = rand() < 0.035 ? between(0, margin * 0.8) : 0;
        const from = forward
          ? lands + clump * 0.6 + between(-2.5, 2.5) - straggle * 0.4
          : lifts - clump * 0.6 + between(-2.5, 2.5) + straggle * 0.4;
        const to = forward
          ? lifts - clump + between(-2.5, 2.5) + straggle
          : lands + clump + between(-2.5, 2.5) - straggle;
        const alpha = between(0.36, 0.84) * (rand() < 0.06 ? 0.4 : 1);
        const weight = between(1.0, 2.3);

        // Wet for most of its length, then it dries out and starts to skip.
        const dries = from + (to - from) * between(0.82, 0.94);
        const half = dries + (to - dries) * 0.5;
        bristle(across, from, dries, sideways, bend, weight, alpha);
        bristle(across, dries, half, sideways, 0, weight, alpha * between(0.55, 0.9),
          rand() < 0.3 ? `${round(between(4, 14))} ${round(between(1, 5))}` : '');
        bristle(across, half, to, sideways, 0, weight * 0.9, alpha * between(0.2, 0.6),
          rand() < 0.5 ? `${round(between(3, 10))} ${round(between(2, 7))}` : '');
      }

      at += strokeWidth * between(0.7, 0.88);
      forward = !forward;
    }
  }

  pass(true);
  pass(false);

  // The middle of the sheet is always well covered; only the edges are left to the brush.
  const inset = round(margin * 2.1);
  return (
    `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}">` +
    `<rect width="${width}" height="${height}" fill="#000"/>` +
    `<filter id="soft" x="-10%" y="-10%" width="120%" height="120%"><feGaussianBlur stdDeviation="${round(margin * 0.35)}"/></filter>` +
    `<rect x="${inset}" y="${inset}" width="${round(width - inset * 2)}" height="${round(height - inset * 2)}" fill="#fff" fill-opacity=".98" filter="url(#soft)"/>` +
    `<g fill="none" stroke="#fff" stroke-linecap="round">${paths.join('')}</g></svg>`
  );
}

// ---------- Page textures ----------
//
// The page itself has a surface: paper tooth by day, the uneven blue of a hand-coated
// sheet by night. Both are noise. Drawn here once as small tiles, they cost a browser
// nothing to paint; computed in the page (an SVG turbulence filter) they cost a
// machine without a graphics card seconds per frame.

// Smooth noise that repeats exactly every `cols` by `rows` cells, so a tile has no seam.
function tilingNoise(seed, cols, rows) {
  const random = mulberry32(seed);
  const lattice = Float32Array.from({ length: cols * rows }, () => random() * 2 - 1);
  const at = (cx, cy) => lattice[(((cy % rows) + rows) % rows) * cols + (((cx % cols) + cols) % cols)];
  const ease = (t) => t * t * t * (t * (t * 6 - 15) + 10);
  return (u, v) => {
    const x = u * cols;
    const y = v * rows;
    const cx = Math.floor(x);
    const cy = Math.floor(y);
    const fx = ease(x - cx);
    const fy = ease(y - cy);
    const top = at(cx, cy) + (at(cx + 1, cy) - at(cx, cy)) * fx;
    const bottom = at(cx, cy + 1) + (at(cx + 1, cy + 1) - at(cx, cy + 1)) * fx;
    return top + (bottom - top) * fy;
  };
}

// One flat colour whose opacity follows `alphaAt(u, v)`, 0 to 1 across the tile.
// Opacity is kept to a few even steps: the eye cannot tell, and the file is smaller for it.
function texture(size, [r, g, b], alphaAt, step) {
  const data = Buffer.alloc(size * size * 4);
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const i = (y * size + x) * 4;
      const alpha = Math.max(0, Math.min(1, alphaAt((x + 0.5) / size, (y + 0.5) / size)));
      data[i] = r;
      data[i + 1] = g;
      data[i + 2] = b;
      data[i + 3] = Math.round((alpha * 255) / step) * step;
    }
  }
  return sharp(data, { raw: { width: size, height: size, channels: 4 } }).webp({ lossless: true, effort: 6 });
}

// Paper tooth: a speck of ink in every pixel, some darker than others. Shown at its own size.
function tooth(size, seed) {
  const fine = tilingNoise(seed, size, size);
  const finer = tilingNoise(seed + 1, size, size);
  // Sampled between the lattice points as well as on them, which softens it the way paper does.
  const speck = (u, v) => fine(u + 0.3 / size, v + 0.3 / size) + 0.6 * finer(u - 0.2 / size, v + 0.4 / size);
  return texture(size, [13, 41, 74], (u, v) => 0.0375 + 0.052 * speck(u, v), 2);
}

// Slow drifting noise with no grid to it: a handful of waves at random angles and phases.
// Whole numbers of each wave fit the tile, so it repeats without a seam. Averages 0, spread about 1.
function drift(seed, count, acrossMax, downMax) {
  const random = mulberry32(seed);
  const waves = [];
  while (waves.length < count) {
    const across = Math.round((random() * 2 - 1) * acrossMax);
    const down = Math.round((random() * 2 - 1) * downMax);
    if (!across && !down) continue;
    const pitch = Math.hypot(across / acrossMax, down / downMax);
    waves.push({ across, down, phase: random() * Math.PI * 2, height: 1 / (0.3 + pitch) });
  }
  const spread = Math.sqrt(waves.reduce((sum, wave) => sum + wave.height ** 2, 0) / 2);
  return (u, v) =>
    waves.reduce((sum, wave) => sum + wave.height * Math.cos(2 * Math.PI * (wave.across * u + wave.down * v) + wave.phase), 0) / spread;
}

// The coat: broad, slow patches, wider than they are tall, as a brush drawn across leaves them.
// Drawn small and stretched by the page to ten times its size.
function patches(size, seed) {
  const uneven = drift(seed, 26, 3, 7);
  return texture(size, [5, 23, 48], (u, v) => 0.055 + 0.05 * uneven(u, v), 1);
}

mkdirSync(OUT, { recursive: true });
for (const [name, image] of [['tooth', tooth(128, 7)], ['coat', patches(72, 4)]]) {
  const file = `${OUT}${name}.webp`;
  await image.toFile(file);
  console.log(`${name}.webp  ${(statSync(file).size / 1024).toFixed(1)} KB`);
}
for (const [name, width, height, seed] of SHEETS) {
  const file = `${OUT}${name}.webp`;
  await sharp(Buffer.from(coat(width, height, seed)))
    .greyscale()
    .webp({ quality: 45, effort: 6 })
    .toFile(file);
  console.log(`${name}.webp  ${width}x${height}  ${(statSync(file).size / 1024).toFixed(1)} KB`);
}
