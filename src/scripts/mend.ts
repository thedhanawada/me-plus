// The home page: a torn print that the visitor puts back together.
//
// The page already holds the whole print as plain HTML and CSS (pages/index.astro).
// This file copies that print onto a canvas exactly as the page draws it, tears it
// (lib/tear.ts), lays the scraps a little apart, and lets a pointer or a finger
// slide them back. Two scraps that belong together join when they are brought
// close, and the join is drawn in and stays. Nothing here is needed to see the
// picture: without scripts, or if anything below fails, the print is simply whole.
import { tear, UNIT, type Pt, type Torn } from '../lib/tear';
import { BLUEPRINT_RAMP, PRINT_RAMP, type Ramp } from '../lib/tones';

/** One or more scraps that have been joined and now move as one. */
interface Clump {
  el: HTMLElement;
  /** The shadow the clump casts on the page: one shape for all its scraps. */
  shadow: HTMLCanvasElement;
  members: number[];
  /** How far it lies from its place in the sheet, as a share of the sheet's width and height. */
  x: number;
  y: number;
  /** How far it is turned, in degrees. Only a scrap nobody has touched is turned. */
  turn: number;
  /** Which clump lies on top where two overlap. */
  z: number;
}

/** A join that has been drawn: its canvas, and how much of its length is drawn so far. */
interface Join {
  el: HTMLCanvasElement;
  drawn: number;
}

const SAY = {
  torn: 'This print is torn. Drag the pieces back together.',
  whole: 'Mended. The joins still show.',
};
const ASK = { torn: 'Mend it for me', whole: 'Tear it again' };
/** How far apart the scraps are laid: each moves this share of its distance from the middle. */
const SPREAD = 0.13;
/** The width of a join on the screen, in CSS pixels: the line, and the softer bed under it. */
const LINE = 2.2;
const BED = 5.5;

const canvasOf = (w: number, h: number) => {
  const canvas = document.createElement('canvas');
  canvas.width = Math.max(1, Math.round(w));
  canvas.height = Math.max(1, Math.round(h));
  return canvas;
};

const loaded = (img: HTMLImageElement) =>
  new Promise<void>((done, fail) => {
    if (img.complete) return img.naturalWidth > 0 ? done() : fail(new Error('no picture'));
    img.addEventListener('load', () => done(), { once: true });
    img.addEventListener('error', () => fail(new Error('no picture')), { once: true });
  });

/** A picture taken to grey and mapped onto a ramp of blues: what the page's tone filter does. */
const toned = (img: HTMLImageElement, ramp: Ramp) => {
  const canvas = canvasOf(img.naturalWidth, img.naturalHeight);
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  if (!ctx) throw new Error('no canvas');
  ctx.drawImage(img, 0, 0);
  const pixels = ctx.getImageData(0, 0, canvas.width, canvas.height);
  const steps = ramp.length - 1;
  const table = Array.from({ length: 256 }, (_, v) => {
    const at = (v / 255) * steps;
    const i = Math.min(steps - 1, Math.floor(at));
    return [0, 1, 2].map((c) => Math.round(255 * (ramp[i][c] + (ramp[i + 1][c] - ramp[i][c]) * (at - i))));
  });
  const d = pixels.data;
  for (let p = 0; p < d.length; p += 4) {
    const grey = Math.round(0.2126 * d[p] + 0.7152 * d[p + 1] + 0.0722 * d[p + 2]);
    [d[p], d[p + 1], d[p + 2]] = table[grey];
  }
  ctx.putImageData(pixels, 0, 0);
  return canvas;
};

/** A brushed sheet as a stencil: opaque where the brush laid the coat, clear where it did not. */
const stencil = (img: HTMLImageElement) => {
  const canvas = canvasOf(img.naturalWidth, img.naturalHeight);
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  if (!ctx) throw new Error('no canvas');
  ctx.drawImage(img, 0, 0);
  const pixels = ctx.getImageData(0, 0, canvas.width, canvas.height);
  const d = pixels.data;
  for (let p = 0; p < d.length; p += 4) {
    d[p + 3] = Math.round(((0.2126 * d[p] + 0.7152 * d[p + 1] + 0.0722 * d[p + 2]) * d[p + 3]) / 255);
    d[p] = d[p + 1] = d[p + 2] = 0;
  }
  ctx.putImageData(pixels, 0, 0);
  return canvas;
};

