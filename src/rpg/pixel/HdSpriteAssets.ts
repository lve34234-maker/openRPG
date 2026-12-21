/**
 * PROJECT ECLIPSE — HD Pixel Art Multi-Class Character & Weapon PNG Loader
 * Loads distinct, empty-handed 32-bit HD pixel-art sprites for ALL 4 playable classes:
 *   - eclipse_knight  (7 assets: idle, walk side/front/back, run side, attack side, action side)
 *   - shadow_blade    (2 sheets: walk side/back — hooded obsidian shinobi w/ cyan eyes & scarf)
 *   - blood_alchemist (2 sheets: walk side/back — plague beak mask, hat & crimson trench coat)
 *   - runic_warden    (2 sheets: walk side/back — winged silver-bronze helm & cobalt rune cape)
 * Plus separate equipped weapon/tool PNGs layered cleanly into each frame's gauntlet.
 */

import { AnimState, Direction8 } from '../../game/data/namelessCharacterData.ts';
import bloodAlchemistWalkBackUrl from '../../assets/images/blood_alchemist_walk_back_1797809688921.jpg';
import bloodAlchemistWalkSideUrl from '../../assets/images/blood_alchemist_walk_side_1797809688720.jpg';
import knightActionSideUrl from '../../assets/images/knight_action_side_1797809479593.jpg';
import knightAttackSideUrl from '../../assets/images/knight_attack_side_1797809479081.jpg';
import knightBaseUrl from '../../assets/images/knight_base_1797809299386.jpg';
import knightRunSideUrl from '../../assets/images/knight_run_side_1797809478338.jpg';
import knightWalkBackUrl from '../../assets/images/knight_walk_back_1797809477898.jpg';
import knightWalkFrontUrl from '../../assets/images/knight_walk_front_1797809478228.jpg';
import knightWalkSideUrl from '../../assets/images/knight_walk_side_1797809476144.jpg';
import runicWardenWalkBackUrl from '../../assets/images/runic_warden_walk_back_1797809690651.jpg';
import runicWardenWalkSideUrl from '../../assets/images/runic_warden_walk_side_1797809691713.jpg';
import shadowBladeWalkBackUrl from '../../assets/images/shadow_blade_walk_back_1797809689761.jpg';
import shadowBladeWalkSideUrl from '../../assets/images/shadow_blade_walk_side_1797809688290.jpg';
import weaponAxeUrl from '../../assets/images/weapon_axe_1797809300868.jpg';
import weaponEclipseUrl from '../../assets/images/weapon_eclipse_1797809300058.jpg';
import weaponGreatswordUrl from '../../assets/images/weapon_greatsword_1797809299895.jpg';
import weaponPickaxeUrl from '../../assets/images/weapon_pickaxe_1797809299947.jpg';
import weaponShovelUrl from '../../assets/images/weapon_shovel_1797809301253.jpg';
import { PlayerClassId } from '../types.ts';

export type HdAssetKey =
  | 'knight'
  | 'greatsword'
  | 'axe'
  | 'pickaxe'
  | 'shovel'
  | 'eclipse';

export type HdSheetKey =
  | 'walk_side'
  | 'walk_front'
  | 'walk_back'
  | 'run_side'
  | 'attack_side'
  | 'action_side'
  | 'shadow_walk_side'
  | 'shadow_walk_back'
  | 'alchemist_walk_side'
  | 'alchemist_walk_back'
  | 'warden_walk_side'
  | 'warden_walk_back';

const ASSET_URLS: Record<HdAssetKey, string> = {
  knight: knightBaseUrl,
  greatsword: weaponGreatswordUrl,
  axe: weaponAxeUrl,
  pickaxe: weaponPickaxeUrl,
  shovel: weaponShovelUrl,
  eclipse: weaponEclipseUrl,
};

const SHEET_URLS: Record<HdSheetKey, { url: string; expectedFrames: number; maxYRatio: number; maxFrameH: number }> = {
  walk_side: { url: knightWalkSideUrl, expectedFrames: 4, maxYRatio: 1.0, maxFrameH: 156 },
  walk_front: { url: knightWalkFrontUrl, expectedFrames: 4, maxYRatio: 1.0, maxFrameH: 156 },
  walk_back: { url: knightWalkBackUrl, expectedFrames: 4, maxYRatio: 1.0, maxFrameH: 156 },
  // IMPORTANT: knight_run_side contains a second duplicate 3-frame row below y = 0.50!
  run_side: { url: knightRunSideUrl, expectedFrames: 4, maxYRatio: 0.5, maxFrameH: 156 },
  attack_side: { url: knightAttackSideUrl, expectedFrames: 4, maxYRatio: 1.0, maxFrameH: 176 },
  action_side: { url: knightActionSideUrl, expectedFrames: 4, maxYRatio: 1.0, maxFrameH: 184 },
  shadow_walk_side: { url: shadowBladeWalkSideUrl, expectedFrames: 4, maxYRatio: 1.0, maxFrameH: 156 },
  shadow_walk_back: { url: shadowBladeWalkBackUrl, expectedFrames: 4, maxYRatio: 1.0, maxFrameH: 156 },
  alchemist_walk_side: { url: bloodAlchemistWalkSideUrl, expectedFrames: 4, maxYRatio: 1.0, maxFrameH: 160 },
  alchemist_walk_back: { url: bloodAlchemistWalkBackUrl, expectedFrames: 4, maxYRatio: 1.0, maxFrameH: 160 },
  warden_walk_side: { url: runicWardenWalkSideUrl, expectedFrames: 4, maxYRatio: 1.0, maxFrameH: 164 },
  warden_walk_back: { url: runicWardenWalkBackUrl, expectedFrames: 4, maxYRatio: 1.0, maxFrameH: 164 },
};

