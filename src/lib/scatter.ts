// Keep the link boxes still while the letters spring away from the pointer.
export function scatter(sheet: HTMLElement, control: HTMLButtonElement) {
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const letters = Array.from(sheet.querySelectorAll<HTMLElement>('.glyph'), (el, i) => ({
    el, x: 0, y: 0, dx: 0, dy: 0, vx: 0, vy: 0, phase: i * 2.4,
  }));
  let px = -1000, py = -1000, radius = 120, frame = 0, time = 0, last = 0;
  let paused = false, visible = true;
  try { paused = localStorage.getItem('type-paused') === 'yes'; } catch { /* Private mode */ }

  function measure() {
    const bounds = sheet.getBoundingClientRect();
    radius = Math.min(170, Math.max(82, bounds.width * .13));
    if (paused) return;
    for (const l of letters) l.el.style.transform = '';
    for (const l of letters) {
      const r = l.el.getBoundingClientRect();
      l.x = r.left - bounds.left + r.width / 2;
      l.y = r.top - bounds.top + r.height / 2;
    }
  }

  let settleAt = 0;
  function animate(now: number) {
    if (settleAt && now > settleAt) {
      settleAt = 0;
      sync();
      return;
    }
    const dt = Math.min(2, (now - last) / 16.67);
    last = now;
    time += dt / 60;
    const intensity = reduced.matches ? .12 : 1;
    for (const l of letters) {
      const x = l.x - px, y = l.y - py;
      const distance = Math.max(1, Math.hypot(x,y));
      const push = Math.max(0, 1 - distance / radius) ** 2 * radius * .56;
      const sway = radius * .018;
      const tx = intensity * (push * x / distance + sway * Math.cos(time + l.phase));
      const ty = intensity * (push * y / distance + sway * Math.sin(time * 1.6 + l.phase));
      const damping = .72 ** dt;
      l.vx = (l.vx + (tx - l.dx) * .093 * dt) * damping;
      l.vy = (l.vy + (ty - l.dy) * .093 * dt) * damping;
      l.dx += l.vx * dt;
      l.dy += l.vy * dt;
      l.el.style.transform = `translate(${l.dx}px,${l.dy}px) rotate(${l.dx * .46 + l.dy * .18}deg)`;
    }
    frame = requestAnimationFrame(animate);
  }

  function sync() {
    cancelAnimationFrame(frame);
    control.classList.toggle('paused', paused);
    control.textContent = paused ? 'Play motion' : 'Pause motion';
    if (!paused && visible && !document.hidden && (!document.querySelector('dialog[open]') || performance.now() < settleAt)) {
      frame = requestAnimationFrame(animate);
    }
  }

  function point(e: PointerEvent) {
    const bounds = sheet.getBoundingClientRect();
    px = e.clientX - bounds.left;
    py = e.clientY - bounds.top;
  }
  function release() { px = py = -1000; }
  sheet.addEventListener('pointermove', point);
  sheet.addEventListener('pointerdown', point);
  sheet.addEventListener('pointerleave', release);
  sheet.addEventListener('pointercancel', release);
  sheet.addEventListener('pointerup', e => { if (e.pointerType !== 'mouse') release(); });
  window.addEventListener('scroll', release, {passive: true});
  document.addEventListener('visibilitychange', sync);
  control.hidden = false;
  control.onclick = () => {
    paused = !paused;
    if (paused) {
      for (const l of letters) {
        l.el.style.transform = '';
        l.dx = l.dy = l.vx = l.vy = 0;
      }
    } else measure();
    try { localStorage.setItem('type-paused', paused ? 'yes' : 'no'); } catch { /* Private mode */ }
    sync();
  };
  document.querySelectorAll('dialog').forEach(dialog => new MutationObserver(sync).observe(dialog, {attributes:true, attributeFilter:['open']}));
  new ResizeObserver(measure).observe(sheet);
  new IntersectionObserver(([entry]) => { visible = entry.isIntersecting; sync(); }).observe(sheet);
  document.fonts.ready.then(measure);
  measure();
  if (!paused && !reduced.matches) {
    for (const l of letters) {
      l.dx = radius * Math.cos(l.phase) * .7;
      l.dy = radius * Math.sin(l.phase) * .7;
    }
  }
  sync();

  return function burst(link: HTMLElement) {
    release();
    if (paused || reduced.matches) return;
    settleAt = performance.now() + 500;
    for (const l of letters) {
      if (!link.contains(l.el)) continue;
      l.vx = radius * .25 * Math.sin(l.phase);
      l.vy = radius * .25 * Math.cos(l.phase);
    }
  };
}
