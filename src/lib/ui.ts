// Shared class for inline text links.
export const link = 'link';

// The site's pages, in the order they appear in the navigation.
// The number keys from 2 up follow the same order (1 is home).
// Notes is off the site for now. The essays are still in src/content/posts and src/data/posts.ts.
export const NAV = [
  { href: '/art', label: 'Photographs', section: 'photographs' },
  { href: '/projects', label: 'Projects', section: 'projects' },
  { href: '/about', label: 'About', section: 'about' },
  { href: '/after-hours', label: 'After hours', section: 'after-hours' },
] as const;

export type Section = 'home' | (typeof NAV)[number]['section'];

const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];

// "2022.02 - Present" → "Feb 2022 - present"
export const monthRange = (period: string) => {
  const month = (ym: string) => {
    const [y, m] = ym.split('.');
    return m ? `${MONTHS[Number(m) - 1].slice(0, 3)} ${y}` : y;
  };
  const [start, end] = period.split(/\s+-\s+/);
  return `${month(start)} - ${/present/i.test(end) ? 'present' : month(end)}`;
};

// "2026-02-15" → "15 February 2026"
export const longDate = (iso: string) => {
  const [y, m, d] = iso.split('-').map(Number);
  return `${d} ${MONTHS[m - 1]} ${y}`;
};