/** Processed transparent sprite metadata */
export interface HdSprite {
  canvas: HTMLCanvasElement;
  width: number;
  height: number;
  /** Grip/pivot point normalized (0..1) inside the cropped image */
  gripX: number;
  gripY: number;
}

const rawCache = new Map<HdAssetKey, HdSprite>();
const sheetCache = new Map<HdSheetKey, HdSprite[]>();
const variantCache = new Map<string, HdSprite>();
let initStarted = false;

/** Remove bright #00FF00 chroma green + JPEG halo & despill green edge fringe in place */
function applyChromaKey(data: Uint8ClampedArray, w: number, h: number): void {
  const total = w * h * 4;
  for (let i = 0; i < total; i += 4) {
    const r = data[i];
    const g = data[i + 1];
    const b = data[i + 2];
    const maxRB = r > b ? r : b;
    const greenDiff = g - maxRB;

    if (g > 110 && g > r * 1.24 && g > b * 1.24) {
      data[i + 3] = 0;
      continue;
    }
    if (greenDiff > 44 && g > 85) {
      data[i + 3] = 0;
      continue;
    }
    // Subtle edge green despill so dark outlines stay pure charcoal-ink
    if (greenDiff > 8) {
      data[i + 1] = maxRB;
      if (greenDiff > 24 && r + b < 110) {
        data[i + 3] = Math.max(0, Math.round(data[i + 3] * (1 - (greenDiff - 24) / 30)));
      }
    }
  }
}

/** Chroma-key a single standalone sprite and tight-crop it */
function processChromaImage(img: HTMLImageElement, maxH: number, gripX: number, gripY: number): HdSprite {
  const srcW = img.naturalWidth;
  const srcH = img.naturalHeight;
  const tmp = document.createElement('canvas');
  tmp.width = srcW;
  tmp.height = srcH;
  const tctx = tmp.getContext('2d', { willReadFrequently: true })!;
  tctx.drawImage(img, 0, 0);
  const id = tctx.getImageData(0, 0, srcW, srcH);
  const d = id.data;
  applyChromaKey(d, srcW, srcH);
  tctx.putImageData(id, 0, 0);

  let minX = srcW;
  let minY = srcH;
  let maxX = 0;
  let maxY = 0;
  for (let y = 0; y < srcH; y++) {
    for (let x = 0; x < srcW; x++) {
      if (d[(y * srcW + x) * 4 + 3] > 24) {
        if (x < minX) minX = x;
        if (x > maxX) maxX = x;
        if (y < minY) minY = y;
        if (y > maxY) maxY = y;
      }
    }
  }

  if (maxX <= minX || maxY <= minY) {
    return { canvas: tmp, width: srcW, height: srcH, gripX, gripY };
  }

  const cropW = maxX - minX + 1;
  const cropH = maxY - minY + 1;
  const scale = Math.min(1, maxH / cropH);
  const outW = Math.max(8, Math.round(cropW * scale));
  const outH = Math.max(8, Math.round(cropH * scale));

  const out = document.createElement('canvas');
  out.width = outW;
  out.height = outH;
  const octx = out.getContext('2d')!;
  octx.imageSmoothingEnabled = false;
  octx.drawImage(tmp, minX, minY, cropW, cropH, 0, 0, outW, outH);

  return { canvas: out, width: outW, height: outH, gripX, gripY };
}

/**
 * Chroma-key a horizontal multi-frame sprite strip and isolate each frame cleanly
 * using vertical alpha projection so zero limbs or capes clip across frame boundaries.
 */
