/**
 * PROJECT ECLIPSE — Shared HD Pixel Art Rasterizer Utilities
 * Matches THE NAMELESS's exact visual language:
 * - Multi-stop dark-fantasy color ramps (upper-left cool moonlight + subtle rim)
 * - Crisp 1px dark-ink (#06060a) outer silhouette outline
 * - 2x2 Bayer dithering for stone, shingle roofs, cloaks, and foliage
 * - Integer pixel placement (zero blur)
 */

export type RGB = [number, number, number];

export function hexToRgb(hex: string): RGB {
  const clean = hex.replace('#', '');
  const full = clean.length === 3
    ? clean.split('').map((c) => c + c).join('')
    : clean;
  const n = parseInt(full, 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

export function shadeRgb(base: RGB, factor: number): RGB {
  const r = Math.max(0, Math.min(255, Math.round(base[0] * factor)));
  const g = Math.max(0, Math.min(255, Math.round(base[1] * factor)));
  const b = Math.max(0, Math.min(255, Math.round(base[2] * factor)));
  return [r, g, b];
}

export function mixRgb(a: RGB, b: RGB, t: number): RGB {
  const k = Math.max(0, Math.min(1, t));
  return [
    Math.round(a[0] + (b[0] - a[0]) * k),
    Math.round(a[1] + (b[1] - a[1]) * k),
    Math.round(a[2] + (b[2] - a[2]) * k),
  ];
}

export function makeRamp(hex: string): RGB[] {
  const b = hexToRgb(hex);
  const coolShadow: RGB = [10, 12, 22];
  const coolLight: RGB = [225, 232, 248];
  return [
    mixRgb(coolShadow, b, 0.35),
    shadeRgb(b, 0.68),
    b,
    mixRgb(b, coolLight, 0.22),
    mixRgb(b, coolLight, 0.45),
  ];
}

export function hash2(x: number, y: number, seed = 1): number {
  let h = (x * 374761393 + y * 668265263 + seed * 1442695041) | 0;
  h = ((h ^ (h >> 13)) * 1274126177) | 0;
  return ((h ^ (h >> 16)) >>> 0) / 4294967295;
}

export function bayer2(x: number, y: number): number {
  const ix = x & 1;
  const iy = y & 1;
  if (iy === 0 && ix === 0) return -0.35;
  if (iy === 1 && ix === 1) return -0.1;
  if (iy === 0 && ix === 1) return 0.15;
  return 0.35;
}

/** Offscreen pixel surface supporting outline pass & shaded primitives */
export class PixelArtSurface {
  readonly width: number;
  readonly height: number;
  readonly rgba: Uint8ClampedArray;
  private outlinedMask: Uint8Array;

  constructor(width: number, height: number) {
    this.width = width;
    this.height = height;
    this.rgba = new Uint8ClampedArray(width * height * 4);
    this.outlinedMask = new Uint8Array(width * height);
  }

  px(x: number, y: number, col: RGB, alpha = 255, markOutline = true): void {
    const ix = Math.round(x);
    const iy = Math.round(y);
    if (ix < 0 || ix >= this.width || iy < 0 || iy >= this.height) return;
    const idx = iy * this.width + ix;
    const o = idx * 4;
    if (alpha >= 255) {
      this.rgba[o] = col[0];
      this.rgba[o + 1] = col[1];
      this.rgba[o + 2] = col[2];
      this.rgba[o + 3] = 255;
      if (markOutline) this.outlinedMask[idx] = 1;
    } else if (alpha > 0) {
      const sa = alpha / 255;
      const da = this.rgba[o + 3] / 255;
      const oa = sa + da * (1 - sa);
      if (oa <= 0.001) return;
      this.rgba[o] = Math.round((col[0] * sa + this.rgba[o] * da * (1 - sa)) / oa);
      this.rgba[o + 1] = Math.round((col[1] * sa + this.rgba[o + 1] * da * (1 - sa)) / oa);
      this.rgba[o + 2] = Math.round((col[2] * sa + this.rgba[o + 2] * da * (1 - sa)) / oa);
      this.rgba[o + 3] = Math.round(oa * 255);
    }
  }

  rect(x: number, y: number, w: number, h: number, col: RGB, alpha = 255, markOutline = true): void {
    const x0 = Math.round(x);
    const y0 = Math.round(y);
    for (let py = y0; py < y0 + Math.round(h); py++) {
      for (let px = x0; px < x0 + Math.round(w); px++) {
        this.px(px, py, col, alpha, markOutline);
      }
    }
  }

  /** Filled ellipse with smooth directional pixel-ramp shading */
  shadedEllipse(
    cx: number,
    cy: number,
    rx: number,
    ry: number,
    ramp: RGB[],
    bias = 0,
    dither = false
  ): void {
    const minX = Math.floor(cx - rx - 1);
    const maxX = Math.ceil(cx + rx + 1);
    const minY = Math.floor(cy - ry - 1);
    const maxY = Math.ceil(cy + ry + 1);
    for (let y = minY; y <= maxY; y++) {
      for (let x = minX; x <= maxX; x++) {
        const nx = (x - cx) / Math.max(0.5, rx);
        const ny = (y - cy) / Math.max(0.5, ry);
        const d2 = nx * nx + ny * ny;
        if (d2 > 1.0) continue;
        const nz = Math.sqrt(Math.max(0, 1 - d2));
        // Upper-left cool moonlight normal dot
        let light = 0.44 + (-nx * 0.42 - ny * 0.56 + nz * 0.55) * 0.5 + bias;
        if (dither) light += bayer2(x, y) * 0.14;
        const ri = Math.max(0, Math.min(ramp.length - 1, Math.floor(light * ramp.length)));
        this.px(x, y, ramp[ri]);
      }
    }
  }

  /** Thick Bresenham-style shaded line (limbs, beams, weapons, branches) */
  capsule(x0: number, y0: number, x1: number, y1: number, r: number, ramp: RGB[], bias = 0): void {
    const dist = Math.hypot(x1 - x0, y1 - y0);
    const steps = Math.max(2, Math.ceil(dist * 1.8));
    for (let i = 0; i <= steps; i++) {
      const t = i / steps;
      this.shadedEllipse(x0 + (x1 - x0) * t, y0 + (y1 - y0) * t, r, r, ramp, bias);
    }
  }

  /** Shaded polygon/quad fill for sloped roofs, capes, banners, sails */
  shadedPoly(
    pts: Array<[number, number]>,
    ramp: RGB[],
    shadeFn: (x: number, y: number, relY: number) => number
  ): void {
    let minX = Infinity;
    let maxX = -Infinity;
    let minY = Infinity;
    let maxY = -Infinity;
    for (const [x, y] of pts) {
      if (x < minX) minX = x;
      if (x > maxX) maxX = x;
      if (y < minY) minY = y;
      if (y > maxY) maxY = y;
    }
    const h = Math.max(1, maxY - minY);
    for (let y = Math.floor(minY); y <= Math.ceil(maxY); y++) {
      for (let x = Math.floor(minX); x <= Math.ceil(maxX); x++) {
        if (!pointInPoly(x + 0.5, y + 0.5, pts)) continue;
        const s = shadeFn(x, y, (y - minY) / h);
        const ri = Math.max(0, Math.min(ramp.length - 1, Math.floor(s * ramp.length)));
        this.px(x, y, ramp[ri]);
      }
    }
  }

  /** Draw gothic dressed stone masonry rectangle with mortar seams & cracks */
  stoneWall(x: number, y: number, w: number, h: number, ramp: RGB[], seed = 7): void {
    const x0 = Math.round(x);
    const y0 = Math.round(y);
    const iw = Math.round(w);
    const ih = Math.round(h);
    const brickH = 7;
    const brickW = 12;
    for (let py = 0; py < ih; py++) {
      const row = Math.floor(py / brickH);
      const localY = py % brickH;
      const offset = (row & 1) * 6;
      for (let px = 0; px < iw; px++) {
        const col = Math.floor((px + offset) / brickW);
        const localX = (px + offset) % brickW;
        const isMortar = localY === brickH - 1 || localX === brickW - 1;
        const bHash = hash2(col, row, seed);
        if (isMortar) {
          this.px(x0 + px, y0 + py, ramp[0]);
        } else {
          // Subtle upper-left bevel highlight + per-brick tint variance
          let ri = 1 + (bHash > 0.72 ? 2 : bHash > 0.35 ? 1 : 0);
          if (localY === 0 || localX === 0) ri = Math.min(ramp.length - 1, ri + 1);
          if (py > ih - 6) ri = Math.max(0, ri - 1); // damp mossy shadow near ground
          // Random hairline crack
          if (bHash > 0.88 && localX === 5 && localY >= 2 && localY <= 5) ri = 0;
          this.px(x0 + px, y0 + py, ramp[ri]);
        }
      }
    }
  }

  /** Draw scalloped shingle tile roof with upper-left moonlight gradient */
  shingleRoof(
    x: number,
    y: number,
    w: number,
    h: number,
    ramp: RGB[],
    seed = 11
  ): void {
    const x0 = Math.round(x);
    const y0 = Math.round(y);
    const iw = Math.round(w);
    const ih = Math.round(h);
    const tileH = 6;
    const tileW = 8;
    for (let py = 0; py < ih; py++) {
      const row = Math.floor(py / tileH);
      const ly = py % tileH;
      const off = (row & 1) * 4;
      const relY = py / Math.max(1, ih);
      for (let px = 0; px < iw; px++) {
        const col = Math.floor((px + off) / tileW);
        const lx = (px + off) % tileW;
        const hVal = hash2(col, row, seed);
        const isGap = ly === tileH - 1 || (lx === tileW - 1 && ly >= 2);
        if (isGap) {
          this.px(x0 + px, y0 + py, ramp[0]);
          continue;
        }
        const relX = px / Math.max(1, iw);
        let light = 0.74 - relY * 0.25 - relX * 0.16 + (hVal - 0.5) * 0.25;
        if (ly === 0) light += 0.15;
        if (ly === tileH - 2) light -= 0.18;
        light += bayer2(px, py) * 0.08;
        const ri = Math.max(0, Math.min(ramp.length - 1, Math.floor(light * ramp.length)));
        this.px(x0 + px, y0 + py, ramp[ri]);
      }
    }
  }

  /** Draw crisp 1px dark-ink outline around all marked solid silhouette pixels */
  applyOutline(outlineCol: RGB = [6, 6, 10]): void {
    const out = new Uint8ClampedArray(this.rgba);
    const w = this.width;
    const h = this.height;
    for (let y = 1; y < h - 1; y++) {
      for (let x = 1; x < w - 1; x++) {
        const idx = y * w + x;
        if (this.rgba[idx * 4 + 3] > 20) continue;
        if (
          this.outlinedMask[idx - 1] ||
          this.outlinedMask[idx + 1] ||
          this.outlinedMask[idx - w] ||
          this.outlinedMask[idx + w]
        ) {
          const o = idx * 4;
          out[o] = outlineCol[0];
          out[o + 1] = outlineCol[1];
          out[o + 2] = outlineCol[2];
          out[o + 3] = 255;
        }
      }
    }
    this.rgba.set(out);
  }

  /** Convert pixel surface into a ready-to-draw offscreen HTMLCanvasElement */
  toCanvas(): HTMLCanvasElement {
    const c = document.createElement('canvas');
    c.width = this.width;
    c.height = this.height;
    const ctx = c.getContext('2d');
    if (ctx) {
      const img = ctx.createImageData(this.width, this.height);
      img.data.set(this.rgba);
      ctx.putImageData(img, 0, 0);
    }
    return c;
  }
}

function pointInPoly(px: number, py: number, pts: Array<[number, number]>): boolean {
  let inside = false;
  for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
    const xi = pts[i][0];
    const yi = pts[i][1];
    const xj = pts[j][0];
    const yj = pts[j][1];
    const intersect = yi > py !== yj > py && px < ((xj - xi) * (py - yi)) / (yj - yi + 1e-9) + xi;
    if (intersect) inside = !inside;
  }
  return inside;
}
