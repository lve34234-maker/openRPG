/**
 * PROJECT ECLIPSE — HD Pixel Art Open-World Landmarks & Environmental Props
 * Pre-bakes high-detail medieval dark-fantasy landmarks matching THE NAMELESS's
 * 1px #06060a outline, Bayer dithering, and directional moonlight ramps:
 * windmills (rotating sails), bandit camp tents, animated campfires, ruined
 * watchtowers, gothic ruined chapel, stone gates, ancient bridges, shrines,
 * barricades, hay bales, boulders, signposts, and split-rail fences.
 */

import {
  bayer2,
  makeRamp,
  PixelArtSurface,
  RGB,
} from './PixelCanvasUtils.ts';

const landmarkCache = new Map<string, HTMLCanvasElement>();
const animCache = new Map<string, HTMLCanvasElement[]>();

const STONE = makeRamp('#464c5d');
const MOSS_STONE = makeRamp('#3b4a42');
const TIMBER = makeRamp('#3c291d');
const LIGHT_WOOD = makeRamp('#6e4a2e');
const IRON = makeRamp('#5e677a');
const GOLD = makeRamp('#d97706');
const CRIMSON = makeRamp('#7f1d1d');
const TAN_CANVAS = makeRamp('#9e8867');
const HAY = makeRamp('#b59442');

/** Windmill stone & timber tower body (anchor: center-bottom x=52, y=132) */
export function getWindmillBodySprite(): HTMLCanvasElement {
  const key = 'windmill_body';
  const hit = landmarkCache.get(key);
  if (hit) return hit;

  const s = new PixelArtSurface(104, 144);
  const cx = 52;
  // Tapered dressed-stone tower body
  for (let y = 32; y < 132; y++) {
    const t = (y - 32) / 100;
    const hw = Math.round(16 + t * 15);
    const ramp = y > 92 ? STONE : LIGHT_WOOD;
    for (let x = cx - hw; x <= cx + hw; x++) {
      const shade = 0.56 + (cx - x) / (hw * 2.5) + bayer2(x, y) * 0.1;
      const ri = Math.max(0, Math.min(ramp.length - 1, Math.floor(shade * ramp.length)));
      s.px(x, y, ramp[ri]);
    }
    if (y === 92 || y === 62 || y === 34) {
      s.rect(cx - hw - 1, y, hw * 2 + 2, 3, TIMBER[1]);
    }
  }
  // Conical shingle cap
  s.shadedPoly(
    [[cx - 21, 36], [cx, 12], [cx + 21, 36]],
    makeRamp('#5b2622'),
    (x, y, ry) => 0.72 - ry * 0.25 + bayer2(x, y) * 0.12
  );
  // Arched miller door & glowing warm loft window
  s.stoneWall(cx - 10, 108, 20, 24, STONE, 3);
  s.rect(cx - 7, 111, 14, 21, TIMBER[1]);
  s.px(cx + 3, 122, GOLD[4]);
  // Window
  s.rect(cx - 5, 70, 10, 12, [16, 14, 20]);
  s.rect(cx - 4, 71, 8, 10, [251, 191, 36], 255, false);
  s.rect(cx - 1, 71, 1, 10, [24, 18, 20]);
  s.rect(cx - 4, 76, 8, 1, [24, 18, 20]);
  // Hub axle housing
  s.shadedEllipse(cx, 40, 5.5, 5.5, IRON, 0.2);

  s.applyOutline([6, 6, 10]);
  const c = s.toCanvas();
  landmarkCache.set(key, c);
  return c;
}