function processSpriteStrip(
  img: HTMLImageElement,
  expectedFrames: number,
  maxYRatio: number,
  maxFrameH: number
): HdSprite[] {
  const srcW = img.naturalWidth;
  const srcH = img.naturalHeight;
  const scanH = Math.max(1, Math.floor(srcH * maxYRatio));

  const tmp = document.createElement('canvas');
  tmp.width = srcW;
  tmp.height = scanH;
  const tctx = tmp.getContext('2d', { willReadFrequently: true })!;
  tctx.drawImage(img, 0, 0, srcW, scanH, 0, 0, srcW, scanH);
  const id = tctx.getImageData(0, 0, srcW, scanH);
  const d = id.data;
  applyChromaKey(d, srcW, scanH);
  tctx.putImageData(id, 0, 0);

  // Build vertical alpha occupancy profile across x = 0..srcW-1
  const colAlphaCount = new Int32Array(srcW);
  for (let x = 0; x < srcW; x++) {
    let count = 0;
    for (let y = 0; y < scanH; y++) {
      if (d[(y * srcW + x) * 4 + 3] > 28) count++;
    }
    colAlphaCount[x] = count;
  }

  // Extract contiguous non-empty horizontal runs (ignoring tiny 1-2px specks)
  const rawRuns: Array<{ start: number; end: number }> = [];
  let inRun = false;
  let runStart = 0;
  for (let x = 0; x < srcW; x++) {
    const occupied = colAlphaCount[x] >= 3;
    if (occupied && !inRun) {
      inRun = true;
      runStart = x;
    } else if (!occupied && inRun) {
      inRun = false;
      rawRuns.push({ start: runStart, end: x - 1 });
    }
  }
  if (inRun) rawRuns.push({ start: runStart, end: srcW - 1 });

  // Merge tiny horizontal gaps (<= 10px) caused by torn cape or scarf tips
  const mergedRuns: Array<{ start: number; end: number }> = [];
  for (const r of rawRuns) {
    const prev = mergedRuns[mergedRuns.length - 1];
    if (prev && r.start - prev.end <= 10) {
      prev.end = r.end;
    } else {
      mergedRuns.push({ start: r.start, end: r.end });
    }
  }

  // Pick the widest runs corresponding to the expected frame count, ordered left-to-right
  const chosenRuns = mergedRuns
    .filter((r) => r.end - r.start >= 24)
    .sort((a, b) => (b.end - b.start) - (a.end - a.start))
    .slice(0, expectedFrames)
    .sort((a, b) => a.start - b.start);

  // Fallback to equal horizontal slices if segmentation ever finds too few runs
  const runs =
    chosenRuns.length === expectedFrames
      ? chosenRuns
      : Array.from({ length: expectedFrames }, (_, idx) => ({
          start: Math.floor((idx * srcW) / expectedFrames),
          end: Math.floor(((idx + 1) * srcW) / expectedFrames) - 1,
        }));

  // Tight-crop each isolated frame into its own offscreen canvas
  const frames: HdSprite[] = [];
  for (const run of runs) {
    let minX = run.end;
    let maxX = run.start;
    let minY = scanH;
    let maxY = 0;
    for (let y = 0; y < scanH; y++) {
      for (let x = run.start; x <= run.end; x++) {
        if (d[(y * srcW + x) * 4 + 3] > 28) {
          if (x < minX) minX = x;
          if (x > maxX) maxX = x;
          if (y < minY) minY = y;
          if (y > maxY) maxY = y;
        }
      }
    }
    if (maxX <= minX || maxY <= minY) continue;

    const cropW = maxX - minX + 1;
    const cropH = maxY - minY + 1;
    const scale = Math.min(1, maxFrameH / cropH);
    const outW = Math.max(8, Math.round(cropW * scale));
    const outH = Math.max(8, Math.round(cropH * scale));

    const out = document.createElement('canvas');
    out.width = outW;
    out.height = outH;
    const octx = out.getContext('2d')!;
    octx.imageSmoothingEnabled = false;
    octx.drawImage(tmp, minX, minY, cropW, cropH, 0, 0, outW, outH);

    frames.push({ canvas: out, width: outW, height: outH, gripX: 0.5, gripY: 1.0 });
  }

  return frames;
}

function makeVariant(base: HdSprite, key: string, scaleX: number, scaleY: number, filterCss?: string): HdSprite {
  const hit = variantCache.get(key);
  if (hit) return hit;

  const w = Math.max(8, Math.round(base.width * scaleX));
  const h = Math.max(8, Math.round(base.height * scaleY));
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d')!;
  ctx.imageSmoothingEnabled = false;
  if (filterCss) ctx.filter = filterCss;
  ctx.drawImage(base.canvas, 0, 0, w, h);
  ctx.filter = 'none';

  const v: HdSprite = { canvas: c, width: w, height: h, gripX: base.gripX, gripY: base.gripY };
  variantCache.set(key, v);
  return v;
}

