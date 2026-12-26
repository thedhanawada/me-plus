// The sheet on the home page: coated, exposed, washed and fixed while you watch.
//
// It is a cyanotype in miniature, and hurried. A brush lays the sensitiser down,
// light turns it wherever the negative lets light through, and water carries the
// rest away. Anything held over the sheet while it exposes leaves a pale shadow,
// and no coat or exposure is quite even, so no two prints come out the same.
//
// The page already holds the finished print as plain HTML and CSS. This file draws
// over it. Without WebGL, or for a reader who asks for less motion, the plain print
// stays and the only thing this file does is change the photograph.
import { photos } from '../data/photos';
import { photoAddress } from '../lib/cloudinary';
import { PRINT_RAMP, BLUEPRINT_RAMP } from '../lib/tones';

interface Sheet { id: string; w: number; h: number; alt: string }
type Phase = 'coating' | 'waiting' | 'exposing' | 'washing' | 'fixed' | 'lost';

const COAT_MS = 1500; // the brush crossing the sheet
const SETTLE_MS = 450; // a beat before the light
const EXPOSE_MS = 6400; // in the sun, give or take
const WASH_MS = 2300; // water running down the sheet
const DEEPEN_MS = 2600; // the blue darkening as it dries
const GRID = 80; // the light each part of the sheet has received is kept at this resolution
const WIDTHS = [480, 720, 960, 1280, 1600];

const SENSITISER = { day: [0.835, 0.827, 0.416], night: [0.875, 0.878, 0.478] };
const PAPER = { day: '#f2ede0', night: '#0a2c50' };
const PENCIL = { day: '#3d5670', night: '#b6cbde' };

const VERTEX = `
attribute vec2 corner;
varying vec2 uv;
void main() {
  uv = vec2(corner.x * .5 + .5, .5 - corner.y * .5);
  gl_Position = vec4(corner, 0., 1.);
}`;

const FRAGMENT = `
#ifdef GL_FRAGMENT_PRECISION_HIGH
precision highp float;
#else
precision mediump float;
#endif
varying vec2 uv;
uniform sampler2D photo, brush, dose;
uniform vec2 size;     // the sheet in CSS pixels
uniform float scale;   // device pixels per CSS pixel
uniform float coat, wash, deep, inset, edge, seed;
uniform vec4 shade;    // a shadow held over the sheet: x, y, radius in pixels, strength
uniform vec3 sens;
uniform vec3 t0, t1, t2, t3, t4, t5;

float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float noise(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  f = f * f * (3. - 2. * f);
  return mix(mix(hash(i), hash(i + vec2(1., 0.)), f.x), mix(hash(i + vec2(0., 1.)), hash(i + vec2(1., 1.)), f.x), f.y);
}

// The finished print: grey mapped onto six blues.
vec3 tone(float l) {
  float x = clamp(l, 0., 1.) * 5.;
  vec3 c = mix(t0, t1, clamp(x, 0., 1.));
  c = mix(c, t2, clamp(x - 1., 0., 1.));
  c = mix(c, t3, clamp(x - 2., 0., 1.));
  c = mix(c, t4, clamp(x - 3., 0., 1.));
  return mix(c, t5, clamp(x - 4., 0., 1.));
}

// Emulsion as it takes the light: yellow-green, olive, grey-green, slate.
vec3 turning(float c) {
  float x = clamp(c, 0., 1.) * 3.;
  vec3 col = mix(sens, vec3(.60, .66, .41), clamp(x, 0., 1.));
  col = mix(col, vec3(.37, .51, .51), clamp(x - 1., 0., 1.));
  return mix(col, vec3(.24, .35, .48), clamp(x - 2., 0., 1.));
}

void main() {
  // Where the brush has been. It crosses the sheet in bands, there and back.
  // The lower edge of a fresh stroke trails off in bristles until the next stroke covers it.
  float cover = texture2D(brush, uv).r;
  float y = (uv.y + (noise(vec2(uv.x * 4., seed * 3.)) - .5) * .028) * 6.;
  float row = floor(y);
  float along = mod(row, 2.) < 1. ? uv.x : 1. - uv.x;
  float path = (row + along) / 6. + (noise(vec2(uv.y * 90., seed)) - .5) * .035;
  path += smoothstep(.62, 1., fract(y)) * (.015 + .075 * noise(vec2(uv.x * 150., row * 7. + seed)));
  float reach = coat * 1.14;
  float a = cover * (1. - smoothstep(reach - .045, reach, path));

  // The negative lies inside the coat. Beyond its edge nothing holds the light back.
  vec2 n = (uv - inset) / (1. - 2. * inset);
  vec2 soft = 1.5 / (size * scale * (1. - 2. * inset));
  vec2 within = smoothstep(vec2(0.), soft, n) * smoothstep(vec2(0.), soft, 1. - n);
  float inside = within.x * within.y;
  float grey = dot(texture2D(photo, clamp(n, 0., 1.)).rgb, vec3(.2126, .7152, .0722));
  float l = mix(edge, grey, inside);

  // Light received so far, a little uneven because the coat is.
  float d = clamp(texture2D(dose, uv).r * (.92 + .16 * noise(uv * 2.7 + seed * 11.)), 0., 1.);

  vec3 before = turning(pow(d * (1. - l), .85) * 1.15);
  float kept = mix(1., l, smoothstep(0., 1., d));
  vec3 after = tone(kept + (1. - deep) * .17 * (1. - kept));

  // Water arrives from the top and takes the unexposed emulsion with it.
  float front = wash * 1.26 - .13 + .022 * sin(uv.x * 7. + seed * 9.) + .011 * sin(uv.x * 19. - seed * 5.);
  float rinsed = 1. - smoothstep(front - .05, front, uv.y);
  vec3 col = mix(before, after, rinsed);
  float lip = (1. - smoothstep(0., .016, abs(uv.y - front))) * step(.002, wash) * (1. - step(.998, wash));
  col += lip * .06;

  // A shadow held over the sheet while it exposes.
  float held = shade.w * (1. - smoothstep(shade.z * .3, shade.z * 1.1, length((uv - shade.xy) * size)));
  col *= 1. - .22 * held;

  gl_FragColor = vec4(col * a, a);
}`;