/** Separate rotating pixel sails for the windmill (pivot: 60, 60) */
export function getWindmillBladesSprite(): HTMLCanvasElement {
  const key = 'windmill_blades';
  const hit = landmarkCache.get(key);
  if (hit) return hit;

  const s = new PixelArtSurface(120, 120);
  const cx = 60;
  const cy = 60;
  // Four wooden cross arms + latticed cream sails
  const arms: Array<[number, number, number, number, number, number]> = [
    [0, -1, 1, 0, 12, 42], // up
    [0, 1, -1, 0, 12, 42], // down
    [-1, 0, 0, -1, 12, 42], // left
    [1, 0, 0, 1, 12, 42], // right
  ];
  for (const [dx, dy, nx, ny, w, len] of arms) {
    s.capsule(cx, cy, cx + dx * 52, cy + dy * 52, 2.0, TIMBER);
    for (let i = 12; i < 12 + len; i++) {
      for (let j = 2; j <= w; j++) {
        const px = cx + dx * i + nx * j;
        const py = cy + dy * i + ny * j;
        const lattice = i % 8 === 0 || j === w;
        s.px(px, py, lattice ? TIMBER[2] : TAN_CANVAS[(i + j) % 2 === 0 ? 3 : 4]);
      }
    }
  }
  s.shadedEllipse(cx, cy, 4.5, 4.5, IRON, 0.2);
  s.applyOutline([6, 6, 10]);
  const c = s.toCanvas();
  landmarkCache.set(key, c);
  return c;
}

/** Raider/Bandit patched crimson canvas tent (anchor: center-bottom 48, 66) */
export function getBanditTentSprite(variant = 0): HTMLCanvasElement {
  const key = `bandit_tent_${variant}`;
  const hit = landmarkCache.get(key);
  if (hit) return hit;

  const s = new PixelArtSurface(96, 76);
  const cx = 48;
  const base = 66;
  const canvas = variant % 2 === 0 ? makeRamp('#6e1d24') : makeRamp('#4f3e34');
  const trim = makeRamp('#9e8867');

  // Wooden ridge stakes protruding top
  s.capsule(cx, 12, cx, 4, 1.8, TIMBER);
  // Tattered crimson pennant
  s.shadedPoly([[cx + 1, 4], [cx + 18, 8], [cx + 14, 11], [cx + 1, 12]], CRIMSON, () => 0.72);
  // Back canvas side wall
  s.shadedPoly(
    [[cx - 38, base - 4], [cx - 4, 14], [cx + 38, base - 4]],
    canvas,
    (x, y, ry) => 0.42 + (1 - ry) * 0.28 + (cx - x) * 0.008 + bayer2(x, y) * 0.1
  );
  // Stitched patched stripe
  s.shadedPoly([[cx - 26, base - 16], [cx - 12, 34], [cx + 12, 34], [cx + 26, base - 16]], trim, () => 0.54);
  // Dark interior tent opening flap
  s.shadedPoly([[cx - 14, base - 4], [cx, 30], [cx + 14, base - 4]], [[12, 8, 12], [20, 12, 16]], () => 0.2);
  // Guy ropes & ground pegs
  s.capsule(cx - 36, base - 4, cx - 44, base + 2, 0.8, trim);
  s.capsule(cx + 36, base - 4, cx + 44, base + 2, 0.8, trim);
  // Skull spike beside captain tent
  if (variant === 1) {
    s.rect(cx - 42, base - 26, 3, 28, TIMBER[1]);
    s.shadedEllipse(cx - 40.5, base - 28, 4.5, 5, makeRamp('#cbd5e1'), 0.2);
    s.px(cx - 42, base - 28, [16, 12, 14]);
    s.px(cx - 39, base - 28, [16, 12, 14]);
  }

  s.applyOutline([6, 6, 10]);
  const c = s.toCanvas();
  landmarkCache.set(key, c);
  return c;
}

