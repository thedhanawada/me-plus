import type { Photo } from '../data/photos';

// Build-time only. Photographs live on Cloudinary; without a cloud name the pages say so.
export const cloud: string | undefined =
  import.meta.env.VITE_CLOUDINARY_CLOUD_NAME ?? process.env.VITE_CLOUDINARY_CLOUD_NAME;

/** Everything before the photo id, with the width left as a `{w}` placeholder for the browser to fill in. */
export const photoBase = `https://res.cloudinary.com/${cloud}/image/upload/w_{w},q_auto,f_auto/`;

export const photoUrl = (photo: Pick<Photo, 'id'>, width: number) =>
  photoBase.replace('{w}', String(width)) + photo.id;

/** Candidate widths for the browser to choose from, never wider than the original. */
export const photoSrcset = (photo: Photo, widths: number[]) => {
  const fitting = widths.filter((w) => w <= photo.width);
  return (fitting.length ? fitting : [photo.width]).map((w) => `${photoUrl(photo, w)} ${w}w`).join(', ');
};

// The hand-coated sheets in public/brush (see scripts/make-brushes.mjs).
const BRUSHES = { portrait: ['p1', 'p2', 'p3', 'p4'], landscape: ['l1', 'l2', 'l3'], square: ['s1', 's2'] };

export const shapeOf = (photo: Pick<Photo, 'width' | 'height'>) => {
  const ratio = photo.width / photo.height;
  return ratio < 0.9 ? 'portrait' : ratio > 1.15 ? 'landscape' : 'square';
};

/** Which coated sheet a print wears: chosen by its shape, varied by its position in a list. */
export const brushFor = (photo: Pick<Photo, 'width' | 'height'>, index = 0) => {
  const set = BRUSHES[shapeOf(photo)];
  return `/brush/${set[index % set.length]}.webp`;
};

/** Every sheet of each shape, for the page that coats its own. */
export const brushSets = Object.fromEntries(
  Object.entries(BRUSHES).map(([shape, names]) => [shape, names.map((name) => `/brush/${name}.webp`)]),
);