const inside = (poly: Pt[], x: number, y: number) => {
  let hit = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const [xi, yi] = poly[i];
    const [xj, yj] = poly[j];
    if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) hit = !hit;
  }
  return hit;
};

const start = async (figure: HTMLElement) => {
  const table = figure.querySelector<HTMLElement>('[data-table]');
  const home = figure.querySelector<HTMLElement>('[data-home]');
  const whole = figure.querySelector<HTMLElement>('[data-whole]');
  const coat = figure.querySelector<HTMLElement>('.print__sheet');
  const picture = figure.querySelector<HTMLImageElement>('.print__neg');
  const status = figure.querySelector<HTMLElement>('[data-status]');
  const actions = figure.querySelector<HTMLElement>('[data-actions]');
  const button = figure.querySelector<HTMLButtonElement>('[data-mend]');
  if (!table || !home || !whole || !coat || !picture || !status || !actions || !button) return;

  const still = matchMedia('(prefers-reduced-motion: reduce)');
  const narrow = matchMedia('(max-width: 40rem)');
  const wait = (ms: number) => new Promise<void>((done) => setTimeout(done, still.matches ? 0 : ms));

  // The brushed sheet the print wears is a mask in the page's CSS. Here it has to be a picture.
  const brush = new Image();
  const worn = getComputedStyle(coat);
  const masked = worn.getPropertyValue('mask-image') || worn.getPropertyValue('-webkit-mask-image');
  brush.src = /url\(["']?([^"')]+)/.exec(masked)?.[1] ?? '';
  await Promise.all([loaded(picture), loaded(brush)]);
  const mask = stencil(brush);
  const tones = new Map<Ramp, HTMLCanvasElement>();

  let torn: Torn;
  let sheet: HTMLCanvasElement;
  let clumps: Clump[] = [];
  let owner: Clump[] = [];
  let pieces: HTMLCanvasElement[] = [];
  const joins = new Map<number, Join>();
  let mended = false;
  /** Scraps are sliding into place by themselves: leave them alone until they stop. */
  let moving = false;
  let top = 1;

  // ---------- Drawing ----------

  /** Canvas pixels for each CSS pixel. */
  const density = () => Math.min(2, window.devicePixelRatio || 1);
  const pc = (share: number) => `${(share * 100).toFixed(3)}%`;

  /** The whole sheet, drawn the way the page draws it: paper, coat, brushwork and toned picture. */
  const drawSheet = () => {
    const box = home.getBoundingClientRect();
    const k = density();
    const within = (el: Element) => {
      const r = el.getBoundingClientRect();
      return { x: (r.left - box.left) * k, y: (r.top - box.top) * k, w: r.width * k, h: r.height * k };
    };
    const canvas = canvasOf(box.width * k, box.height * k);
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('no canvas');
    ctx.fillStyle = getComputedStyle(whole).backgroundColor;
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    const ramp = getComputedStyle(picture).filter.includes('cy-blue') ? BLUEPRINT_RAMP : PRINT_RAMP;
    if (!tones.has(ramp)) tones.set(ramp, toned(picture, ramp));
    const area = within(coat);
    const neg = within(picture);
    const layer = canvasOf(area.w, area.h);
    const l = layer.getContext('2d');
    if (!l) throw new Error('no canvas');
    l.fillStyle = getComputedStyle(coat).backgroundColor; // clear at night: the picture has no border then
    l.fillRect(0, 0, layer.width, layer.height);
    l.imageSmoothingQuality = 'high';
    l.drawImage(tones.get(ramp)!, neg.x - area.x, neg.y - area.y, neg.w, neg.h);
    l.globalCompositeOperation = 'destination-in';
    l.drawImage(mask, 0, 0, layer.width, layer.height);
    ctx.drawImage(layer, area.x, area.y);
    return canvas;
  };

  const trace = (ctx: CanvasRenderingContext2D, pts: Pt[]) => {
    ctx.beginPath();
    pts.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
  };

  /** The box a run of points fills, with a little room around it, in the sheet's units. */
  const boxOf = (pts: Pt[], room: number) => {
    const xs = pts.map(([x]) => x);
    const ys = pts.map(([, y]) => y);
    const x = Math.max(-room, Math.min(...xs) - room);
    const y = Math.max(-room, Math.min(...ys) - room);
    return { x, y, w: Math.min(torn.w + room, Math.max(...xs) + room) - x, h: Math.min(torn.h + room, Math.max(...ys) + room) - y };
  };

  /** Size a canvas to cover a box on the sheet, and return a context that draws in the sheet's units. */
  const fit = (canvas: HTMLCanvasElement, box: { x: number; y: number; w: number; h: number }) => {
    const scale = sheet.width / UNIT;
    canvas.width = Math.max(1, Math.ceil(box.w * scale));
    canvas.height = Math.max(1, Math.ceil(box.h * scale));
    canvas.style.left = pc(box.x / torn.w);
    canvas.style.top = pc(box.y / torn.h);
    canvas.style.width = pc(canvas.width / scale / torn.w);
    canvas.style.height = pc(canvas.height / scale / torn.h);
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('no canvas');
    ctx.setTransform(scale, 0, 0, scale, -box.x * scale, -box.y * scale);
    return { ctx, scale };
  };

  /** One scrap: its paper, and the printed face where the tear left it. */
  const cut = (id: number) => {
    const { paper, face } = torn.scraps[id];
    const box = boxOf(paper, 1);
    const { ctx, scale } = fit(pieces[id], box);
    trace(ctx, paper);
    ctx.fillStyle = getComputedStyle(whole).backgroundColor;
    ctx.fill();
    trace(ctx, face);
    ctx.clip();
    ctx.setTransform(1, 0, 0, 1, -box.x * scale, -box.y * scale);
    ctx.drawImage(sheet, 0, 0);
  };

  const lengthOf = (pts: Pt[]) => pts.slice(1).reduce((sum, [x, y], i) => sum + Math.hypot(x - pts[i][0], y - pts[i][1]), 0);

  /** One join, drawn as far along as it has got. */
  const seal = (index: number) => {
    const join = joins.get(index);
    if (!join) return;
    const { line } = torn.seams[index];
    const unit = UNIT / home.offsetWidth; // one CSS pixel in the sheet's units
    const { ctx } = fit(join.el, boxOf(line, BED * unit));
    const length = lengthOf(line);
    ctx.strokeStyle = getComputedStyle(join.el).color;
    ctx.lineJoin = 'round';
    ctx.setLineDash([length * join.drawn, length]);
    trace(ctx, line);
    ctx.globalAlpha = 0.32;
    ctx.lineWidth = BED * unit;
    ctx.stroke();
    ctx.globalAlpha = 1;
    ctx.lineWidth = LINE * unit;
    ctx.stroke();
  };

  /**
   * The shadow under a clump. It is drawn once, not left to a CSS filter: a filter
   * has to be worked out again by the browser as the scraps move, and that is slow.
   */
  const shade = (clump: Clump) => {
    const k = sheet.width / home.offsetWidth; // canvas pixels for each CSS pixel
    const outlines = clump.members.map((id) => torn.scraps[id].paper);
    const { ctx } = fit(clump.shadow, boxOf(outlines.flat(), (30 * UNIT) / home.offsetWidth));
    const all = () => {
      ctx.beginPath();
      for (const pts of outlines) {
        pts.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
        ctx.closePath();
      }
    };
    // Two shadows: a tight one where the paper touches the page, a soft one further out.
    const colours = getComputedStyle(clump.shadow);
    for (const [colour, drop, blur] of [[colours.color, 1, 1.2], [colours.borderTopColor, 5, 16]] as const) {
      ctx.shadowColor = colour;
      ctx.shadowOffsetY = drop * k;
      ctx.shadowBlur = blur * k;
      all();
      ctx.fill();
    }
    // Keep only what falls outside the paper.
    ctx.shadowColor = 'transparent';
    ctx.globalCompositeOperation = 'destination-out';
    all();
    ctx.fill();
  };

  /** Draw everything again: after the sheet changes size, or the page changes between day and night. */
  const redraw = () => {
    sheet = drawSheet();
    pieces.forEach((_, id) => cut(id));
    clumps.forEach(shade);
    joins.forEach((_, index) => seal(index));
  };

  const place = (clump: Clump) => {
    clump.el.style.translate = `${(clump.x * 100).toFixed(3)}% ${(clump.y * 100).toFixed(3)}%`;
    clump.el.style.rotate = `${clump.turn.toFixed(2)}deg`;
  };

  const make = (id: number): Clump => {
    const [cx, cy] = torn.scraps[id].centre;
    const el = document.createElement('div');
    el.className = 'mend__clump';
    el.style.transformOrigin = `${pc(cx / torn.w)} ${pc(cy / torn.h)}`;
    const shadow = document.createElement('canvas');
    shadow.className = 'mend__shadow';
    const piece = document.createElement('canvas');
    piece.className = 'mend__scrap';
    pieces[id] = piece;
    el.append(shadow, piece);
    return { el, shadow, members: [id], x: 0, y: 0, turn: 0, z: 0 };
  };

  /** Draw in the joins between scraps that are now part of the same clump. */
  const sew = (clump: Clump) => {
    torn.seams.forEach((seam, index) => {
      if (joins.has(index) || owner[seam.a] !== clump || owner[seam.b] !== clump) return;
      const el = document.createElement('canvas');
      el.className = 'mend__seam';
      clump.el.append(el);
      const join: Join = { el, drawn: still.matches ? 1 : 0 };
      joins.set(index, join);
      seal(index);
      if (join.drawn === 1) return;
      const began = performance.now();
      const step = (now: number) => {
        if (joins.get(index) !== join) return; // the print was torn again meanwhile
        const t = Math.min(1, (now - began) / 900);
        join.drawn = 1 - (1 - t) ** 3;
        seal(index);
        if (t < 1) requestAnimationFrame(step);
      };
      requestAnimationFrame(step);
    });
  };

  // ---------- Where things are ----------

  const size = () => ({ w: home.offsetWidth, h: home.offsetHeight });
  /** How close two scraps must be brought before they join, in pixels. */
  const reach = () => Math.max(16, size().w * 0.034);
  const apart = (a: Clump, b: Clump) => {
    const { w, h } = size();
    return Math.hypot((a.x - b.x) * w, (a.y - b.y) * h);
  };

  /** The clumps this one shares a tear with, nearest first. */
  const neighbours = (clump: Clump) => {
    const found = new Set<Clump>();
    for (const { a, b } of torn.seams) {
      if (owner[a] === clump && owner[b] !== clump) found.add(owner[b]);
      if (owner[b] === clump && owner[a] !== clump) found.add(owner[a]);
    }
    return [...found].sort((p, q) => apart(clump, p) - apart(clump, q));
  };

  /** Keep a clump on the table: the sheet's own space and the margin around it. */
  const keepIn = (clump: Clump) => {
    const { w, h } = size();
    const spill = (table.offsetWidth - w) / 2;
    const all = clump.members.flatMap((id) => torn.scraps[id].paper);
    const xs = all.map(([x]) => x / torn.w);
    const ys = all.map(([, y]) => y / torn.h);
    clump.x = Math.min(1 + spill / w - Math.max(...xs), Math.max(-spill / w - Math.min(...xs), clump.x));
    clump.y = Math.min(1 + spill / h - Math.max(...ys), Math.max(-spill / h - Math.min(...ys), clump.y));
  };

  /** The clump under a pointer, if any. A scrap's canvas is a box, so its outline has to be tested. */
  const under = (event: PointerEvent) => {
    const box = home.getBoundingClientRect();
    const scale = UNIT / box.width;
    for (const clump of [...clumps].sort((a, b) => b.z - a.z)) {
      let x = (event.clientX - box.left - clump.x * box.width) * scale;
      let y = (event.clientY - box.top - clump.y * box.height) * scale;
      if (clump.turn) {
        // Undo the turn, about the middle of the scrap.
        const [cx, cy] = torn.scraps[clump.members[0]].centre;
        const angle = (-clump.turn * Math.PI) / 180;
        const dx = x - cx;
        const dy = y - cy;
        x = cx + dx * Math.cos(angle) - dy * Math.sin(angle);
        y = cy + dx * Math.sin(angle) + dy * Math.cos(angle);
      }
      if (clump.members.some((id) => inside(torn.scraps[id].paper, x, y))) return clump;
    }
    return null;
  };

  // ---------- Moving and joining ----------

  const raise = (clump: Clump) => {
    clump.z = ++top;
    clump.el.style.zIndex = String(clump.z);
  };

  const glide = (clump: Clump, ms: number) => {
    clump.el.classList.add('is-gliding');
    clump.el.style.setProperty('--glide', `${ms}ms`);
    place(clump);
    setTimeout(() => clump.el.classList.remove('is-gliding'), still.matches ? 0 : ms + 60);
  };

  /** Slide one clump to where another lies and make them one. Returns the one that is left. */
  const bring = async (mover: Clump, to: Clump) => {
    mover.x = to.x;
    mover.y = to.y;
    mover.turn = 0;
    to.turn = 0;
    raise(mover);
    glide(mover, 420);
    glide(to, 420);
    await wait(430);
    for (const id of mover.members) owner[id] = to;
    to.members.push(...mover.members);
    // The shadow at the bottom, then the scraps, then the joins over them.
    to.shadow.after(...mover.el.querySelectorAll('.mend__scrap'));
    to.el.append(...mover.el.querySelectorAll('.mend__seam'));
    mover.el.remove();
    clumps = clumps.filter((clump) => clump !== mover);
    shade(to);
    sew(to);
    return to;
  };

  const finish = async () => {
    const [last] = clumps;
    last.x = 0;
    last.y = 0;
    glide(last, 600);
    mended = true;
    figure.classList.add('is-whole');
    table.style.cursor = '';
    status.textContent = SAY.whole;
    button.textContent = ASK.whole;
    await wait(600);
  };

  /** After a join, anything else that now lies close enough comes in too. */
  const gather = async (clump: Clump) => {
    let kept = clump;
    for (;;) {
      const next = neighbours(kept).find((other) => apart(kept, other) < reach());
      if (!next) break;
      kept = await bring(next, kept);
    }
    if (clumps.length === 1) await finish();
  };

  /** A clump was let go: join it to a neighbour if one is close enough. */
  const settle = async (clump: Clump) => {
    const near = neighbours(clump).find((other) => apart(clump, other) < reach());
    if (!near) return;
    moving = true;
    await gather(await bring(clump, near));
    moving = false;
  };

  /** Put one clump back against its nearest neighbour, however far away that is. */
  const mendOne = async (clump: Clump) => {
    const [near] = neighbours(clump);
    if (near) await gather(await bring(clump, near));
  };

  const mendAll = async () => {
    moving = true;
    while (clumps.length > 1) {
      // Smallest first, so the picture grows around the largest part.
      const [next] = [...clumps].sort((a, b) => a.members.length - b.members.length);
      await mendOne(next);
      await wait(90);
    }
    moving = false;
  };

  // ---------- Tearing ----------

  /** Tear the print afresh. `pull` shows it coming apart; otherwise the scraps are simply there. */
  const lay = async (pull: boolean) => {
    moving = true;
    const { w, h } = size();
    torn = tear(Math.floor(Math.random() * 2 ** 31), w / h, narrow.matches ? 5 : 6);
    clumps.forEach((clump) => clump.el.remove());
    joins.clear();
    pieces = [];
    clumps = torn.scraps.map((_, id) => make(id));
    owner = [...clumps];
    mended = false;
    figure.classList.remove('is-whole');
    home.append(...clumps.map((clump) => clump.el));
    redraw();
    if (pull) {
      clumps.forEach(place);
      void home.offsetWidth; // the scraps start together, then move apart
    }
    clumps.forEach((clump, id) => {
      const [cx, cy] = torn.scraps[id].centre;
      clump.x = (cx / torn.w - 0.5) * SPREAD + (Math.random() - 0.5) * 0.022;
      clump.y = (cy / torn.h - 0.5) * SPREAD + (Math.random() - 0.5) * 0.022 * (w / h);
      clump.turn = (Math.random() < 0.5 ? -1 : 1) * (1 + Math.random() * 2.6);
      keepIn(clump);
      raise(clump);
      if (pull) glide(clump, 700);
      else place(clump);
    });
    status.textContent = SAY.torn;
    button.textContent = ASK.torn;
    figure.classList.add('is-torn');
    if (pull) await wait(700);
    moving = false;
  };

  // ---------- Dragging ----------

  let drag: { clump: Clump; pointer: number; fromX: number; fromY: number; x: number; y: number; far: number; slack: number } | null = null;

  table.addEventListener('pointerdown', (event) => {
    if (mended || moving || drag || event.button !== 0 || !event.isPrimary) return;
    const clump = under(event);
    if (!clump) return;
    // A finger wanders more than a mouse before it means to drag.
    const slack = event.pointerType === 'mouse' ? 4 : 8;
    drag = { clump, pointer: event.pointerId, fromX: event.clientX, fromY: event.clientY, x: clump.x, y: clump.y, far: 0, slack };
    table.setPointerCapture(event.pointerId);
    clump.el.classList.add('is-held');
    table.style.cursor = 'grabbing';
    raise(clump);
    event.preventDefault();
  });

  table.addEventListener('pointermove', (event) => {
    if (!drag) {
      if (!mended && event.pointerType === 'mouse') table.style.cursor = under(event) ? 'grab' : '';
      return;
    }
    if (event.pointerId !== drag.pointer) return;
    const { w, h } = size();
    const dx = event.clientX - drag.fromX;
    const dy = event.clientY - drag.fromY;
    drag.far = Math.max(drag.far, Math.hypot(dx, dy));
    if (drag.far < drag.slack) return; // a press, not a drag yet
    drag.clump.x = drag.x + dx / w;
    drag.clump.y = drag.y + dy / h;
    drag.clump.turn = 0; // picked up, a scrap is held straight
    keepIn(drag.clump);
    place(drag.clump);
  });

  const drop = (event: PointerEvent) => {
    if (!drag || event.pointerId !== drag.pointer) return;
    const { clump, far, slack } = drag;
    drag = null;
    clump.el.classList.remove('is-held');
    table.style.cursor = '';
    if (event.type === 'pointercancel') return;
    // A press without a drag puts that piece back by itself.
    if (far < slack) {
      moving = true;
      void mendOne(clump).then(() => { moving = false; });
    } else {
      void settle(clump);
    }
  };
  table.addEventListener('pointerup', drop);
  table.addEventListener('pointercancel', drop);

  button.addEventListener('click', () => {
    if (moving || drag) return;
    void (mended ? lay(true) : mendAll());
  });

  // ---------- Keeping up with the page ----------

  // The scraps are pictures of the sheet, so they are taken again when the sheet changes
  // size, and when the page changes between sun print and blueprint.
  let width = home.offsetWidth;
  let due = 0;
  const later = () => {
    clearTimeout(due);
    due = window.setTimeout(() => {
      width = home.offsetWidth;
      redraw();
    }, 120);
  };
  new ResizeObserver(() => {
    if (Math.abs(home.offsetWidth - width) >= 1) later();
  }).observe(home);
  new MutationObserver(later).observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
  matchMedia('(prefers-color-scheme: dark)').addEventListener('change', later);

  actions.hidden = false;
  status.hidden = false;
  await lay(false);
};

const figure = document.querySelector<HTMLElement>('.mend');
// If the scraps cannot be made, show the print whole.
if (figure) start(figure).catch(() => figure.classList.add('is-plain'));