/** 4-frame crackling campfire sprite (anchor: center-bottom 22, 32) */
export function getCampfireFrames(): HTMLCanvasElement[] {
  const key = 'campfire_frames';
  const hit = animCache.get(key);
  if (hit) return hit;

  const frames: HTMLCanvasElement[] = [];
  for (let f = 0; f < 4; f++) {
    const s = new PixelArtSurface(44, 42);
    const cx = 22;
    const by = 32;
    // Stone ring
    const rocks: Array<[number, number]> = [
      [-11, 0], [-6, 4], [0, 5], [7, 4], [11, 0], [-8, -4], [8, -4],
    ];
    for (const [ox, oy] of rocks) {
      s.shadedEllipse(cx + ox, by + oy, 3.8, 2.8, STONE, 0.1);
    }
    // Crossed charred firewood logs
    s.capsule(cx - 8, by + 1, cx + 7, by - 4, 2.1, TIMBER);
    s.capsule(cx + 8, by + 1, cx - 7, by - 4, 2.1, TIMBER);
    // Animated flame tongues
    const sway = [0, 2, -1, 1][f];
    const hgt = [14, 17, 13, 16][f];
    s.shadedPoly(
      [[cx - 8, by - 1], [cx + sway, by - hgt - 3], [cx + 8, by - 1]],
      [[220, 38, 38], [249, 115, 22]],
      () => 0.85
    );
    s.shadedPoly(
      [[cx - 5, by - 1], [cx - sway, by - hgt + 3], [cx + 5, by - 1]],
      [[250, 204, 21], [254, 240, 138]],
      () => 0.9
    );
    s.rect(cx - 2, by - 6, 4, 4, [255, 251, 235], 255, false);

    s.applyOutline([6, 6, 10]);
    frames.push(s.toCanvas());
  }
  animCache.set(key, frames);
  return frames;
}

/** Ruined gothic stone watchtower (anchor: center-bottom 52, 132) */
export function getWatchtowerSprite(): HTMLCanvasElement {
  const key = 'ruined_watchtower';
  const hit = landmarkCache.get(key);
  if (hit) return hit;

  const s = new PixelArtSurface(104, 144);
  const cx = 52;
  // Cracked ashlar stone shaft
  s.stoneWall(cx - 28, 34, 56, 98, STONE, 11);
  // Mossy crumbling top battlements
  s.stoneWall(cx - 32, 22, 16, 18, MOSS_STONE, 23);
  s.stoneWall(cx - 8, 28, 16, 12, STONE, 31);
  s.stoneWall(cx + 16, 18, 16, 22, MOSS_STONE, 47);
  // Diagonal fracture crack
  s.capsule(cx - 6, 44, cx + 8, 72, 1.1, [[16, 18, 24], [22, 24, 30]]);
  // Narrow arrow slits
  s.rect(cx - 14, 58, 4, 16, [12, 12, 16]);
  s.rect(cx + 10, 58, 4, 16, [12, 12, 16]);
  // Arched broken wooden entry
  s.stoneWall(cx - 13, 98, 26, 34, STONE, 61);
  s.rect(cx - 9, 102, 18, 30, [14, 12, 16]);
  // Tattered raven banner
  s.rect(cx - 26, 40, 10, 28, CRIMSON[1]);
  s.px(cx - 21, 50, GOLD[4]);
  // Overgrown ivy clumps
  s.shadedEllipse(cx - 22, 92, 9, 6, makeRamp('#2f5e3c'), 0.08);
  s.shadedEllipse(cx + 22, 76, 8, 10, makeRamp('#2f5e3c'), 0.05);

  s.applyOutline([6, 6, 10]);
  const c = s.toCanvas();
  landmarkCache.set(key, c);
  return c;
}