/** Kick off non-blocking preload of all standalone sprites and class animation sheets once */
export function ensureHdSpritesLoaded(): void {
  if (initStarted) return;
  initStarted = true;

  const config: Array<{ key: HdAssetKey; maxH: number; gx: number; gy: number }> = [
    { key: 'knight', maxH: 152, gx: 0.5, gy: 1.0 },
    { key: 'greatsword', maxH: 120, gx: 0.5, gy: 0.8 },
    { key: 'axe', maxH: 100, gx: 0.44, gy: 0.78 },
    { key: 'pickaxe', maxH: 100, gx: 0.5, gy: 0.78 },
    { key: 'shovel', maxH: 104, gx: 0.5, gy: 0.72 },
    { key: 'eclipse', maxH: 126, gx: 0.5, gy: 0.8 },
  ];

  for (const cfg of config) {
    const img = new Image();
    img.decoding = 'async';
    img.onload = () => {
      rawCache.set(cfg.key, processChromaImage(img, cfg.maxH, cfg.gx, cfg.gy));
    };
    img.src = ASSET_URLS[cfg.key];
  }

  for (const key of Object.keys(SHEET_URLS) as HdSheetKey[]) {
    const cfg = SHEET_URLS[key];
    const img = new Image();
    img.decoding = 'async';
    img.onload = () => {
      const frames = processSpriteStrip(img, cfg.expectedFrames, cfg.maxYRatio, cfg.maxFrameH);
      if (frames.length > 0) {
        sheetCache.set(key, frames);
      }
    };
    img.src = cfg.url;
  }
}

export function getHdKnightSprite(): HdSprite | null {
  ensureHdSpritesLoaded();
  return rawCache.get('knight') ?? null;
}

export function getHdWeaponSprite(itemId: string, style?: string): HdSprite | null {
  ensureHdSpritesLoaded();
  if (!itemId) return null;

  if (itemId === 'iron_greatsword') {
    return rawCache.get('greatsword') ?? null;
  }
  if (itemId === 'silver_claymore') {
    const base = rawCache.get('greatsword');
    return base ? makeVariant(base, 'silver_claymore', 1.0, 1.06, 'brightness(1.32) saturate(0.45) contrast(1.08)') : null;
  }
  if (itemId === 'eclipse_reaver') {
    return rawCache.get('eclipse') ?? null;
  }
  if (itemId === 'shadow_katana' || style === 'blade') {
    const base = rawCache.get('eclipse');
    return base ? makeVariant(base, 'shadow_katana', 0.72, 1.02, 'hue-rotate(190deg) brightness(1.12) saturate(1.1)') : null;
  }
  if (itemId === 'logging_axe') {
    return rawCache.get('axe') ?? null;
  }
  if (itemId === 'battle_axe' || style === 'axe') {
    const base = rawCache.get('axe');
    return base ? makeVariant(base, 'battle_axe', 1.15, 1.1, 'brightness(0.88) contrast(1.22)') : null;
  }
  if (itemId === 'iron_pickaxe' || style === 'pickaxe') {
    return rawCache.get('pickaxe') ?? null;
  }
  if (itemId === 'explorer_shovel' || style === 'shovel') {
    return rawCache.get('shovel') ?? null;
  }
  if (itemId === 'frost_halberd' || style === 'halberd') {
    const base = rawCache.get('axe');
    return base ? makeVariant(base, 'frost_halberd', 0.96, 1.24, 'hue-rotate(175deg) brightness(1.28) saturate(1.45)') : null;
  }

  return rawCache.get('greatsword') ?? null;
}

/** Pose metadata specifying body horizontal pivot & gauntlet weapon anchor inside a cropped frame */
interface FramePose {
  sprite: HdSprite;
  /** Body draw height in px */
  drawH: number;
  /** Horizontal foot/torso pivot ratio (0..1 of sprite width) */
  pivotX: number;
  /** Leading hand X ratio (0..1 of sprite width) */
  handXRatio: number;
  /** Leading hand Y ratio (0..1 from top of sprite) */
  handYRatio: number;
  /** Base weapon angle in radians */
  weaponRot: number;
  /** Draw weapon behind the character's back/cape (for north-facing view) */
  weaponBehind?: boolean;
  /** Subtle extra vertical bob (px) */
  bobY?: number;
  /** Extra body lean tilt in radians (for non-knight sprint/attack/dodge poses) */
  bodyTilt?: number;
  /** Subtle vertical squash/stretch multiplier (for dodge/jump/landing cues) */
  scaleY?: number;
}

