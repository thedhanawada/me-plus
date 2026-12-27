// Tears a sheet of paper into scraps: the same way every time for a given seed.
//
// The sheet is torn once from side to side, then each half is torn again from its
// outer edge to the first tear. That is how paper tears in the hand, and it keeps
// the shapes simple: a scrap is bounded by the sheet's edges and by a few tears.
//
// Everything is measured in the sheet's own units: it is UNIT wide, whatever size
// it is shown at. The home page draws the result (scripts/mend.ts).

export type Pt = readonly [number, number];

export interface Scrap {
  /** The paper. */
  paper: Pt[];
  /** The printed face. Along a tear it can stop short of the paper, which shows as a pale, fibrous edge. */
  face: Pt[];
  /** The middle of the scrap. */
  centre: Pt;
}

/** A tear shared by two scraps. Once they are back together this is where the join shows. */
export interface Seam {
  a: number;
  b: number;
  line: Pt[];
}

export interface Torn {
  w: number;
  h: number;
  scraps: Scrap[];
  seams: Seam[];
}

export const UNIT = 1000;
/** A tear is a run of short straight pieces this long. */
const STEP = 5;

/** A small seeded random number generator (mulberry32). */
const dice = (seed: number) => {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
};

/** A smooth random wave: how far a tear wanders from a straight line at each point along it. */
const wave = (rand: () => number, length: number, every: number, size: number) => {
  const knots = Array.from({ length: Math.ceil(length / every) + 2 }, () => (rand() * 2 - 1) * size);
  return (t: number) => {
    const at = t / every;
    const i = Math.floor(at);
    const f = at - i;
    const s = f * f * (3 - 2 * f);
    return knots[i] * (1 - s) + knots[i + 1] * s;
  };
};

/**
 * One tear, sampled every STEP along its length.
 * `at` is where the paper parts. `bare` is how far the printed face is pulled away
 * from that on one side, and `side` says which: -1 before the tear, 1 after it.
 */
interface Rip {
  at: number[];
  bare: number[];
  side: -1 | 0 | 1;
}

const rip = (rand: () => number, length: number, from: number, to: number): Rip => {
  const n = Math.round(length / STEP);
  const drift = wave(rand, length, 260, 13);
  const bend = wave(rand, length, 64, 4.5);
  const fray = wave(rand, length, 13, 1.6);
  const wide = wave(rand, length, 90, 3.4);
  const fine = wave(rand, length, 11, 1.3);
  const at: number[] = [];
  const bare: number[] = [];
  for (let k = 0; k <= n; k++) {
    const t = (k / n) * length;
    at.push(from + (to - from) * (k / n) + drift(t) + bend(t) + fray(t) + (rand() - 0.5) * 1.1);
    bare.push(Math.max(0, 3 + wide(t) + fine(t)));
  }
  return { at, bare, side: rand() < 0.5 ? -1 : 1 };
};

/** A straight edge of the sheet, in the same form as a tear. */
const edge = (value: number, samples: number): Rip => ({
  at: Array.from({ length: samples }, () => value),
  bare: Array.from({ length: samples }, () => 0),
  side: 0,
});

/** Where a tear runs for the scrap on one side of it: the paper, or the printed face. */
const run = (tear: Rip, side: -1 | 1, face: boolean) =>
  face && tear.side === side ? tear.at.map((v, k) => v + side * tear.bare[k]) : tear.at;

const area = (poly: Pt[]) => {
  let sum = 0;
  for (let i = 0; i < poly.length; i++) {
    const [x1, y1] = poly[i];
    const [x2, y2] = poly[(i + 1) % poly.length];
    sum += x1 * y2 - x2 * y1;
  }
  return sum / 2;
};

const middle = (poly: Pt[]): Pt => {
  let x = 0;
  let y = 0;
  for (let i = 0; i < poly.length; i++) {
    const [x1, y1] = poly[i];
    const [x2, y2] = poly[(i + 1) % poly.length];
    const cross = x1 * y2 - x2 * y1;
    x += (x1 + x2) * cross;
    y += (y1 + y2) * cross;
  }
  const six = 6 * area(poly);
  return [x / six, y / six];
};

/**
 * Tear a sheet `length` across and `depth` down. The first tear runs across it; the
 * others run down to that tear from the top, or up to it from the bottom.
 */