/** Ruined gothic chapel facade with moonlit altar (anchor: center-bottom 84, 120) */
export function getRuinedChapelSprite(): HTMLCanvasElement {
  const key = 'ruined_chapel';
  const hit = landmarkCache.get(key);
  if (hit) return hit;

  const s = new PixelArtSurface(168, 134);
  const cx = 84;
  // Wide cracked nave wall
  s.stoneWall(18, 46, 132, 74, MOSS_STONE, 5);
  // Central peaked shattered gable
  s.shadedPoly([[cx - 46, 50], [cx, 12], [cx + 46, 50]], STONE, (x, y, ry) => 0.45 + (1 - ry) * 0.2 + bayer2(x, y) * 0.1);
  // Twin side buttresses
  s.stoneWall(12, 34, 18, 86, STONE, 19);
  s.stoneWall(138, 38, 18, 82, STONE, 29);
  // Shattered stained glass rose window
  s.shadedEllipse(cx, 44, 14, 14, makeRamp('#4338ca'), 0.2);
  s.rect(cx - 2, 30, 4, 28, [22, 24, 34]);
  s.rect(cx - 14, 42, 28, 4, [22, 24, 34]);
  // Dark nave archway opening
  s.rect(cx - 18, 72, 36, 48, [10, 10, 16]);
  s.shadedEllipse(cx, 74, 18, 12, [[10, 10, 16], [14, 12, 20]]);
  // Glowing silver altar candle inside
  s.rect(cx - 3, 102, 6, 14, STONE[3]);
  s.rect(cx - 2, 96, 4, 6, [191, 219, 254], 255, false);
  // Mossy vines
  s.shadedEllipse(36, 54, 14, 8, makeRamp('#2b5839'), 0.08);
  s.shadedEllipse(128, 62, 12, 9, makeRamp('#2b5839'), 0.05);

  s.applyOutline([6, 6, 10]);
  const c = s.toCanvas();
  landmarkCache.set(key, c);
  return c;
}

/** Village stone gatehouse pillars flanking road entrance (anchor: center-bottom 48, 82) */
export function getVillageGateSprite(): HTMLCanvasElement {
  const key = 'village_gate';
  const hit = landmarkCache.get(key);
  if (hit) return hit;

  const s = new PixelArtSurface(96, 92);
  // Left & right thick dressed stone gateposts
  s.stoneWall(6, 26, 22, 56, STONE, 3);
  s.stoneWall(68, 26, 22, 56, STONE, 7);
  // Connecting carved archway beam (tall clearance visually)
  s.stoneWall(4, 14, 88, 14, STONE, 15);
  s.rect(4, 12, 88, 3, STONE[4]);
  // Hanging crimson banner crest
  s.rect(42, 28, 12, 18, CRIMSON[2]);
  s.px(48, 34, GOLD[4]);
  // Twin wrought-iron brazier flames on pillar caps
  for (const bx of [17, 79]) {
    s.rect(bx - 5, 10, 10, 5, IRON[1]);
    s.rect(bx - 3, 5, 6, 5, [249, 115, 22], 255, false);
    s.rect(bx - 1, 3, 3, 4, [254, 240, 138], 255, false);
  }
  s.applyOutline([6, 6, 10]);
  const c = s.toCanvas();
  landmarkCache.set(key, c);
  return c;
}

/** Ancient glowing stone wayshrine (anchor: center-bottom 28, 66) */
export function getAncientShrineSprite(glowHex = '#60a5fa'): HTMLCanvasElement {
  const key = `shrine_${glowHex}`;
  const hit = landmarkCache.get(key);
  if (hit) return hit;

  const s = new PixelArtSurface(56, 76);
  const cx = 28;
  const glow = makeRamp(glowHex);
  s.stoneWall(cx - 18, 54, 36, 12, MOSS_STONE, 2);
  s.stoneWall(cx - 12, 24, 24, 32, STONE, 9);
  s.shadedPoly([[cx - 14, 24], [cx, 6], [cx + 14, 24]], STONE, () => 0.72);
  // Floating radiant rune crystal core
  s.shadedPoly([[cx, 26], [cx + 5, 36], [cx, 46], [cx - 5, 36]], glow, () => 0.9);
  s.rect(cx - 1, 32, 2, 8, [255, 255, 255], 255, false);

  s.applyOutline([6, 6, 10]);
  const c = s.toCanvas();
  landmarkCache.set(key, c);
  return c;
}