/** Resolve pose for the 3 distinct non-knight character classes */
function pickAlternateClassPose(
  classId: Exclude<PlayerClassId, 'eclipse_knight'>,
  state: AnimState | undefined,
  dir: Direction8 | undefined,
  frame: number,
  targetHeight: number,
  moving: boolean,
  running: boolean,
  swinging: boolean,
  swingPhase: number,
  time: number
): FramePose | null {
  const sideKey: HdSheetKey =
    classId === 'shadow_blade'
      ? 'shadow_walk_side'
      : classId === 'blood_alchemist'
      ? 'alchemist_walk_side'
      : 'warden_walk_side';
  const backKey: HdSheetKey =
    classId === 'shadow_blade'
      ? 'shadow_walk_back'
      : classId === 'blood_alchemist'
      ? 'alchemist_walk_back'
      : 'warden_walk_back';

  const sideSheet = sheetCache.get(sideKey);
  const backSheet = sheetCache.get(backKey);
  if (!sideSheet || sideSheet.length === 0) return null;

  // Per-class tuned height ratio & gauntlet anchor coordinates
  const cfg =
    classId === 'shadow_blade'
      ? { heightMult: 0.98, sidePivotX: 0.62, sideHx: 0.89, sideHy: 0.52, backHx: 0.89, backHy: 0.52 }
      : classId === 'blood_alchemist'
      ? { heightMult: 1.04, sidePivotX: 0.60, sideHx: 0.87, sideHy: 0.52, backHx: 0.89, backHy: 0.50 }
      : { heightMult: 1.06, sidePivotX: 0.60, sideHx: 0.89, sideHy: 0.54, backHx: 0.89, backHy: 0.54 };

  const f = Math.max(0, Math.floor(frame));
  const isNorth = dir === Direction8.N;
  const drawH = targetHeight * cfg.heightMult;

  // Attack swing — expressive forward lunge tilt + full dramatic weapon cleave arc
  if (swinging) {
    const phase = Math.max(0, Math.min(1, swingPhase));
    const idx = phase < 0.35 ? 0 : phase < 0.72 ? 2 : 3;
    const lungeTilt = phase < 0.25 ? -0.14 : Math.sin(phase * Math.PI) * 0.24;
    const rot = -0.95 + Math.sin(phase * Math.PI) * 2.55;
    return {
      sprite: sideSheet[idx % sideSheet.length],
      drawH,
      pivotX: cfg.sidePivotX,
      handXRatio: cfg.sideHx + (phase > 0.3 && phase < 0.75 ? 0.03 : 0),
      handYRatio: cfg.sideHy + (phase < 0.25 ? -0.10 : 0.02),
      weaponRot: rot,
      bodyTilt: lungeTilt,
    };
  }

  // Dodge / Jump / Fall / Landing dynamic poses
  if (state === AnimState.DODGE) {
    return {
      sprite: sideSheet[2 % sideSheet.length],
      drawH,
      pivotX: cfg.sidePivotX,
      handXRatio: cfg.sideHx,
      handYRatio: cfg.sideHy,
      weaponRot: -0.78,
      bodyTilt: 0.28,
      scaleY: 0.88,
    };
  }
  if (state === AnimState.JUMP) {
    return {
      sprite: sideSheet[1 % sideSheet.length],
      drawH,
      pivotX: cfg.sidePivotX,
      handXRatio: cfg.sideHx,
      handYRatio: cfg.sideHy - 0.08,
      weaponRot: -0.35,
      bodyTilt: -0.06,
      scaleY: 1.04,
    };
  }
  if (state === AnimState.FALL) {
    return {
      sprite: sideSheet[0],
      drawH,
      pivotX: cfg.sidePivotX,
      handXRatio: cfg.sideHx,
      handYRatio: cfg.sideHy - 0.04,
      weaponRot: 0.42,
      bodyTilt: 0.08,
      scaleY: 1.02,
    };
  }
  if (state === AnimState.LANDING) {
    return {
      sprite: sideSheet[3 % sideSheet.length],
      drawH,
      pivotX: cfg.sidePivotX,
      handXRatio: cfg.sideHx,
      handYRatio: cfg.sideHy + 0.05,
      weaponRot: 0.92,
      bodyTilt: 0.14,
      scaleY: 0.84,
    };
  }

  // Running / Sprinting
  if ((running || state === AnimState.RUN || state === AnimState.SPRINT) && moving) {
    if (isNorth && backSheet && backSheet.length > 0) {
      const idx = f % backSheet.length;
      return {
        sprite: backSheet[idx],
        drawH,
        pivotX: 0.5,
        handXRatio: cfg.backHx,
        handYRatio: cfg.backHy,
        weaponRot: -0.34 + Math.sin((idx / backSheet.length) * Math.PI * 2) * 0.06,
        weaponBehind: true,
        bobY: Math.abs(Math.sin(time * 13)) * 2.8,
      };
    }
    const idx = f % sideSheet.length;
    const sway = Math.sin((idx / sideSheet.length) * Math.PI * 2) * 0.08;
    return {
      sprite: sideSheet[idx],
      drawH,
      pivotX: cfg.sidePivotX,
      handXRatio: cfg.sideHx,
      handYRatio: cfg.sideHy - 0.04,
      weaponRot: -0.62 + sway,
      bobY: Math.abs(Math.sin(time * 13.5)) * 2.6,
      bodyTilt: 0.14,
    };
  }

  // Walking (back view when facing north, side-3/4 view otherwise)
  if (moving || state === AnimState.WALK) {
    if (isNorth && backSheet && backSheet.length > 0) {
      const idx = f % backSheet.length;
      return {
        sprite: backSheet[idx],
        drawH,
        pivotX: 0.5,
        handXRatio: cfg.backHx,
        handYRatio: cfg.backHy,
        weaponRot: 0.34 + Math.sin((idx / backSheet.length) * Math.PI * 2) * 0.05,
        weaponBehind: true,
        bobY: Math.abs(Math.sin((idx / 4) * Math.PI * 2)) * 1.6,
      };
    }
    const idx = f % sideSheet.length;
    const sway = Math.sin((idx / sideSheet.length) * Math.PI * 2) * 0.07;
    return {
      sprite: sideSheet[idx],
      drawH,
      pivotX: cfg.sidePivotX,
      handXRatio: cfg.sideHx,
      handYRatio: cfg.sideHy,
      weaponRot: 0.26 + sway,
      bobY: Math.abs(Math.sin((idx / 4) * Math.PI * 2)) * 1.5,
    };
  }

  // Calm Idle stance (back view when facing north, front-3/4 stance otherwise)
  if (isNorth && backSheet && backSheet.length > 1) {
    return {
      sprite: backSheet[1],
      drawH,
      pivotX: 0.5,
      handXRatio: cfg.backHx,
      handYRatio: cfg.backHy,
      weaponRot: 0.34 + Math.sin(time * 2.8) * 0.03,
      weaponBehind: true,
    };
  }
  return {
    sprite: sideSheet[3 % sideSheet.length],
    drawH,
    pivotX: cfg.sidePivotX,
    handXRatio: cfg.sideHx,
    handYRatio: cfg.sideHy,
    weaponRot: 0.26 + Math.sin(time * 2.8) * 0.04,
  };
}

