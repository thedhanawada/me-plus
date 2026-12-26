// The two tone curves that turn a photograph into a cyanotype.
//
// Each is six colours, from the darkest part of a picture to the lightest. The
// same numbers feed the SVG filters every toned image uses (components/Tones.astro)
// and the shader that exposes the sheet on the home page (scripts/exposure.ts), so
// the two always agree.
export type Ramp = readonly (readonly [number, number, number])[];

/** Sun print: Prussian blue shadows, highlights the colour of the paper. */
export const PRINT_RAMP: Ramp = [
  [0.02, 0.102, 0.204],
  [0.035, 0.173, 0.322],
  [0.071, 0.29, 0.486],
  [0.227, 0.471, 0.659],
  [0.588, 0.745, 0.843],
  [0.953, 0.933, 0.882],
];

/** Blueprint: shadows are the page itself, highlights come up almost white. */
export const BLUEPRINT_RAMP: Ramp = [
  [0.039, 0.173, 0.314],
  [0.051, 0.224, 0.392],
  [0.118, 0.349, 0.529],
  [0.349, 0.569, 0.729],
  [0.741, 0.851, 0.902],
  [0.945, 0.965, 0.953],
];

/** One channel of a ramp as an feComponentTransfer table. */
export const table = (ramp: Ramp, channel: 0 | 1 | 2) => ramp.map((stop) => stop[channel]).join(' ');
