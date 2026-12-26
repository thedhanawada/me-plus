// Runs on every page: the theme, the keyboard shortcuts, and prints that develop
// as they come into view.
import { NAV } from '../lib/ui';

const root = document.documentElement;
// Tells the inline script in the layout that the page's scripts did arrive.
root.classList.add('ready');

// ---------- Sun print or blueprint ----------

const PAPER = { light: '#f2ede0', dark: '#0a2c50' };
const system = matchMedia('(prefers-color-scheme: dark)');
const isDark = () => (root.dataset.theme ? root.dataset.theme === 'dark' : system.matches);

// The browser's own chrome follows the system by default; follow the reader once they choose.
const tintChrome = () => {
  if (!root.dataset.theme) return;
  const colour = PAPER[isDark() ? 'dark' : 'light'];
  document.querySelectorAll('meta[name="theme-color"]').forEach((meta) => meta.setAttribute('content', colour));
};

// Anything drawn by script (the sheet on the home page) repaints when it hears this.
const announce = () => document.dispatchEvent(new CustomEvent('themechange'));

const toggleTheme = () => {
  const next = isDark() ? 'light' : 'dark';
  root.dataset.theme = next;
  try { localStorage.setItem('theme', next); } catch { /* private mode */ }
  tintChrome();
  announce();
};

tintChrome();
system.addEventListener('change', announce);
document.querySelectorAll('[data-theme-toggle]').forEach((button) => button.addEventListener('click', toggleTheme));

// ---------- The navigation sheet on a narrow screen ----------

// It is a popover the browser opens and closes on its own. If the window grows wide
// while it is open, put it back in the masthead.
const menu = document.getElementById('site-nav');
if (menu && 'hidePopover' in menu) {
  matchMedia('(min-width: 54rem)').addEventListener('change', (wide) => {
    if (wide.matches && menu.matches(':popover-open')) menu.hidePopover();
  });
}

// ---------- Keyboard shortcuts ----------

const PAGES = ['/', ...NAV.map((item) => item.href)];
const shortcuts = document.getElementById('shortcuts') as HTMLDialogElement | null;
const enabled = document.getElementById('shortcuts-enabled') as HTMLInputElement | null;

if (enabled) {
  try { enabled.checked = localStorage.getItem('shortcuts') !== 'off'; } catch { /* private mode */ }
  enabled.addEventListener('change', () => {
    try { localStorage.setItem('shortcuts', enabled.checked ? 'on' : 'off'); } catch { /* private mode */ }
  });
}
document.getElementById('shortcuts-toggle')?.addEventListener('click', () => shortcuts?.showModal());

document.addEventListener('keydown', (event) => {
  if (event.metaKey || event.ctrlKey || event.altKey || !enabled?.checked) return;
  const target = event.target as HTMLElement;
  if (target instanceof HTMLInputElement || target instanceof HTMLTextAreaElement || target.isContentEditable) return;
  if (document.querySelector('dialog[open]')) return; // the shortcuts list itself, or the photograph viewer

  const n = Number(event.key);
  if (n >= 1 && n <= PAGES.length) {
    if (location.pathname !== PAGES[n - 1]) location.href = PAGES[n - 1];
  } else if (event.key === 't') {
    toggleTheme();
  } else if (event.key === '?') {
    event.preventDefault();
    shortcuts?.showModal();
  }
});

// ---------- Prints develop as they come into view ----------

const prints = [...document.querySelectorAll<HTMLElement>('.print[data-develop]')];
const still = matchMedia('(prefers-reduced-motion: reduce)').matches;

// A print develops once its photograph has arrived. If the photograph never does,
// it still develops, so the reader gets the description instead of a blank sheet.
const develop = (print: HTMLElement, wait = 0) => {
  const img = print.querySelector('img');
  const go = () => {
    print.style.setProperty('--wait', `${wait}ms`);
    print.classList.add('is-developed');
  };
  if (!img || (img.complete && img.naturalWidth > 0)) return go();
  img.addEventListener('load', go, { once: true });
  img.addEventListener('error', go, { once: true });
};

if (still || !('IntersectionObserver' in window)) {
  prints.forEach((print) => print.classList.add('is-developed'));
} else {
  const seen = new IntersectionObserver(
    (entries) => {
      let order = 0;
      for (const entry of entries) {
        if (!entry.isIntersecting) continue;
        seen.unobserve(entry.target);
        develop(entry.target as HTMLElement, order++ * 110);
      }
    },
    { rootMargin: '0px 0px -6% 0px', threshold: 0.12 },
  );
  prints.forEach((print) => seen.observe(print));
}