function pickCharacterPose(
  classId: PlayerClassId,
  state: AnimState | undefined,
  dir: Direction8 | undefined,
  frame: number,
  targetHeight: number,
  moving: boolean,
  running: boolean,
  swinging: boolean,
  swingPhase: number,
  time: number
): FramePose | null {
  ensureHdSpritesLoaded();

  // Route non-knight classes to their own completely distinct HD pixel-art sprites!
  if (classId !== 'eclipse_knight') {
    const alt = pickAlternateClassPose(classId, state, dir, frame, targetHeight, moving, running, swinging, swingPhase, time);
    if (alt) return alt;
  }

  const base = rawCache.get('knight') ?? null;
  const f = Math.max(0, Math.floor(frame));

  const walkSide = sheetCache.get('walk_side');
  const walkFront = sheetCache.get('walk_front');
  const walkBack = sheetCache.get('walk_back');
  const runSide = sheetCache.get('run_side');
  const attackSide = sheetCache.get('attack_side');
  const actionSide = sheetCache.get('action_side');

  const isNorth = dir === Direction8.N;
  const isSouth = dir === Direction8.S;

  // 1. Attack / interact / tool swing — crisp 4-phase windup -> lunge -> cleave -> recovery
  if (swinging && attackSide && attackSide.length >= 4) {
    const phase = Math.max(0, Math.min(1, swingPhase));
    const idx = phase < 0.22 ? 0 : phase < 0.44 ? 1 : phase < 0.78 ? 2 : 3;
    const refH = attackSide[3].height || 1;
    const drawH = targetHeight * (attackSide[idx].height / refH);
    const poses: Array<{ pivotX: number; hx: number; hy: number; rot: number }> = [
      { pivotX: 0.56, hx: 0.42, hy: 0.08, rot: -0.78 },
      { pivotX: 0.56, hx: 0.46, hy: 0.14, rot: -1.14 },
      { pivotX: 0.65, hx: 0.72, hy: 0.70, rot: 1.56 },
      { pivotX: 0.58, hx: 0.89, hy: 0.54, rot: 0.28 },
    ];
    const p = poses[idx];
    return {
      sprite: attackSide[idx],
      drawH,
      pivotX: p.pivotX,
      handXRatio: p.hx,
      handYRatio: p.hy,
      weaponRot: p.rot,
    };
  }

  // 2. Action frames: Dodge / Jump / Fall / Landing
  if (actionSide && actionSide.length >= 4) {
    if (state === AnimState.DODGE) {
      return {
        sprite: actionSide[0],
        drawH: targetHeight * 0.78,
        pivotX: 0.72,
        handXRatio: 0.92,
        handYRatio: 0.48,
        weaponRot: -0.78,
      };
    }
    if (state === AnimState.JUMP) {
      return {
        sprite: actionSide[1],
        drawH: targetHeight * 1.0,
        pivotX: 0.62,
        handXRatio: 0.87,
        handYRatio: 0.36,
        weaponRot: -0.35,
      };
    }
    if (state === AnimState.FALL) {
      return {
        sprite: actionSide[2],
        drawH: targetHeight * 1.32,
        pivotX: 0.62,
        handXRatio: 0.90,
        handYRatio: 0.58,
        weaponRot: 0.44,
      };
    }
    if (state === AnimState.LANDING) {
      return {
        sprite: actionSide[3],
        drawH: targetHeight * 0.72,
        pivotX: 0.68,
        handXRatio: 0.74,
        handYRatio: 0.58,
        weaponRot: 1.12,
      };
    }
  }

  // 3. Running / Sprinting
  if ((running || state === AnimState.RUN || state === AnimState.SPRINT) && moving) {
    if (isNorth && walkBack && walkBack.length > 0) {
      const idx = f % walkBack.length;
      const sway = Math.sin((idx / walkBack.length) * Math.PI * 2) * 0.06;
      return {
        sprite: walkBack[idx],
        drawH: targetHeight * 0.98,
        pivotX: 0.5,
        handXRatio: 0.85,
        handYRatio: 0.54,
        weaponRot: -0.38 + sway,
        weaponBehind: true,
        bobY: Math.abs(Math.sin(time * 13)) * 2.5,
      };
    }
    if (isSouth && walkFront && walkFront.length > 0) {
      const idx = f % walkFront.length;
      const sway = Math.sin((idx / walkFront.length) * Math.PI * 2) * 0.08;
      return {
        sprite: walkFront[idx],
        drawH: targetHeight * 0.99,
        pivotX: 0.60,
        handXRatio: 0.86,
        handYRatio: 0.55,
        weaponRot: 0.24 + sway,
        bobY: Math.abs(Math.sin(time * 13)) * 2.5,
      };
    }
    if (runSide && runSide.length > 0) {
      const idx = f % runSide.length;
      const sway = Math.sin((idx / runSide.length) * Math.PI * 2) * 0.08;
      return {
        sprite: runSide[idx],
        drawH: targetHeight * 0.88,
        pivotX: 0.68,
        handXRatio: 0.89,
        handYRatio: 0.42,
        weaponRot: -0.66 + sway,
        bobY: Math.abs(Math.sin(time * 14)) * 2.0,
      };
    }
  }

  // 4. Walking (North back-view, South front-3/4, East/West/Diagonals side profile)
  if (moving || state === AnimState.WALK) {
    if (isNorth && walkBack && walkBack.length > 0) {
      const idx = f % walkBack.length;
      const sway = Math.sin((idx / walkBack.length) * Math.PI * 2) * 0.05;
      return {
        sprite: walkBack[idx],
        drawH: targetHeight,
        pivotX: 0.5,
        handXRatio: 0.85,
        handYRatio: 0.55,
        weaponRot: 0.34 + sway,
        weaponBehind: true,
        bobY: Math.abs(Math.sin((idx / 4) * Math.PI * 2)) * 1.4,
      };
    }
    if (isSouth && walkFront && walkFront.length > 0) {
      const idx = f % walkFront.length;
      const sway = Math.sin((idx / walkFront.length) * Math.PI * 2) * 0.06;
      const hy = idx === 0 || idx === 2 ? 0.56 : 0.55;
      return {
        sprite: walkFront[idx],
        drawH: targetHeight,
        pivotX: 0.60,
        handXRatio: 0.86,
        handYRatio: hy,
        weaponRot: 0.26 + sway,
        bobY: Math.abs(Math.sin((idx / 4) * Math.PI * 2)) * 1.4,
      };
    }
    if (walkSide && walkSide.length > 0) {
      const idx = f % walkSide.length;
      const sway = Math.sin((idx / walkSide.length) * Math.PI * 2) * 0.07;
      const hx = idx === 1 ? 0.85 : idx === 2 ? 0.84 : 0.86;
      return {
        sprite: walkSide[idx],
        drawH: targetHeight,
        pivotX: 0.63,
        handXRatio: hx,
        handYRatio: 0.56,
        weaponRot: 0.26 + sway,
        bobY: Math.abs(Math.sin((idx / 4) * Math.PI * 2)) * 1.4,
      };
    }
  }

  // 5. Calm Idle standing stance (facing north shows back view with cape!)
  if (isNorth && walkBack && walkBack.length > 1) {
    return {
      sprite: walkBack[1],
      drawH: targetHeight,
      pivotX: 0.5,
      handXRatio: 0.85,
      handYRatio: 0.55,
      weaponRot: 0.34 + Math.sin(time * 2.8) * 0.03,
      weaponBehind: true,
    };
  }

  if (!base) return null;
  return {
    sprite: base,
    drawH: targetHeight,
    pivotX: 0.5,
    handXRatio: 0.88,
    handYRatio: 0.54,
    weaponRot: 0.26 + Math.sin(time * 2.8) * 0.04,
  };
}

