/**
 * PROJECT ECLIPSE — Seamless Multi-Biome World Terrain Chunk Engine
 * Renders continuous, seam-free 2x2 HD pixel-art terrain in world coordinates
 * using smooth multi-octave value noise. Traveling across the continent
 * seamlessly blends emerald meadow -> golden farmstead -> silver-emerald elf
 * forest -> frostheim snow tundra -> volcanic ash wastes, with an organic
 * winding river (sandy bank, shallow turquoise shelf, deep slate water).
 */

import { RegionDef } from '../types.ts';

const CHUNK_SIZE = 256;
const PX_STEP = 4; // Crisp 4px world-pixel texels for silky 60 FPS chunk caching

function hash2(ix: number, iy: number): number {
  let n = Math.imul(ix, 374761393) + Math.imul(iy, 668265263);
  n = (n ^ (n >>> 13)) >>> 0;
  n = Math.imul(n, 1274126177) >>> 0;
  return ((n ^ (n >>> 16)) >>> 0) / 4294967295;
}

function smoothstep(t: number): number {
  return t * t * (3 - 2 * t);
}

function clamp01(v: number): number {
  return v < 0 ? 0 : v > 1 ? 1 : v;
}

function mix(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

function valueNoise(x: number, y: number): number {
  const ix = Math.floor(x);
  const iy = Math.floor(y);
  const fx = smoothstep(x - ix);
  const fy = smoothstep(y - iy);
  const a = hash2(ix, iy);
  const b = hash2(ix + 1, iy);
  const c = hash2(ix, iy + 1);
  const d = hash2(ix + 1, iy + 1);
  return mix(mix(a, b, fx), mix(c, d, fx), fy);
}

function fbm(x: number, y: number): number {
  return (
    valueNoise(x, y) * 0.58 +
    valueNoise(x * 2.13 + 17.3, y * 2.13 - 9.1) * 0.28 +
    valueNoise(x * 4.71 - 5.2, y * 4.71 + 11.7) * 0.14
  );
}

/** Organic curving centerline Y coordinate of the southern winding river */
export function getRiverCenterY(wx: number): number {
  return 758 + Math.sin(wx * 0.0017) * 58 + Math.cos(wx * 0.0039) * 24;
}

/** Half-width of the organic winding river at world X */
export function getRiverHalfWidth(wx: number): number {
  return 54 + Math.sin(wx * 0.0031 + 1.2) * 10;
}

/** Returns true if world position is deep unwalkable river water (outside the stone bridge) */
export function isDeepRiverWater(wx: number, wy: number): boolean {
  // Stone arch bridge spans cleanly across x in [-56, 56]
  if (Math.abs(wx) <= 56) return false;
  const ry = getRiverCenterY(wx);
  const hw = getRiverHalfWidth(wx) - 10;
  return Math.abs(wy - ry) < hw;
}

/** Organic rounded pond test matching WorldPixelRenderer's natural lake shape */
export function isInsideOrganicPond(
  wp: { x: number; y: number; w: number; h: number },
  wx: number,
  wy: number,
  padding = 0
): boolean {
  const cx = wp.x + wp.w * 0.5;
  const cy = wp.y + wp.h * 0.5;
  const rx = Math.max(8, wp.w * 0.5 + padding);
  const ry = Math.max(8, wp.h * 0.5 + padding);
  const dx = wx - cx;
  const dy = wy - cy;
  const ang = Math.atan2(dy, dx);
  const lobe = 1 + Math.sin(ang * 3 + 0.6) * 0.08 + Math.cos(ang * 2 - 0.9) * 0.07;
  const nx = dx / (rx * lobe);
  const ny = dy / (ry * lobe);
  return nx * nx + ny * ny <= 1;
}

/** Returns true if world point is inside river water or any organic lake/pond (for swimming & dry-land placement) */
export function isPointInWater(region: RegionDef, wx: number, wy: number): boolean {
  if (region.id === 'arden' && isDeepRiverWater(wx, wy)) return true;
  for (const wp of region.waterPonds) {
    if (isInsideOrganicPond(wp, wx, wy, -8)) return true;
  }
  return false;
}

/** Small loose cobblestones/rocks scattered along dry trails that players can trip over */
export const ARDEN_TRIP_STONES: Array<{ x: number; y: number; r: number }> = [
  { x: -115, y: 120, r: 9 },
  { x: 145, y: 95, r: 9 },
  { x: -420, y: 18, r: 10 },
  { x: 460, y: -12, r: 10 },
  { x: 810, y: 16, r: 10 },
  { x: -830, y: -16, r: 10 },
  { x: -15, y: -560, r: 10 },
  { x: 24, y: 520, r: 9 },
  { x: 1380, y: 12, r: 10 },
  { x: -1380, y: -14, r: 10 },
  { x: 1710, y: 20, r: 10 },
  { x: -1680, y: 18, r: 10 },
  { x: 210, y: 1010, r: 10 },
  { x: -510, y: 310, r: 9 },
  { x: 580, y: 145, r: 9 },
  { x: 1040, y: -45, r: 10 },
];

function isNearRoad(wx: number, wy: number, wobble: number): number {
  // Main East-West imperial road spanning the entire continent
  const ewDist = Math.abs(wy - (Math.sin(wx * 0.0014) * 28 + wobble * 12));
  const ewHalf = 34;
  let d = ewDist < ewHalf + 18 ? clamp01(1 - (ewDist - ewHalf + 10) / 28) : 0;

  // Main North-South pilgrimage road from dungeon temple through Arden to bridge & beyond
  const nsDist = Math.abs(wx - (Math.sin(wy * 0.0018) * 14 + wobble * 10));
  if (wy > -1350 && wy < 1350) {
    const nsHalf = 34;
    const nd = nsDist < nsHalf + 18 ? clamp01(1 - (nsDist - nsHalf + 10) / 28) : 0;
    if (nd > d) d = nd;
  }

  // Southeastern curved lane toward the ruined chapel
  if (wx > 80 && wx < 1090 && wy > 260 && wy < 540) {
    const targetY = 390 + Math.sin((wx - 80) * 0.0032) * 58;
    const cd = Math.abs(wy - targetY);
    const k = cd < 36 ? clamp01(1 - (cd - 14) / 22) : 0;
    if (k > d) d = k;
  }

  return d;
}

export type FrontierBiome = 'meadow' | 'golden' | 'forest' | 'snow' | 'ash';

/** Deterministic biome weights & dominant biome at ANY world coordinate (continuous to infinity!) */
export function getContinentBiomeWeights(wx: number, wy: number): {
  forestW: number;
  snowW: number;
  goldenW: number;
  ashW: number;
  wobble: number;
  biome: FrontierBiome;
} {
  const nBroad = fbm(wx * 0.0028, wy * 0.0028);
  const wobble = (nBroad - 0.5) * 2.0;

  // Core handcrafted continent biome layout
  let forestW = clamp01(((wx + wobble * 160) - 720) / 520);
  let snowW = clamp01(((-wx + wobble * 170) - 740) / 540);
  const farmDist = Math.hypot(wx + 1080 + wobble * 80, wy + 640);
  let goldenW = clamp01(1 - farmDist / 440) * (1 - snowW * 0.45);
  const ashDist = Math.hypot((wx - 1900) * 0.85, (wy - 1250) * 1.0);
  let ashW = clamp01((1 - ashDist / 920) + wobble * 0.14);

  // Far outer frontier: blend infinite shifting macro-biomes in every direction!
  const coreDist = Math.hypot(wx * 0.72, wy * 1.0);
  const outerT = clamp01((coreDist - 2100) / 900);
  if (outerT > 0) {
    const temp = fbm(wx * 0.00055 + 41.2, wy * 0.00055 - 19.8);
    const moist = fbm(wx * 0.00058 - 27.4, wy * 0.00058 + 53.1);
    const mSnow = clamp01((0.40 - temp) * 4.5);
    const mAsh = clamp01((temp - 0.64) * 4.5) * clamp01((0.48 - moist) * 3.5);
    const mForest = clamp01((moist - 0.54) * 4.0) * (1 - mSnow * 0.7) * (1 - mAsh);
    const mGolden = clamp01((temp - 0.52) * 3.8) * (1 - mAsh) * (1 - mForest * 0.8);
    forestW = mix(forestW, mForest, outerT);
    snowW = mix(snowW, mSnow, outerT);
    goldenW = mix(goldenW, mGolden, outerT);
    ashW = mix(ashW, mAsh, outerT);
  }

  let biome: FrontierBiome = 'meadow';
  let best = 0.34;
  if (ashW > best) { best = ashW; biome = 'ash'; }
  if (snowW > best) { best = snowW; biome = 'snow'; }
  if (forestW > best) { best = forestW; biome = 'forest'; }
  if (goldenW > best) { best = goldenW; biome = 'golden'; }

  return { forestW, snowW, goldenW, ashW, wobble, biome };
}

export class SeamlessTerrainEngine {
  private chunks = new Map<string, HTMLCanvasElement>();
  private lastRegionId = '';

  clear(): void {
    this.chunks.clear();
  }

  private buildContinentChunk(cx: number, cy: number): HTMLCanvasElement {
    const c = document.createElement('canvas');
    c.width = CHUNK_SIZE;
    c.height = CHUNK_SIZE;
    const ctx = c.getContext('2d')!;
    const img = ctx.createImageData(CHUNK_SIZE, CHUNK_SIZE);
    const data = img.data;

    const startX = cx * CHUNK_SIZE;
    const startY = cy * CHUNK_SIZE;

    for (let ly = 0; ly < CHUNK_SIZE; ly += PX_STEP) {
      const wy = startY + ly;
      for (let lx = 0; lx < CHUNK_SIZE; lx += PX_STEP) {
        const wx = startX + lx;

        // Multi-scale smooth noise (continuous across every chunk boundary!)
        const nBroad = fbm(wx * 0.0028, wy * 0.0028);
        const nDetail = valueNoise(wx * 0.025, wy * 0.025);
        const nTiny = hash2(Math.floor(wx / PX_STEP), Math.floor(wy / PX_STEP));
        const { forestW, snowW, goldenW, ashW, wobble } = getContinentBiomeWeights(wx, wy);

        // Base Emerald Arden Meadow palette
        let r = mix(34, 52, nBroad);
        let g = mix(54, 78, nBroad);
        let b = mix(38, 50, nBroad);

        // 1. Eldrion Deep Silver-Emerald Forest
        if (forestW > 0) {
          r = mix(r, mix(24, 34, nBroad), forestW);
          g = mix(g, mix(46, 70, nBroad), forestW);
          b = mix(b, mix(40, 58, nBroad), forestW);
        }

        // 2. Frostheim Snow Tundra
        if (snowW > 0) {
          const drift = clamp01(snowW * 1.15 - (1 - nBroad) * 0.35);
          r = mix(r, mix(118, 198, drift), snowW);
          g = mix(g, mix(138, 214, drift), snowW);
          b = mix(b, mix(162, 232, drift), snowW);
        }

        // 3. Golden Meadow / Farmstead Highlands
        if (goldenW > 0) {
          r = mix(r, 98 + nDetail * 24, goldenW * 0.65);
          g = mix(g, 92 + nDetail * 18, goldenW * 0.65);
          b = mix(b, 48 + nDetail * 10, goldenW * 0.65);
        }

        // 4. Scorched Ash / Volcanic Basalt Wastes
        if (ashW > 0) {
          r = mix(r, mix(42, 68, nBroad), ashW);
          g = mix(g, mix(34, 46, nBroad), ashW);
          b = mix(b, mix(38, 52, nBroad), ashW);
        }

        // 5. Organic Dirt Roads with feathered soil edges & stepping pebbles
        const roadW = isNearRoad(wx, wy, wobble);
        if (roadW > 0) {
          const soilR = 68 + nDetail * 18 + (nTiny > 0.9 ? 14 : 0);
          const soilG = 58 + nDetail * 14 + (nTiny > 0.9 ? 12 : 0);
          const soilB = 46 + nDetail * 10 + (nTiny > 0.9 ? 10 : 0);
          r = mix(r, soilR, roadW * 0.92);
          g = mix(g, soilG, roadW * 0.92);
          b = mix(b, soilB, roadW * 0.92);
        }

        // 6. Winding Southern Organic River (sandy shore -> foam rim -> shallow teal -> deep indigo)
        const ry = getRiverCenterY(wx);
        const rhw = getRiverHalfWidth(wx);
        const rDist = Math.abs(wy - ry);
        const bridgeDeck = Math.abs(wx) <= 56;
        if (!bridgeDeck && rDist < rhw + 22) {
          if (rDist > rhw) {
            // Soft damp sandy/pebble riverbank
            const bankT = clamp01(1 - (rDist - rhw) / 22);
            r = mix(r, 82 + nDetail * 20, bankT * 0.85);
            g = mix(g, 74 + nDetail * 16, bankT * 0.85);
            b = mix(b, 56 + nDetail * 10, bankT * 0.85);
          } else {
            // Water depth gradient!
            const depth = clamp01((rhw - rDist) / rhw);
            if (depth < 0.14) {
              // Shallow pale shoreline foam & pebble tint
              r = mix(64, 40, depth / 0.14);
              g = mix(118, 92, depth / 0.14);
              b = mix(132, 122, depth / 0.14);
            } else {
              // Shallow teal-blue -> rich deep sapphire-slate current
              const dt = clamp01((depth - 0.14) / 0.86);
              r = mix(28, 16, dt);
              g = mix(76, 42, dt);
              b = mix(112, 82, dt);
            }
          }
        } else {
          // Subtle crisp grass blade micro-grain (never repeats in a grid!)
          if (nTiny > 0.88 && roadW < 0.2) {
            r += 9;
            g += 13;
            b += 7;
          } else if (nTiny < 0.1 && roadW < 0.2) {
            r -= 6;
            g -= 8;
            b -= 5;
          }
        }

        // Fill PX_STEP x PX_STEP crisp texel block
        const rr = Math.max(0, Math.min(255, Math.round(r)));
        const gg = Math.max(0, Math.min(255, Math.round(g)));
        const bb = Math.max(0, Math.min(255, Math.round(b)));
        for (let py = 0; py < PX_STEP; py++) {
          let idx = ((ly + py) * CHUNK_SIZE + lx) * 4;
          for (let px = 0; px < PX_STEP; px++) {
            data[idx] = rr;
            data[idx + 1] = gg;
            data[idx + 2] = bb;
            data[idx + 3] = 255;
            idx += 4;
          }
        }
      }
    }

    ctx.putImageData(img, 0, 0);

    // Subtle organic wildflower specks & reeds along riverbanks
    for (let i = 0; i < 14; i++) {
      const rx = hash2(cx * 31 + i, cy * 17) * CHUNK_SIZE;
      const ry = hash2(cx * 13, cy * 29 + i) * CHUNK_SIZE;
      const wx = startX + rx;
      const wy = startY + ry;
      if (isNearRoad(wx, wy, 0) > 0.25) continue;
      if (Math.abs(wy - getRiverCenterY(wx)) < getRiverHalfWidth(wx) + 12) continue;
      // Skip snow biome for flowers
      if (wx < -1050) continue;
      ctx.fillStyle = i % 3 === 0 ? '#e2e8f0' : i % 3 === 1 ? '#fde047' : '#a7f3d0';
      ctx.globalAlpha = 0.55;
      ctx.fillRect(Math.round(rx), Math.round(ry), 2, 2);
      ctx.globalAlpha = 1;
    }

    return c;
  }

  renderVisible(
    ctx: CanvasRenderingContext2D,
    region: RegionDef,
    camX: number,
    camY: number,
    viewW: number,
    viewH: number,
    time: number
  ): void {
    if (this.lastRegionId !== region.id) {
      this.chunks.clear();
      this.lastRegionId = region.id;
    }

    if (region.id !== 'arden') {
      // Non-continent side zones also use smooth noise fallback
      ctx.fillStyle = region.groundBase;
      ctx.fillRect(camX, camY, viewW, viewH);
      return;
    }

    const minCX = Math.floor(camX / CHUNK_SIZE);
    const maxCX = Math.floor((camX + viewW) / CHUNK_SIZE);
    const minCY = Math.floor(camY / CHUNK_SIZE);
    const maxCY = Math.floor((camY + viewH) / CHUNK_SIZE);

    ctx.imageSmoothingEnabled = false;
    for (let cy = minCY; cy <= maxCY; cy++) {
      for (let cx = minCX; cx <= maxCX; cx++) {
        const key = `${cx}_${cy}`;
        let ch = this.chunks.get(key);
        if (!ch) {
          ch = this.buildContinentChunk(cx, cy);
          if (this.chunks.size > 96) {
            const first = this.chunks.keys().next().value;
            if (first) this.chunks.delete(first);
          }
          this.chunks.set(key, ch);
        }
        ctx.drawImage(ch, cx * CHUNK_SIZE, cy * CHUNK_SIZE);
      }
    }

    // Animated glistening river current streaks, moonlight caustics & lily pads across infinite world!
    const rMinX = camX - 40;
    const rMaxX = camX + viewW + 40;
    if (camY < 910 && camY + viewH > 620) {
      for (let wx = Math.floor(rMinX / 68) * 68; wx <= rMaxX; wx += 68) {
        if (Math.abs(wx) <= 58) continue;
        const ry = getRiverCenterY(wx);
        const drift = ((time * 18 + Math.abs(wx) * 0.7) % 68);
        const sx = Math.round(wx + drift);
        const waveY = Math.round(ry + Math.sin(wx * 0.04 + time * 1.5) * 18);
        ctx.fillStyle = 'rgba(207, 250, 254, 0.28)';
        ctx.fillRect(sx, waveY, 16, 2);
        ctx.fillStyle = 'rgba(255, 255, 255, 0.16)';
        ctx.fillRect(sx - 18, Math.round(ry - 24 + Math.cos(wx * 0.05) * 8), 10, 2);

        // Occasional floating pixel lily pad near riverbank
        if (Math.abs(wx) % 204 === 0) {
          const ly = Math.round(ry + getRiverHalfWidth(wx) - 18);
          ctx.fillStyle = '#1f5e3e';
          ctx.fillRect(wx + 12, ly, 10, 6);
          ctx.fillStyle = '#388e60';
          ctx.fillRect(wx + 14, ly + 1, 6, 3);
          ctx.fillStyle = '#f9a8d4';
          ctx.fillRect(wx + 16, ly - 1, 3, 2);
        }
      }
    }
  }
}