/** Broken fluted ruin pillar (anchor: center-bottom 22, 54) */
export function getRuinedPillarSprite(variant = 0): HTMLCanvasElement {
  const key = `pillar_${variant}`;
  const hit = landmarkCache.get(key);
  if (hit) return hit;

  const h = variant % 2 === 0 ? 44 : 28;
  const s = new PixelArtSurface(44, 62);
  s.stoneWall(12, 54 - h, 20, h, STONE, variant * 13 + 7);
  s.rect(10, 50, 24, 6, STONE[2]);
  // Fluted vertical shading lines
  s.rect(16, 56 - h, 2, h - 6, STONE[3]);
  s.rect(24, 56 - h, 2, h - 6, STONE[1]);
  // Moss tuft on broken top
  s.shadedEllipse(18, 54 - h, 7, 3.5, makeRamp('#2f6a3e'), 0.12);

  s.applyOutline([6, 6, 10]);
  const c = s.toCanvas();
  landmarkCache.set(key, c);
  return c;
}

/** Wooden sharpened-stake raider barricade (anchor: center-bottom 36, 36) */
export function getBarricadeSprite(): HTMLCanvasElement {
  const key = 'barricade';
  const hit = landmarkCache.get(key);
  if (hit) return hit;

  const s = new PixelArtSurface(72, 44);
  // Horizontal brace logs
  s.rect(6, 22, 60, 5, TIMBER[1]);
  s.rect(6, 30, 60, 5, TIMBER[0]);
  // Angled sharpened wooden spikes
  for (let x = 10; x <= 58; x += 12) {
    s.capsule(x, 36, x + 5, 6, 2.8, LIGHT_WOOD);
    s.px(x + 6, 5, [226, 210, 185]);
  }
  s.applyOutline([6, 6, 10]);
  const c = s.toCanvas();
  landmarkCache.set(key, c);
  return c;
}

/** Golden hay bale bundle (anchor: center-bottom 22, 26) */
export function getHayBaleSprite(): HTMLCanvasElement {
  const key = 'hay_bale';
  const hit = landmarkCache.get(key);
  if (hit) return hit;

  const s = new PixelArtSurface(44, 34);
  s.shadedEllipse(22, 20, 15, 10, HAY, 0.08, true);
  s.rect(12, 11, 2, 18, TIMBER[2]);
  s.rect(30, 11, 2, 18, TIMBER[2]);
  s.applyOutline([6, 6, 10]);
  const c = s.toCanvas();
  landmarkCache.set(key, c);
  return c;
}

/** Wooden road signpost (anchor: center-bottom 20, 42) */
export function getSignpostSprite(): HTMLCanvasElement {
  const key = 'signpost';
  const hit = landmarkCache.get(key);
  if (hit) return hit;

  const s = new PixelArtSurface(40, 48);
  s.rect(18, 12, 4, 30, TIMBER[1]);
  s.shadedPoly([[6, 14], [30, 14], [35, 18], [30, 22], [6, 22]], LIGHT_WOOD, () => 0.65);
  s.shadedPoly([[32, 23], [10, 23], [5, 27], [10, 31], [32, 31]], LIGHT_WOOD, () => 0.52);
  s.applyOutline([6, 6, 10]);
  const c = s.toCanvas();
  landmarkCache.set(key, c);
  return c;
}

/** Mossy craggy plain boulder (anchor: center-bottom 28, 36) */
export function getBoulderSprite(variant = 0): HTMLCanvasElement {
  const key = `boulder_${variant}`;
  const hit = landmarkCache.get(key);
  if (hit) return hit;

  const s = new PixelArtSurface(56, 44);
  const rx = variant % 2 === 0 ? 19 : 14;
  const ry = variant % 2 === 0 ? 12 : 10;
  s.shadedEllipse(28, 26, rx, ry, STONE, 0.08, true);
  s.shadedEllipse(24, 18, rx * 0.55, ry * 0.5, makeRamp('#3b5f42'), 0.2);
  s.applyOutline([6, 6, 10]);
  const c = s.toCanvas();
  landmarkCache.set(key, c);
  return c;
}

