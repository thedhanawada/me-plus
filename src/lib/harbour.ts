// Coordinates use the original 2172 × 724 print. The static CSS print stays
// visible under the transparent canvas, including when scripts are disabled.
const { sin, cos, PI } = Math;
const boat = new Path2D(`M102 10 L105 10 L106 30 L116 64 L130 95 L175 190
  L184 191 L178 198 L165 216 L131 220 L62 224 L28 220 L19 209
  L25 193 L36 190 L36 187 L41 186 L102 27 Z
  M111 75 L127 121 L121 173 Z`);

// Replace just the area behind the boat with neighbouring strips of the
// skyline and sea. The gap between sails stays transparent.
function sailboat(image: HTMLImageElement) {
  const layer = document.createElement('canvas');
  layer.width = 200;
  layer.height = 240;
  const brush = layer.getContext('2d')!;
  brush.clip(boat, 'evenodd');
  brush.drawImage(image, 1064, 412, 200, 240, 0, 0, 200, 240);
  return layer;
}

function drawBoat(ctx: CanvasRenderingContext2D, image: HTMLImageElement, sprite: HTMLCanvasElement, t: number) {
  ctx.save();
  ctx.translate(1064, 412);
  ctx.save();
  ctx.clip(boat, 'evenodd');
  ctx.drawImage(image, 864, 412, 200, 240, 0, 0, 200, 240);
  ctx.restore();
  // Heave and roll share the main swell, with a slower cross-swell.
  const phase = t * 1.85;
  ctx.translate(100 + 4 * sin(t * .68), 213 + 3.6 * sin(phase) + 1.4 * sin(3 * t));
  ctx.rotate(.023 * cos(phase) + .008 * sin(2.8 * t));
  ctx.drawImage(sprite, -100, -213);
  ctx.restore();
}

function water(ctx: CanvasRenderingContext2D, t: number, night: boolean) {
  // Interference between two wave trains breaks the reflection into glints.
  ctx.lineCap = 'round';
  for (let i = 0; i < 460; i++) {
    const depth = (i * 137 % 461) / 461;
    const reflection = i < 190;
    const x = reflection ? 1780 + sin(i * 79) * (60 + depth * 135) :
      175 + depth * 285 + (i * 719 % 2011);
    const phase = i * 3.71 + t * (1.6 + depth);
    const y = 558 + depth * 164 + (1 + depth * 3) * sin(phase);
    const strength = (sin(phase) + cos(x * .04 - t * 2.2) + 2) / 4;
    if (strength < .38 || (x > 1070 && x < 1250 && y < 635)) continue;
    ctx.globalAlpha = strength ** 3 * (reflection ? .95 : .55);
    ctx.strokeStyle = reflection ? (night ? '#ffe9a9' : '#fff5d2') : '#cde5ed';
    ctx.lineWidth = .8 + depth * 2.3;
    const width = (6 + depth * 32) * strength;
    const left = x + 12 * cos(phase);
    ctx.beginPath();
    ctx.moveTo(left, y);
    ctx.quadraticCurveTo(left + width * .5, y - depth * 4, left + width, y + sin(phase));
    ctx.stroke();
  }
  ctx.globalAlpha = 1;
}

function sky(ctx: CanvasRenderingContext2D, t: number, night: boolean) {
  if (night) {
    ctx.fillStyle = '#fff2d0';
    for (let i = 0; i < 84; i++) {
      const x = 480 + (i * 733 % 1690);
      const y = 70 + (i * 157 % 195);
      if ((x < 870 && y > 90) || (x > 1610 && x < 1920 && y > 195)) continue;
      ctx.globalAlpha = .48 + .45 * sin(1.5 * t + i);
      ctx.beginPath();
      ctx.arc(x, y, .6 + (i % 4) * .32, 0, 2 * PI);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  }
  // Three small gulls bank and glide at different distances.
  ctx.strokeStyle = night ? '#ffedc3' : '#17334c';
  for (let i = 0; i < 3; i++) {
    const a = t * .16 + i * .24;
    const flap = Math.max(0, sin(t * 1.6 + i)) * sin(7 * t + i);
    ctx.save();
    ctx.translate(1270 + 305 * sin(a), 195 + 33 * cos(a) + 24 * i + 7 * sin(t + i));
    ctx.rotate(.32 * sin(a) + .12 * sin(t));
    const size = .64 + .14 * i;
    ctx.scale(size, size);
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.moveTo(-18, -5 + 10 * flap);
    ctx.quadraticCurveTo(-8, -8 + 3 * flap, 0, 0);
    ctx.quadraticCurveTo(8, -8 + 3 * flap, 18, -5 + 10 * flap);
    ctx.stroke();
    ctx.restore();
  }
}

export function animateHarbour(canvas: HTMLCanvasElement, button: HTMLButtonElement) {
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const root = document.documentElement;
  let paused = reduced.matches;
  let visible = false;
  let frame = 0;
  let previous = 0;
  let elapsed = 0;
  let night = false;
  let image: HTMLImageElement;
  let sprite: HTMLCanvasElement | undefined;

  function tick(now: number) {
    frame = requestAnimationFrame(tick);
    if (!ctx || !sprite || now - previous < 40) return;
    elapsed += Math.min(now - previous, 80) / 1000;
    previous = now;
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    drawBoat(ctx, image, sprite, elapsed);
    water(ctx, elapsed, night);
    sky(ctx, elapsed, night);
  }

  function sync() {
    cancelAnimationFrame(frame);
    button.hidden = !sprite;
    button.classList.toggle('paused', paused);
    button.setAttribute('aria-label', paused ? 'Play harbour animation' : 'Pause harbour animation');
    if (visible && !document.hidden && !paused && sprite) frame = requestAnimationFrame(tick);
  }

  function loadPrint() {
    night = root.classList.contains('dark');
    sprite = undefined;
    ctx?.clearRect(0, 0, canvas.width, canvas.height);
    sync();
    const next = image = new Image();
    next.onload = () => {
      if (image !== next) return;
      sprite = sailboat(next);
      sync();
    };
    next.src = night ? '/sydney-night.webp' : '/sydney.webp';
  }

  button.addEventListener('click', () => { paused = !paused; sync(); });
  reduced.addEventListener('change', () => { paused = reduced.matches; sync(); });
  document.addEventListener('visibilitychange', sync);
  new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting;
    sync();
  }).observe(canvas);
  new MutationObserver(loadPrint).observe(root, { attributes: true, attributeFilter: ['class'] });
  loadPrint();
}
