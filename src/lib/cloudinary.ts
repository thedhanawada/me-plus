// Where the photographs live. Nothing here reads a setting, so the browser can use it too.
const HOST = 'https://res.cloudinary.com';

/** The address of one photograph, `width` pixels wide, in the named Cloudinary account. */
export const photoAddress = (cloud: string, id: string, width: number) =>
  `${HOST}/${cloud}/image/upload/w_${width},q_auto,f_auto/${id}`;