const pull = (rand: () => number, length: number, depth: number, count: number): Torn => {
  const n = Math.round(length / STEP);
  const m = Math.round(depth / STEP);
  const xs = (k: number) => (k / n) * length;
  const ys = (k: number) => (k / m) * depth;

  const first = rip(rand, length, depth * (0.43 + rand() * 0.14), depth * (0.43 + rand() * 0.14));

  // Share the remaining tears between the two halves, and stagger them like brickwork
  // so that four scraps never meet at one point.
  const rest = Math.max(0, count - 2);
  const above = rand() < 0.5 ? Math.ceil(rest / 2) : Math.floor(rest / 2);
  const below = rest - above;
  const shift = above === below ? (rand() < 0.5 ? 0.085 : -0.085) : 0;
  const second = (howMany: number, nudge: number) =>
    Array.from({ length: howMany }, (_, i) => {
      const base = length * ((i + 1) / (howMany + 1) + nudge + (rand() - 0.5) * 0.07);
      const lean = length * (rand() - 0.5) * 0.09;
      return rip(rand, depth, base - lean, base + lean);
    });
  const top = second(above, shift);
  const bottom = second(below, -shift);

  /** The height of the first tear at any point across the sheet. */
  const heightAt = (line: number[], x: number) => {
    const at = Math.min(n, Math.max(0, (x / length) * n));
    const i = Math.min(n - 1, Math.floor(at));
    return line[i] + (line[i + 1] - line[i]) * (at - i);
  };

  /** Where a second tear meets the first, coming down from the top or up from the bottom. */
  const meet = (line: number[], main: number[], fromTop: boolean) => {
    const gap = (k: number) => ys(k) - heightAt(main, line[k]); // above the first tear it is negative
    let k: number;
    let before: number;
    if (fromTop) {
      k = 1;
      while (k < m && gap(k) < 0) k++;
      before = k - 1;
    } else {
      k = m - 1;
      while (k > 0 && gap(k) > 0) k--;
      before = k + 1;
    }
    const a = gap(before);
    const b = gap(k);
    const f = a === b ? 0 : a / (a - b);
    const x = line[before] + (line[k] - line[before]) * f;
    return { k, p: [x, heightAt(main, x)] as Pt };
  };

  /** The outline of one scrap: between two tears (or edges), above or below the first tear. */
  const outline = (upper: boolean, left: number[], right: number[], main: number[]): Pt[] => {
    const l = meet(left, main, upper);
    const r = meet(right, main, upper);
    const pts: Pt[] = [];
    if (upper) {
      for (let k = 0; k < r.k; k++) pts.push([right[k], ys(k)]);
      pts.push(r.p);
      for (let k = n; k >= 0; k--) if (xs(k) < r.p[0] && xs(k) > l.p[0]) pts.push([xs(k), main[k]]);
      pts.push(l.p);
      for (let k = l.k - 1; k >= 0; k--) pts.push([left[k], ys(k)]);
    } else {
      pts.push(l.p);
      for (let k = 0; k <= n; k++) if (xs(k) > l.p[0] && xs(k) < r.p[0]) pts.push([xs(k), main[k]]);
      pts.push(r.p);
      for (let k = r.k + 1; k <= m; k++) pts.push([right[k], ys(k)]);
      for (let k = m; k > l.k; k--) pts.push([left[k], ys(k)]);
    }
    return pts;
  };

  const scraps: Scrap[] = [];
  const seams: Seam[] = [];
  const sides = (tears: Rip[]) => [edge(0, m + 1), ...tears, edge(length, m + 1)];

  const row = (tears: Rip[], upper: boolean) => {
    const walls = sides(tears);
    const side = upper ? -1 : 1;
    const start = scraps.length;
    for (let i = 0; i + 1 < walls.length; i++) {
      const shape = (face: boolean) =>
        outline(upper, run(walls[i], 1, face), run(walls[i + 1], -1, face), run(first, side, face));
      const paper = shape(false);
      scraps.push({ paper, face: shape(true), centre: middle(paper) });
    }
    // The join along each second tear.
    tears.forEach((tear, i) => {
      const { k, p } = meet(tear.at, first.at, upper);
      const line: Pt[] = [];
      if (upper) {
        for (let j = 0; j < k; j++) line.push([tear.at[j], ys(j)]);
        line.push(p);
      } else {
        line.push(p);
        for (let j = k + 1; j <= m; j++) line.push([tear.at[j], ys(j)]);
      }
      seams.push({ a: start + i, b: start + i + 1, line });
    });
    return tears.map((tear) => meet(tear.at, first.at, upper).p[0]);
  };

  const cutsAbove = row(top, true);
  const cutsBelow = row(bottom, false);

  // The join along the first tear, in one length for each pair of scraps it separates.
  const stops = [0, ...[...cutsAbove, ...cutsBelow].sort((p, q) => p - q), length];
  const holder = (cuts: number[], x: number) => cuts.filter((cut) => cut < x).length;
  for (let i = 0; i + 1 < stops.length; i++) {
    const from = stops[i];
    const to = stops[i + 1];
    const line: Pt[] = [[from, heightAt(first.at, from)]];
    for (let k = 0; k <= n; k++) if (xs(k) > from && xs(k) < to) line.push([xs(k), first.at[k]]);
    line.push([to, heightAt(first.at, to)]);
    const mid = (from + to) / 2;
    seams.push({ a: holder(cutsAbove, mid), b: above + 1 + holder(cutsBelow, mid), line });
  }

  return { w: length, h: depth, scraps, seams };
};

/** The same tear with across and down swapped. */
const turned = (torn: Torn): Torn => {
  const flip = (pts: Pt[]) => pts.map(([x, y]): Pt => [y, x]);
  return {
    w: torn.h,
    h: torn.w,
    scraps: torn.scraps.map((scrap) => ({
      paper: flip(scrap.paper),
      face: flip(scrap.face),
      centre: [scrap.centre[1], scrap.centre[0]],
    })),
    seams: torn.seams.map((seam) => ({ ...seam, line: flip(seam.line) })),
  };
};

/**
 * Tear a sheet into `count` scraps (two or more).
 * `ratio` is the sheet's width divided by its height.
 */
export const tear = (seed: number, ratio: number, count: number): Torn => {
  const rand = dice(seed);
  const w = UNIT;
  const h = UNIT / ratio;
  // Most sheets are first torn across. Some are first torn down.
  return rand() < 0.35 ? turned(pull(rand, h, w, count)) : pull(rand, w, h, count);
};

export const areaOf = (poly: Pt[]) => Math.abs(area(poly));
