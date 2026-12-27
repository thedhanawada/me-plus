// The artwork on the home page: the print that is torn and put back together.
//
// To use a different one, put a greyscale picture in public/prints at two widths
// and describe it here. Use a work that is free to reuse, and say where it is from.

export const artwork = {
  title: 'First Steps',
  artist: 'Jean-François Millet',
  made: 'around 1860',
  holder: 'Cleveland Museum of Art',
  /** The museum's own page for it. The museum shares the picture for any use (CC0). */
  href: 'https://clevelandart.org/art/1962.407',
  alt: 'A chalk drawing of a father kneeling in a garden with his arms held out to a small child. The mother bends over the child and holds it up as it takes a step.',
  width: 1280,
  height: 820,
  files: [
    { src: '/prints/first-steps-700.webp', width: 700 },
    { src: '/prints/first-steps-1280.webp', width: 1280 },
  ],
} as const;
