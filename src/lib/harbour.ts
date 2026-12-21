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
  const phase = t * 2.15;
  ctx.translate(100 + 8 * sin(t * .88), 213 + 5.2 * sin(phase) + 1.4 * sin(3 * t));
  ctx.rotate(.041 * cos(phase) + .012 * sin(2.8 * t));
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
    const phase = i * 3.71 + t * (2.4 + depth);
    const y = 558 + depth * 164 + (1 + depth * 3) * sin(phase);
    const strength = (sin(phase) + cos(x * .04 - t * 2.2) + 2) / 4;
    if (strength < .38 || (x > 1070 && x < 1250 && y < 635)) continue;
    ctx.globalAlpha = strength ** 3 * (reflection ? 1 : .78);
    ctx.strokeStyle = reflection ? (night ? '#ffe9a9' : '#fff5d2') : '#cde5ed';
    ctx.lineWidth = 1.1 + depth * 3.1;
    const width = (6 + depth * 32) * strength;
    const left = x + 22 * cos(phase);
    ctx.beginPath();
    ctx.moveTo(left, y);
    ctx.quadraticCurveTo(left + width * .5, y - depth * 4, left + width, y + sin(phase));
    ctx.stroke();
  }
  ctx.globalAlpha = 1;
}

// A double-ended harbour ferry passes behind the yacht. The wake widens
// with distance from the stern, then breaks into separate streaks of foam.
function ferry(ctx: CanvasRenderingContext2D, t: number, night: boolean) {
  const x = 2350 - ((t * 68 + 740) % 2330);
  ctx.save();
  ctx.globalAlpha = Math.max(0, Math.min(1, (x - 160) / 160));
  ctx.translate(x, 584 + 1.4 * sin(t * 3));
  ctx.strokeStyle = night ? '#efca8c99' : '#fff7dbcc';
  for (let i = 0; i < 42; i++) {
    const d = (i * 29 + t * 84) % 190;
    ctx.lineWidth = 2.4 - d / 100;
    const y = (i % 2 ? 1 : -1) * d * .05 + 2 * sin(i);
    ctx.beginPath();
    ctx.moveTo(34 + d, y);
    ctx.lineTo(46 + d, y - 1);
    ctx.stroke();
  }
  ctx.rotate(.018 * cos(t * 3));
  ctx.fillStyle = '#102b38';
  ctx.fillRect(-1, -48, 2, 20);
  ctx.fillRect(-4, -38, 9, 10);
  ctx.fillStyle = night ? '#9f6731' : '#d98728';
  ctx.fillRect(-26, -31, 52, 14);
  ctx.fillStyle = night ? '#e6c798' : '#fff1ce';
  ctx.fillRect(-43, -19, 86, 13);
  ctx.fillStyle = '#16413e';
  ctx.fillRect(-30, -33, 60, 3);
  ctx.fillRect(-45, -21, 90, 3);
  ctx.fill(new Path2D('M-57 -10 L57 -10 45 0 -43 0Z'));
  ctx.fillStyle = night ? '#ffda88' : '#172d42';
  for (let j = -5; j <= 5; j++) {
    ctx.fillRect(j * 7 - 2, -16, 5, 5);
    if (Math.abs(j) <= 3) ctx.fillRect(j * 7 - 2, -28, 5, 6);
  }
  ctx.restore();
}

// Moving contour lines along the foreground wave crests.
function swells(ctx: CanvasRenderingContext2D, t: number, night: boolean) {
  ctx.save();
  for (let i = 0; i < 32; i++) {
    const x = 410 + (i * 257 + t * 33) % 1840;
    const y = 650 + (i * 41 % 80);
    const phase = x * .024 - 2.3 * t + i;
    ctx.globalAlpha = .36 * (1 + sin(i + 1.6 * t));
    ctx.strokeStyle = night ? '#ffdba0' : '#fff3d6';
    ctx.lineWidth = 1 + i % 3;
    ctx.beginPath();
    for (let j = 0; j < 104; j += 4) {
      ctx.lineTo(x + j, y + 8 * sin(phase + j * .026) + 2 * sin(j * .11 + t));
    }
    ctx.stroke();
  }
  ctx.restore();
}

