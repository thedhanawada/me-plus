// Paper people holding hands, for the sheet on the home page.
//
// It is the kind of thing you cut from folded paper and lay on a coated sheet in the sun:
// wherever the paper lies the sheet stays white, and everywhere else turns blue. The picture
// is drawn here as plain grey SVG. The page tones it like any other print, so nothing in this
// file reads a setting or touches the page, and the server and the browser can both use it.
//
// It starts with two people. Each person then brings one more: 4, 8, 16, 32.

export interface Plate {
  people: number;
  w: number;
  h: number;
  alt: string;
  /** The picture as a data address, ready for an <img>. */
  src: string;
}

export const CROWDS = [2, 4, 8, 16, 32] as const;

const W = 1600;
const H = 1200;
const SKY = '#383838'; // the same grey as the coat around a print, so the sheet reads as one piece
const PAPER = '#f6f6f6';

// How each crowd stands: rows, and people across a row.
const ROWS: Record<number, [rows: number, across: number]> = {
  2: [1, 2],
  4: [1, 4],
  8: [2, 4],
  16: [2, 8],
  32: [4, 8],
};

const TALL = 1.25; // a grown figure's height, in arm spans
const BETWEEN = 0.3; // space between rows, in arm spans

/** The same crowd every time, on the server and in the browser. */
const dice = (seed: number) => () => {
  seed = (seed + 0x6d2b79f5) | 0;
  let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};

const n = (x: number) => Math.round(x * 10) / 10;

interface Person { x: number; ground: number; size: number; span: number }

/** Where a person's parts are. `size` is 1 for the tallest adult and about 0.6 for a child. */
const body = ({ x, ground, size, span }: Person) => {
  const height = TALL * span * size;
  const head = height * (0.115 + (0.05 * (1 - size)) / 0.44);
  const headY = ground - height + head;
  const torso = 0.21 * span * size ** 0.9;
  const neck = headY + head + torso * 0.32;
  const hip = ground - 0.38 * height;
  const leg = 0.098 * span * size;
  const arm = 0.075 * span * (0.6 + 0.4 * size);
  return { x, ground, size, span, head, headY, torso, neck, hip, leg, arm, shoulder: neck + torso * 0.05 };
};

const draw = (people: number) => {
  const [rows, across] = ROWS[people];
  const span = Math.min((W * 0.775) / across, (H * 0.75) / (rows * TALL + (rows - 1) * BETWEEN));
  const roll = dice(people * 7919);
  const left = (W - across * span) / 2;
  const top = (H - (rows * TALL + (rows - 1) * BETWEEN) * span) / 2;
  const strokes: string[] = [];
  const fills: string[] = [];

  for (let r = 0; r < rows; r++) {
    const ground = top + TALL * span + r * (TALL + BETWEEN) * span;
    const row = Array.from({ length: across }, (_, i) => {
      // Two grown people to begin with. After that, about one in four is a child.
      const size = people === 2 ? [1, 0.9][i] : roll() < 0.27 ? 0.56 + 0.14 * roll() : 0.84 + 0.16 * roll();
      return body({ x: left + (i + 0.5) * span, ground, size, span });
    });

    row.forEach((p, i) => {
      fills.push(`<circle cx="${n(p.x)}" cy="${n(p.headY)}" r="${n(p.head)}"/>`);
      strokes.push(`<path stroke-width="${n(p.torso)}" d="M${n(p.x)} ${n(p.neck)}V${n(p.hip)}"/>`);
      for (const side of [-1, 1]) {
        strokes.push(
          `<path stroke-width="${n(p.leg)}" d="M${n(p.x + side * p.torso * 0.25)} ${n(p.hip - p.leg * 0.2)}L${n(p.x + side * 0.105 * span * p.size)} ${n(ground - p.leg / 2)}"/>`,
        );
      }

      // An arm to each neighbour. Hands meet halfway, a little below the shoulders, so a child
      // reaches up and an adult reaches down. At the end of a row the free hand is held out.
      for (const side of [-1, 1]) {
        const other = row[i + side];
        const fromX = p.x + side * p.torso * 0.28;
        const toX = other ? p.x + side * span * 0.5 : p.x + side * span * 0.47 * Math.sqrt(p.size);
        const toY = other ? (p.shoulder + other.shoulder) / 2 + 0.2 * span : p.shoulder + 0.1 * span;
        const midX = (fromX + toX) / 2;
        const midY = (p.shoulder + toY) / 2 + 0.035 * span;
        strokes.push(`<path stroke-width="${n(p.arm)}" d="M${n(fromX)} ${n(p.shoulder)}Q${n(midX)} ${n(midY)} ${n(toX)} ${n(toY)}"/>`);
        if (other && side === 1) fills.push(`<circle cx="${n(toX)}" cy="${n(toY)}" r="${n(Math.max(p.arm, other.arm) * 0.72)}"/>`);
      }
    });
  }

  // Paper lifts a little off the sheet, so its shadow has a slightly soft edge.
  const soft = n(Math.max(1.2, span / 260));
  return (
    `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}">` +
    `<filter id="s" x="0" y="0" width="${W}" height="${H}" filterUnits="userSpaceOnUse"><feGaussianBlur stdDeviation="${soft}"/></filter>` +
    `<rect width="${W}" height="${H}" fill="${SKY}"/>` +
    `<g filter="url(#s)"><g fill="none" stroke="${PAPER}" stroke-linecap="round">${strokes.join('')}</g>` +
    `<g fill="${PAPER}">${fills.join('')}</g></g></svg>`
  );
};

const made = new Map<number, Plate>();

/** The print for a crowd of this size. */
export const plate = (people: number): Plate => {
  let p = made.get(people);
  if (!p) {
    p = {
      people,
      w: W,
      h: H,
      alt: `A sun print of ${people === 2 ? 'two' : people} paper figures holding hands.`,
      src: `data:image/svg+xml;charset=utf-8,${encodeURIComponent(draw(people))}`,
    };
    made.set(people, p);
  }
  return p;
};

/** What to say under a finished print. */
export const caption = (people: number) =>
  people === 2 ? 'Two people, holding hands.' : `Each person brought one more. Now there are ${people}.`;