const clamp01 = (x: number) => Math.min(1, Math.max(0, x));
const easeInOut = (x: number) => (x < 0.5 ? 2 * x * x : 1 - (-2 * x + 2) ** 2 / 2);
const easeOut = (x: number) => 1 - (1 - x) ** 3;
const smooth = (lo: number, hi: number, x: number) => {
  const t = clamp01((x - lo) / (hi - lo));
  return t * t * (3 - 2 * t);
};

const loadImage = (src: string) =>
  new Promise<HTMLImageElement>((resolve, reject) => {
    const image = new Image();
    image.onload = () => resolve(image);
    image.onerror = () => reject(new Error('image failed'));
    image.src = src;
  });

/** Resolves once an <img> has its picture, rejects if it never will. */
const arrived = (img: HTMLImageElement) =>
  new Promise<void>((resolve, reject) => {
    if (img.complete) return img.naturalWidth > 0 ? resolve() : reject(new Error('image failed'));
    img.addEventListener('load', () => resolve(), { once: true });
    img.addEventListener('error', () => reject(new Error('image failed')), { once: true });
  });

function start(figure: HTMLElement) {
  const print = figure.querySelector<HTMLElement>('.print');
  const img = print?.querySelector<HTMLImageElement>('img');
  const canvas = figure.querySelector<HTMLCanvasElement>('canvas');
  const status = figure.querySelector<HTMLElement>('[data-status]');
  const actions = figure.querySelector<HTMLElement>('[data-actions]');
  const again = figure.querySelector<HTMLButtonElement>('[data-new]');
  const keep = figure.querySelector<HTMLButtonElement>('[data-keep]');
  if (!print || !img || !canvas || !status || !actions || !again || !keep) return;

  // The photographs are known when the site is built, so the list comes with this file and is
  // not read back out of the page. The page only names the account that holds them, and that
  // name is escaped before it goes anywhere near an address.
  const sheets: Sheet[] = photos.map((p) => ({ id: p.id, w: p.width, h: p.height, alt: p.alt }));
  const brushes: Record<string, string[]> = JSON.parse(figure.dataset.brushes ?? '{}');
  const cloud = encodeURIComponent(figure.dataset.cloud ?? '');
  if (!sheets.length || !cloud) return;

  const root = document.documentElement;
  const system = matchMedia('(prefers-color-scheme: dark)');
  const isNight = () => (root.dataset.theme ? root.dataset.theme === 'dark' : system.matches);
  const coarse = matchMedia('(pointer: coarse)').matches;
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches;

  const SAY: Record<Phase, string> = {
    coating: 'Coating the sheet.',
    waiting: 'Coated. Waiting for the negative.',
    exposing: `Exposing. Your ${coarse ? 'finger' : 'pointer'} casts a shadow, and the sheet keeps it.`,
    washing: 'Washing.',
    fixed: 'Fixed. No two come out the same.',
    lost: 'The photograph did not arrive.',
  };

  let index = 0;
  let job = 0; // which sheet the work in flight belongs to

  const shapeOf = (sheet: Sheet) => (sheet.w / sheet.h < 0.9 ? 'portrait' : sheet.w / sheet.h > 1.15 ? 'landscape' : 'square');
  const pickBrush = (sheet: Sheet) => {
    const set = brushes[shapeOf(sheet)] ?? [];
    return set[Math.floor(Math.random() * set.length)] ?? '';
  };
  const widthFor = (sheet: Sheet) => {
    const want = print.clientWidth * Math.min(devicePixelRatio || 1, 2);
    return Math.min(sheet.w, WIDTHS.find((w) => w >= want) ?? WIDTHS[WIDTHS.length - 1]);
  };

  // Put the next photograph into the plain print. Both ways of showing it start here.
  const mount = (sheet: Sheet, brush: string) => {
    const ratio = (sheet.w / sheet.h).toFixed(4);
    figure.style.setProperty('--ar', ratio);
    print.style.setProperty('--ar', ratio);
    if (brush) print.style.setProperty('--brush', `url(${brush})`);
    img.removeAttribute('srcset');
    img.removeAttribute('sizes');
    img.width = sheet.w;
    img.height = sheet.h;
    img.alt = sheet.alt;
    img.src = photoAddress(cloud, sheet.id, widthFor(sheet));
  };

  actions.hidden = false;

  // ---------- The plain print ----------

  const plain = () => {
    figure.classList.remove('is-live');
    figure.classList.add('is-plain');
    status.textContent = '';
    keep.hidden = true;
    again.onclick = () => {
      index = (index + 1) % sheets.length;
      const mine = ++job;
      print.dataset.develop = '';
      print.classList.remove('is-developed');
      mount(sheets[index], pickBrush(sheets[index]));
      const show = () => { if (mine === job) print.classList.add('is-developed'); };
      arrived(img).then(show, show);
    };
  };

  // A browser that could only draw this in software says no here, and the plain print stays:
  // a still sheet is better than one that stutters.
  const gl = still
    ? null
    : canvas.getContext('webgl', { alpha: true, premultipliedAlpha: true, antialias: false, failIfMajorPerformanceCaveat: true });
  if (!gl) return plain();

  // ---------- The sheet, drawn ----------

  const compile = (type: number, source: string) => {
    const shader = gl.createShader(type);
    if (!shader) return null;
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    return gl.getShaderParameter(shader, gl.COMPILE_STATUS) ? shader : null;
  };
  const vertex = compile(gl.VERTEX_SHADER, VERTEX);
  const fragment = compile(gl.FRAGMENT_SHADER, FRAGMENT);
  const program = gl.createProgram();
  if (!vertex || !fragment || !program) return plain();
  gl.attachShader(program, vertex);
  gl.attachShader(program, fragment);
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) return plain();
  gl.useProgram(program);

  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
  const corner = gl.getAttribLocation(program, 'corner');
  gl.enableVertexAttribArray(corner);
  gl.vertexAttribPointer(corner, 2, gl.FLOAT, false, 0, 0);

  const at = (name: string) => gl.getUniformLocation(program, name);
  const U = {
    size: at('size'), scale: at('scale'), coat: at('coat'), wash: at('wash'), deep: at('deep'),
    inset: at('inset'), edge: at('edge'), seed: at('seed'), shade: at('shade'), sens: at('sens'),
    tones: ['t0', 't1', 't2', 't3', 't4', 't5'].map(at),
  };

  const texture = (unit: number, name: string) => {
    const tex = gl.createTexture();
    gl.activeTexture(gl.TEXTURE0 + unit);
    gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.LUMINANCE, 1, 1, 0, gl.LUMINANCE, gl.UNSIGNED_BYTE, new Uint8Array([0]));
    gl.uniform1i(at(name), unit);
  };
  gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
  texture(0, 'photo');
  texture(1, 'brush');
  texture(2, 'dose');
  const upload = (unit: number, format: number, image: TexImageSource) => {
    gl.activeTexture(gl.TEXTURE0 + unit);
    gl.texImage2D(gl.TEXTURE_2D, 0, format, format, gl.UNSIGNED_BYTE, image);
  };

  gl.disable(gl.DEPTH_TEST);
  gl.clearColor(0, 0, 0, 0);

  // What the sheet has been through so far.
  let phase: Phase = 'coating';
  let clock = 0;
  let coat = 0;
  let wash = 0;
  let deep = 0;
  let exposed = 0;
  let exposeMs = EXPOSE_MS;
  let seed = Math.random();
  let negative = false;
  let gw = 1;
  let gh = 1;
  let light = new Float32Array(1);
  let bytes = new Uint8Array(1);
  const shadow = { on: false, u: 0, v: 0, r: 0 };

  const draw = () => {
    const night = isNight();
    const ramp = night ? BLUEPRINT_RAMP : PRINT_RAMP;
    const w = print.clientWidth;
    const h = print.clientHeight;
    const scale = canvas.width / Math.max(1, w);
    gl.viewport(0, 0, canvas.width, canvas.height);
    gl.uniform2f(U.size, w, h);
    gl.uniform1f(U.scale, scale);
    gl.uniform1f(U.coat, coat);
    gl.uniform1f(U.wash, wash);
    gl.uniform1f(U.deep, deep);
    gl.uniform1f(U.inset, night ? 0 : 0.07);
    gl.uniform1f(U.edge, night ? 0 : 0.22);
    gl.uniform1f(U.seed, seed);
    gl.uniform4f(U.shade, shadow.u, shadow.v, shadow.r, shadow.on && phase === 'exposing' ? 1 : 0);
    gl.uniform3fv(U.sens, night ? SENSITISER.night : SENSITISER.day);
    U.tones.forEach((where, i) => gl.uniform3fv(where, ramp[i] as unknown as number[]));
    gl.clear(gl.COLOR_BUFFER_BIT);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
  };

  const sendLight = () => {
    for (let i = 0; i < light.length; i++) bytes[i] = Math.round(clamp01(light[i]) * 255);
    gl.activeTexture(gl.TEXTURE2);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.LUMINANCE, gw, gh, 0, gl.LUMINANCE, gl.UNSIGNED_BYTE, bytes);
  };

  // One frame's worth of sun. Whatever the shadow covers gets almost none of it.
  const expose = (ms: number) => {
    const share = ms / exposeMs;
    exposed += share;
    if (!shadow.on) {
      for (let i = 0; i < light.length; i++) light[i] += share;
    } else {
      const w = print.clientWidth;
      const h = print.clientHeight;
      for (let y = 0; y < gh; y++) {
        const dy = ((y + 0.5) / gh - shadow.v) * h;
        for (let x = 0; x < gw; x++) {
          const dx = ((x + 0.5) / gw - shadow.u) * w;
          const cover = 1 - smooth(shadow.r * 0.3, shadow.r * 1.1, Math.hypot(dx, dy));
          light[y * gw + x] += share * (1 - 0.94 * cover);
        }
      }
    }
    sendLight();
  };

  const enter = (next: Phase) => {
    phase = next;
    clock = 0;
    status.textContent = SAY[next];
    keep.hidden = next !== 'fixed';
  };

  const advance = (ms: number) => {
    clock += ms;
    if (phase === 'coating') {
      coat = easeInOut(clamp01(clock / COAT_MS));
      if (clock >= COAT_MS + SETTLE_MS) enter(negative ? 'exposing' : 'waiting');
    } else if (phase === 'exposing') {
      expose(ms);
      if (exposed >= 1) enter('washing');
    } else if (phase === 'washing') {
      wash = easeInOut(clamp01(clock / WASH_MS));
      deep = easeOut(clamp01((clock - WASH_MS * 0.4) / DEEPEN_MS));
      if (clock >= WASH_MS * 0.4 + DEEPEN_MS) enter('fixed');
    }
  };

  // The loop only runs while something is changing and the sheet is on screen.
  let frame = 0;
  let last = 0;
  let onScreen = true;
  const moving = () => phase === 'coating' || phase === 'exposing' || phase === 'washing';
  const tick = (now: number) => {
    frame = 0;
    advance(Math.min(50, now - last));
    last = now;
    draw();
    run();
  };
  const run = () => {
    if (frame || !moving() || !onScreen) return;
    last = performance.now();
    frame = requestAnimationFrame(tick);
  };
  const redraw = () => { if (!frame) draw(); };

  const fit = () => {
    const ratio = Math.min(devicePixelRatio || 1, 2);
    const w = Math.max(1, Math.round(print.clientWidth * ratio));
    const h = Math.max(1, Math.round(print.clientHeight * ratio));
    if (canvas.width !== w || canvas.height !== h) {
      canvas.width = w;
      canvas.height = h;
    }
    redraw();
  };

  // A fresh sheet: new brushwork, nothing exposed yet.
  const coatSheet = async (sheet: Sheet, changePhoto: boolean) => {
    const mine = ++job;
    const brush = pickBrush(sheet);
    const ratio = sheet.w / sheet.h;
    gw = ratio < 1 ? Math.round(GRID * ratio) : GRID;
    gh = ratio < 1 ? GRID : Math.round(GRID / ratio);
    light = new Float32Array(gw * gh);
    bytes = new Uint8Array(gw * gh);
    sendLight();
    negative = false;
    coat = wash = deep = exposed = 0;
    seed = Math.random();
    exposeMs = EXPOSE_MS * (0.88 + Math.random() * 0.26);
    shadow.on = false;
    if (changePhoto) mount(sheet, brush);
    else if (brush) print.style.setProperty('--brush', `url(${brush})`);
    fit();

    try {
      upload(1, gl.LUMINANCE, await loadImage(brush));
    } catch {
      if (mine === job) plain();
      return;
    }
    if (mine !== job) return;
    figure.classList.add('is-live');
    enter('coating');
    run();

    try {
      await arrived(img);
      if (mine !== job) return;
      upload(0, gl.RGB, img);
      negative = true;
      if (phase === 'waiting') enter('exposing'); // the coat was dry before the photograph came
      run();
    } catch {
      if (mine === job) enter('lost');
    }
  };

  // ---------- Shadows ----------

  const cast = (event: PointerEvent) => {
    const box = canvas.getBoundingClientRect();
    shadow.on = true;
    shadow.u = (event.clientX - box.left) / box.width;
    shadow.v = (event.clientY - box.top) / box.height;
    shadow.r = Math.min(box.width, box.height) * (event.pointerType === 'mouse' ? 0.115 : 0.15);
  };
  const lift = () => { shadow.on = false; };
  canvas.addEventListener('pointermove', (event) => { if (event.pointerType === 'mouse' || event.buttons) cast(event); });
  canvas.addEventListener('pointerdown', cast);
  canvas.addEventListener('pointerup', (event) => { if (event.pointerType !== 'mouse') lift(); });
  canvas.addEventListener('pointerleave', lift);
  canvas.addEventListener('pointercancel', lift);

  // ---------- Around the sheet ----------

  new ResizeObserver(fit).observe(print);
  new IntersectionObserver(([entry]) => {
    onScreen = entry.isIntersecting;
    run();
  }).observe(figure);
  document.addEventListener('themechange', redraw);
  canvas.addEventListener('webglcontextlost', (event) => {
    event.preventDefault();
    job++;
    plain();
  });

  again.onclick = () => {
    index = (index + 1) % sheets.length;
    coatSheet(sheets[index], true);
  };

  // The print, on a margin of paper, with where it came from pencilled underneath.
  keep.onclick = () => {
    const night = isNight();
    const margin = Math.round(canvas.width * 0.09);
    const foot = Math.round(margin * 0.75);
    const out = document.createElement('canvas');
    out.width = canvas.width + margin * 2;
    out.height = canvas.height + margin * 2 + foot;
    const page = out.getContext('2d');
    if (!page) return;
    draw(); // the drawing buffer is only guaranteed to hold a frame drawn in this same task
    page.fillStyle = night ? PAPER.night : PAPER.day;
    page.fillRect(0, 0, out.width, out.height);
    page.drawImage(canvas, margin, margin);
    page.fillStyle = night ? PENCIL.night : PENCIL.day;
    page.font = `${Math.round(margin * 0.27)}px "Routed Gothic", sans-serif`;
    page.textBaseline = 'middle';
    const line = canvas.height + margin + foot;
    page.fillText('DHANAWADA.ORG', margin, line);
    page.textAlign = 'right';
    const made = new Date().toLocaleDateString('en-AU', { day: 'numeric', month: 'long', year: 'numeric' });
    page.fillText(made.toUpperCase(), out.width - margin, line);
    out.toBlob((blob) => {
      if (!blob) return;
      const link = document.createElement('a');
      link.href = URL.createObjectURL(blob);
      link.download = 'sun-print.png';
      link.click();
      setTimeout(() => URL.revokeObjectURL(link.href), 4000);
    }, 'image/png');
  };

  coatSheet(sheets[0], false);
}

const figure = document.querySelector<HTMLElement>('.exposure');
if (figure) start(figure);