/** Split-rail farm fence segment (anchor: center-bottom 40, 26) */
export function getFenceSprite(): HTMLCanvasElement {
  const key = 'farm_fence';
  const hit = landmarkCache.get(key);
  if (hit) return hit;

  const s = new PixelArtSurface(80, 32);
  s.rect(6, 12, 68, 3, LIGHT_WOOD[2]);
  s.rect(6, 20, 68, 3, LIGHT_WOOD[1]);
  for (const px of [8, 38, 68]) {
    s.rect(px, 8, 5, 20, TIMBER[1]);
    s.rect(px, 8, 5, 2, LIGHT_WOOD[3]);
  }
  s.applyOutline([6, 6, 10]);
  const c = s.toCanvas();
  landmarkCache.set(key, c);
  return c;
}

/** Stone arch bridge segment across southern river (anchor: center 72, 48) */
export function getStoneBridgeSprite(): HTMLCanvasElement {
  const key = 'stone_bridge';
  const hit = landmarkCache.get(key);
  if (hit) return hit;

  const s = new PixelArtSurface(144, 136);
  // Deck cobblestones
  for (let y = 10; y < 126; y += 12) {
    for (let x = 22; x < 122; x += 20) {
      const shade: RGB = (x + y) % 32 === 0 ? STONE[2] : STONE[3];
      s.rect(x, y, 18, 10, shade);
      s.rect(x, y, 18, 1, STONE[4]);
    }
  }
  // Thick carved stone parapets on left & right sides
  s.stoneWall(8, 6, 14, 124, STONE, 4);
  s.stoneWall(122, 6, 14, 124, STONE, 8);
  // Corner lantern bollards
  for (const [bx, by] of [[15, 10], [129, 10], [15, 122], [129, 122]] as Array<[number, number]>) {
    s.rect(bx - 5, by - 5, 10, 10, STONE[3]);
    s.rect(bx - 2, by - 2, 4, 4, [251, 191, 36], 255, false);
  }
  s.applyOutline([6, 6, 10]);
  const c = s.toCanvas();
  landmarkCache.set(key, c);
  return c;
}

/** Grand carved Ancient Waygate Temple for shrine fast travel (anchor: center-bottom 68, 126) */
export function getWaygateTempleSprite(): HTMLCanvasElement {
  const key = 'waygate_temple';
  const hit = landmarkCache.get(key);
  if (hit) return hit;

  const s = new PixelArtSurface(136, 140);
  const cx = 68;
  // Stepped circular marble plinth
  s.shadedEllipse(cx, 118, 58, 16, STONE, 0.08);
  s.shadedEllipse(cx, 110, 46, 12, makeRamp('#5e6679'), 0.16);
  // Subtle inlaid rune circle on floor
  s.shadedEllipse(cx, 109, 32, 8, makeRamp('#1d4ed8'), 0.32);

  // Twin tall carved pillars
  s.stoneWall(cx - 42, 34, 18, 76, STONE, 17);
  s.stoneWall(cx + 24, 34, 18, 76, STONE, 29);
  // Ornate architrave lintel & pediment
  s.stoneWall(cx - 48, 22, 96, 14, makeRamp('#5b6376'), 41);
  s.shadedPoly([[cx - 44, 22], [cx, 4], [cx + 44, 22]], STONE, (_x, _y, ry) => 0.72 - ry * 0.25);
  // Glowing engraved rune stripes on pillars
  s.rect(cx - 34, 44, 3, 52, [96, 165, 250], 255, false);
  s.rect(cx + 31, 44, 3, 52, [96, 165, 250], 255, false);
  // Twin azure braziers flanking temple entrance
  for (const bx of [cx - 50, cx + 50]) {
    s.rect(bx - 4, 102, 8, 16, STONE[1]);
    s.rect(bx - 5, 98, 10, 5, IRON[1]);
    s.rect(bx - 3, 92, 6, 6, [96, 165, 250], 255, false);
    s.rect(bx - 1, 90, 2, 4, [224, 242, 254], 255, false);
  }
  // Floating central arcane diamond crystal inside temple arch
  s.shadedPoly([[cx, 46], [cx + 10, 68], [cx, 90], [cx - 10, 68]], makeRamp('#60a5fa'), () => 0.88);
  s.rect(cx - 2, 58, 4, 18, [224, 242, 254], 255, false);

  s.applyOutline([6, 6, 10]);
  const c = s.toCanvas();
  landmarkCache.set(key, c);
  return c;
}