/**
 * Draw the active playable class's animated HD pixel-art sprite + separately layered equipped weapon PNG!
 */
export function drawHdCharacterWithWeapon(
  ctx: CanvasRenderingContext2D,
  opts: {
    x: number;
    y: number;
    targetHeight: number;
    classId?: PlayerClassId;
    state?: AnimState;
    dir?: Direction8;
    frame?: number;
    facingLeft: boolean;
    moving: boolean;
    running: boolean;
    swimming: boolean;
    swinging: boolean;
    swingPhase: number;
    tripProgress: number; // 0..1 (0 = standing)
    time: number;
    hitFlash: number;
    weaponItemId?: string;
    weaponStyle?: string;
    alpha?: number;
  }
): boolean {
  const pose = pickCharacterPose(
    opts.classId ?? 'eclipse_knight',
    opts.state,
    opts.dir,
    opts.frame ?? 0,
    opts.targetHeight,
    opts.moving,
    opts.running,
    opts.swinging,
    opts.swingPhase,
    opts.time
  );
  if (!pose) return false;

  const px = Math.round(opts.x);
  const py = Math.round(opts.y);
  const kScale = pose.drawH / pose.sprite.height;
  const kw = Math.round(pose.sprite.width * kScale);
  const kh = Math.round(pose.sprite.height * kScale);
  const bodyLeft = Math.round(-kw * pose.pivotX);

  const bobY = opts.swimming ? 0 : pose.bobY ?? 0;
  const swimBob = opts.swimming ? Math.sin(opts.time * (opts.moving ? 8.5 : 3.2)) * 2.5 : 0;
  const isIdle = !opts.moving && !opts.swinging && !opts.swimming && (opts.state === undefined || opts.state === AnimState.IDLE);
  const breathScaleY = isIdle ? 1 + Math.sin(opts.time * 2.8) * 0.012 : 1;
  const swimTilt = opts.swimming && opts.moving ? Math.sin(opts.time * 8.5) * 0.08 : 0;
  const totalTilt = swimTilt + (opts.swimming ? 0 : pose.bodyTilt ?? 0);
  const totalScaleY = breathScaleY * (opts.swimming ? 1 : pose.scaleY ?? 1);

  ctx.save();
  if (opts.alpha !== undefined) ctx.globalAlpha *= opts.alpha;
  ctx.imageSmoothingEnabled = false;

  // Dramatic stumble/tumble when tripping over trail stones
  if (opts.tripProgress > 0) {
    const fallAngle = Math.sin(opts.tripProgress * Math.PI) * 1.45;
    ctx.translate(px, py - 10);
    ctx.rotate(opts.facingLeft ? -fallAngle : fallAngle);
    ctx.translate(-px, -(py - 10));
  } else if (opts.swimming) {
    // Cleanly clip submerged lower legs beneath animated waterline
    ctx.beginPath();
    ctx.rect(px - 80, py - 140, 160, 134);
    ctx.clip();
  }

  ctx.translate(px, Math.round(py - bobY + (opts.swimming ? 20 + swimBob : 0)));
  if (opts.facingLeft) ctx.scale(-1, 1);
  if (totalTilt !== 0) ctx.rotate(totalTilt);
  if (totalScaleY !== 1) ctx.scale(1, totalScaleY);

  const drawWeapon = () => {
    if (opts.swimming || !opts.weaponItemId) return;
    const wep = getHdWeaponSprite(opts.weaponItemId, opts.weaponStyle);
    if (!wep) return;

    const handX = Math.round(bodyLeft + kw * pose.handXRatio);
    const handY = Math.round(-kh + kh * pose.handYRatio);
    const isTool =
      opts.weaponStyle === 'axe' ||
      opts.weaponStyle === 'pickaxe' ||
      opts.weaponStyle === 'shovel';
    const targetWepH = isTool ? opts.targetHeight * 0.62 : opts.targetHeight * 0.88;
    const wScale = targetWepH / wep.height;
    const ww = Math.round(wep.width * wScale);
    const wh = Math.round(wep.height * wScale);
    const rot = pose.weaponRot + (isTool && !opts.swinging ? 0.08 : 0);

    ctx.save();
    ctx.translate(handX, handY);
    ctx.rotate(rot);
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(
      wep.canvas,
      Math.round(-ww * wep.gripX),
      Math.round(-wh * wep.gripY),
      ww,
      wh
    );
    ctx.restore();
  };

  // Layer weapon behind cape/coat when facing north
  if (pose.weaponBehind) drawWeapon();

  // Draw the empty-handed animated HD pixel-art character frame
  ctx.drawImage(pose.sprite.canvas, bodyLeft, -kh, kw, kh);

  if (opts.hitFlash > 0) {
    ctx.save();
    ctx.globalAlpha *= Math.min(0.7, opts.hitFlash * 3.8);
    ctx.globalCompositeOperation = 'lighter';
    ctx.drawImage(pose.sprite.canvas, bodyLeft, -kh, kw, kh);
    ctx.restore();
  }

  // Layer weapon in front gauntlet for side / front / combat views
  if (!pose.weaponBehind) drawWeapon();

  ctx.restore();
  return true;
}