function sky(ctx: CanvasRenderingContext2D, t: number, night: boolean) {
  if (night) {
    const flight = (t + 8) % 12;
    if (flight < 1.5) {
      ctx.save();
      ctx.globalAlpha = sin(PI * flight / 1.5);
      ctx.translate(1550 - flight * 330, 76 + flight * 95);
      const trail = ctx.createLinearGradient(0, 0, 145, -42);
      trail.addColorStop(0, '#fff6ce');
      trail.addColorStop(1, '#fff6ce00');
      ctx.fillStyle = trail;
      ctx.fill(new Path2D('M0 -2L145 -42L0 2Z'));
      ctx.restore();
    }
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
    const a = t * .27 + i * .25;
    const flap = Math.max(0, sin(t * 1.6 + i)) * sin(7 * t + i);
    ctx.save();
    ctx.translate(1280 + 345 * sin(a), 178 + 47 * cos(a) + 24 * i + 13 * sin(t + i));
    ctx.rotate(.32 * sin(a) + .12 * sin(t));
    const size = .93 + .17 * i;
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
  let paused = false;
  try { paused = localStorage.getItem('harbour-paused') === 'yes'; } catch { /* session only */ }
  let visible = false;
  let frame = 0;
  let previous = 0;
  let elapsed = 0;
  let night = false;
  let image: HTMLImageElement;
  let sprite: HTMLCanvasElement | undefined;

  const ripples: { x: number; y: number; start: number }[] = [];
  canvas.addEventListener('click', event => {
    if (paused) return;
    const rect = canvas.getBoundingClientRect();
    const x = (event.clientX - rect.left) * canvas.width / rect.width;
    const y = (event.clientY - rect.top) * canvas.height / rect.height;
    if (y < 562 || x < 150 + (y - 562) * 1.75) return;
    if (ripples.length >= 8) ripples.shift();
    ripples.push({ x, y, start: elapsed });
  });

  function tick(now: number) {
    frame = requestAnimationFrame(tick);
    if (!ctx || !sprite || now - previous < 32) return;
    const speed = reduced.matches ? .22 : 1;
    elapsed += Math.min(now - previous, 80) * speed / 1000;
    previous = now;
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    water(ctx, elapsed, night);
    if (ripples.length) {
      ctx.save();
      ctx.beginPath();
      ctx.rect(0, 553, canvas.width, 171);
      ctx.clip();
      ctx.strokeStyle = night ? '#ffe0a4' : '#fff9e9';
      for (let i = ripples.length - 1; i >= 0; i--) {
        const {x, y, start} = ripples[i];
        const age = elapsed - start;
        if (age > 1.8) { ripples.splice(i, 1); continue; }
        for (let j = 0; j < 4; j++) {
          const radius = (age - j * .13) * 110;
          if (radius <= 0) continue;
          ctx.lineWidth = 3.5 - j * .6;
          ctx.globalAlpha = (1 - age / 1.8) ** 2;
          ctx.beginPath();
          ctx.ellipse(x, y, radius, radius * .22, 0, 0, 2 * PI);
          ctx.stroke();
        }
      }
      ctx.restore();
    }
    ferry(ctx, elapsed, night);
    drawBoat(ctx, image, sprite, elapsed);
    swells(ctx, elapsed, night);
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

  button.addEventListener('click', () => {
    paused = !paused;
    try { localStorage.setItem('harbour-paused', paused ? 'yes' : 'no'); } catch { /* session only */ }
    sync();
  });
  document.addEventListener('visibilitychange', sync);
  new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting;
    sync();
  }).observe(canvas);
  new MutationObserver(loadPrint).observe(root, { attributes: true, attributeFilter: ['class'] });
  loadPrint();
}