/** Frostheim snow-dusted pine tree (anchor: center-bottom 36, 86) */
export function getSnowPineSprite(): HTMLCanvasElement {
  const key = 'snow_pine';
  const hit = landmarkCache.get(key);
  if (hit) return hit;

  const s = new PixelArtSurface(72, 96);
  const cx = 36;
  const pine = makeRamp('#204d49');
  const snow = makeRamp('#d7e5f5');
  s.rect(cx - 4, 68, 8, 18, TIMBER[1]);
  for (const [y, hw, h] of [[46, 26, 24], [30, 21, 22], [14, 15, 20]] as Array<[number, number, number]>) {
    s.shadedPoly([[cx - hw, y + h], [cx, y], [cx + hw, y + h]], pine, (x, py, ry) => 0.45 + (1 - ry) * 0.25 + bayer2(x, py) * 0.1);
    s.shadedPoly([[cx - hw + 4, y + Math.round(h * 0.48)], [cx, y], [cx + hw - 4, y + Math.round(h * 0.48)]], snow, () => 0.84);
  }
  s.applyOutline([6, 6, 10]);
  const c = s.toCanvas();
  landmarkCache.set(key, c);
  return c;
}

/** Eldrion tall silver-emerald elven canopy tree (anchor: center-bottom 40, 96) */
export function getElvenTreeSprite(): HTMLCanvasElement {
  const key = 'elven_tree';
  const hit = landmarkCache.get(key);
  if (hit) return hit;

  const s = new PixelArtSurface(80, 106);
  const cx = 40;
  const bark = makeRamp('#6e6878');
  const leaf = makeRamp('#2b6f63');
  const silver = makeRamp('#94e2d5');
  s.capsule(cx - 5, 92, cx - 1, 48, 4.5, bark);
  s.capsule(cx + 5, 92, cx + 1, 48, 4.5, bark);
  s.shadedEllipse(cx - 14, 48, 17, 15, leaf, 0.05, true);
  s.shadedEllipse(cx + 14, 46, 16, 14, leaf, 0.02, true);
  s.shadedEllipse(cx, 32, 24, 20, leaf, 0.1, true);
  s.shadedEllipse(cx - 8, 22, 13, 10, silver, 0.25, true);
  s.applyOutline([6, 6, 10]);
  const c = s.toCanvas();
  landmarkCache.set(key, c);
  return c;
}

/** Volcanic obsidian spire with magma fissures (anchor: center-bottom 28, 76) */
export function getObsidianSpireSprite(): HTMLCanvasElement {
  const key = 'obsidian_spire';
  const hit = landmarkCache.get(key);
  if (hit) return hit;

  const s = new PixelArtSurface(56, 86);
  const cx = 28;
  const obs = makeRamp('#23202d');
  s.shadedPoly([[cx - 18, 76], [cx - 8, 16], [cx + 2, 8], [cx + 16, 38], [cx + 20, 76]], obs, (x, y, ry) => 0.4 + (1 - ry) * 0.25 + bayer2(x, y) * 0.1);
  // Glowing lava crack veins
  s.capsule(cx - 4, 28, cx + 2, 54, 1.3, [[220, 38, 38], [249, 115, 22]]);
  s.capsule(cx + 2, 54, cx - 6, 70, 1.1, [[249, 115, 22], [253, 224, 71]]);
  s.applyOutline([6, 6, 10]);
  const c = s.toCanvas();
  landmarkCache.set(key, c);
  return c;
}

