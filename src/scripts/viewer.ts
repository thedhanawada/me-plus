// The photographs page: open a print and see the photograph it was taken from.
//
// The viewer first shows the blue print (the small image already on the page, so
// there is nothing to wait for) and loads the full photograph underneath. When
// that arrives the blue clears and the photograph is left as it was taken.

const viewer = document.getElementById('viewer') as HTMLDialogElement | null;
const tiles = [...document.querySelectorAll<HTMLAnchorElement>('.wall a')];

if (viewer && tiles.length && typeof viewer.showModal === 'function') {
  const frame = viewer.querySelector<HTMLElement>('.viewer__frame')!;
  const taken = viewer.querySelector<HTMLImageElement>('.viewer__taken')!;
  const printed = viewer.querySelector<HTMLImageElement>('.viewer__printed')!;
  const caption = viewer.querySelector<HTMLElement>('[data-caption]')!;
  const count = viewer.querySelector<HTMLElement>('[data-count]')!;

  let current = 0;
  let opener: HTMLAnchorElement | undefined;
  let turn = 0; // ignores a photograph that arrives after the reader has moved on

  const thumb = (tile: HTMLAnchorElement) => tile.querySelector<HTMLImageElement>('.print__neg');
  const preload = (i: number) => { new Image().src = tiles[(i + tiles.length) % tiles.length].href; };

  const show = (i: number) => {
    current = (i + tiles.length) % tiles.length;
    const tile = tiles[current];
    const small = thumb(tile);
    const alt = small?.alt ?? '';
    const mine = ++turn;

    frame.style.setProperty('--ar', tile.dataset.ar ?? '1');
    frame.classList.remove('has-arrived', 'is-clear');
    printed.src = small?.currentSrc || small?.src || tile.href;
    taken.alt = alt;
    taken.src = tile.href;
    caption.textContent = alt;
    count.textContent = `Photograph ${current + 1} of ${tiles.length}`;

    const clear = () => {
      if (mine !== turn) return;
      frame.classList.add('has-arrived');
      // Two frames, so the print is on screen before it starts to clear.
      requestAnimationFrame(() => requestAnimationFrame(() => { if (mine === turn) frame.classList.add('is-clear'); }));
    };
    taken.decode().then(clear, () => {
      if (mine !== turn) return;
      if (taken.complete && taken.naturalWidth > 0) clear();
      else caption.textContent = `This photograph could not load. ${alt}`;
    });

    preload(current + 1);
    preload(current - 1);
  };

  tiles.forEach((tile, i) => {
    tile.addEventListener('click', (event) => {
      if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return; // let it open in a tab
      event.preventDefault();
      opener = tile;
      show(i);
      document.body.style.overflow = 'hidden';
      viewer.showModal();
    });

    // The plain photograph, laid over the print for a pointer to uncover (see .print__taken).
    // It is added a moment before it is needed so that it fades in instead of appearing.
    const small = thumb(tile);
    const lay = () => {
      if (!small || tile.querySelector('.print__taken')) return;
      const plain = new Image();
      plain.className = 'print__taken';
      plain.alt = '';
      plain.src = small.currentSrc || small.src;
      plain.style.opacity = '0';
      small.after(plain);
      plain.decode().catch(() => {}).then(() => requestAnimationFrame(() => plain.style.removeProperty('opacity')));
    };
    tile.addEventListener('pointerenter', lay, { once: true });
    tile.addEventListener('focus', lay, { once: true });
  });

  viewer.addEventListener('close', () => {
    document.body.style.overflow = '';
    turn++;
    opener?.focus();
  });

  viewer.querySelector('[data-close]')!.addEventListener('click', () => viewer.close());
  viewer.querySelector('[data-prev]')!.addEventListener('click', () => show(current - 1));
  viewer.querySelector('[data-next]')!.addEventListener('click', () => show(current + 1));

  // The paper around the photograph closes it.
  viewer.querySelector('.viewer__stage')!.addEventListener('click', (event) => {
    if (!(event.target as HTMLElement).closest('.viewer__frame')) viewer.close();
  });

  viewer.addEventListener('keydown', (event) => {
    if (event.key === 'ArrowLeft') { event.preventDefault(); show(current - 1); }
    if (event.key === 'ArrowRight') { event.preventDefault(); show(current + 1); }
  });

  // Swipe left or right on a touch screen.
  let startX = 0;
  let startY = 0;
  viewer.addEventListener('touchstart', (event) => {
    startX = event.touches[0].clientX;
    startY = event.touches[0].clientY;
  }, { passive: true });
  viewer.addEventListener('touchend', (event) => {
    const dx = event.changedTouches[0].clientX - startX;
    const dy = event.changedTouches[0].clientY - startY;
    if (Math.abs(dx) > 50 && Math.abs(dx) > Math.abs(dy)) show(current + (dx < 0 ? 1 : -1));
  });
}
