/**
 * PROJECT ECLIPSE — HD Pixel Art Village Buildings & Environment Props
 * Pre-bakes rich gothic medieval pixel architecture (Day & Lit-Night variants)
 * for all 9 village facility types plus trees, ore veins, herbs, chests,
 * fountain, dungeon portals, rune switches, and wrought-iron streetlamps.
 */

import { BuildingDef, FacilityType, GatherNodeDef } from '../types.ts';
import {
  bayer2,
  hexToRgb,
  makeRamp,
  PixelArtSurface,
  RGB,
} from './PixelCanvasUtils.ts';

const buildingCache = new Map<string, HTMLCanvasElement>();
const propCache = new Map<string, HTMLCanvasElement>();

const STONE_BASE = makeRamp('#434857');
const DARK_TIMBER = makeRamp('#2f221b');
const OAK_DOOR = makeRamp('#4a2f1e');
const IRON_TRIM = makeRamp('#5e677a');
const GOLD_TRIM = makeRamp('#d97706');

/** Draw crisp leaded-glass window (warm amber glow at night) */
function drawGothicWindow(s: PixelArtSurface, x: number, y: number, w: number, h: number, lit: boolean, glowColor: RGB): void {
  // Stone frame
  s.rect(x - 2, y - 2, w + 4, h + 4, STONE_BASE[1]);
  s.rect(x - 1, y - 1, w + 2, h + 2, [14, 12, 18]);
  // Glass pane
  if (lit) {
    s.rect(x, y, w, h, glowColor, 255, false);
    s.rect(x + 2, y + 2, Math.max(2, w - 4), Math.max(2, h - 6), [255, 244, 198], 255, false);
  } else {
    s.rect(x, y, w, h, [32, 42, 62]);
    // Diagonal moonlight glint
    s.px(x + 2, y + 2, [148, 175, 210]);
    s.px(x + 3, y + 3, [120, 148, 185]);
  }
  // Leaded cross mullions
  const mx = x + Math.floor(w / 2);
  const my = y + Math.floor(h / 2);
  s.rect(mx, y, 1, h, [22, 18, 22]);
  s.rect(x, my, w, 1, [22, 18, 22]);
  // Stone sill
  s.rect(x - 3, y + h, w + 6, 3, STONE_BASE[3]);
}

/** Draw tiny hanging signboard pixel icon per facility */
function drawHangingSign(s: PixelArtSurface, x: number, y: number, facility: FacilityType, trim: RGB[]): void {
  // Iron bracket
  s.rect(x, y - 4, 18, 2, IRON_TRIM[2]);
  s.rect(x + 14, y - 2, 1, 4, IRON_TRIM[1]);
  s.rect(x + 6, y - 2, 1, 4, IRON_TRIM[1]);
  // Signboard wood frame
  s.rect(x + 3, y + 2, 15, 13, DARK_TIMBER[1]);
  s.rect(x + 4, y + 3, 13, 11, trim[0]);
  // Crisp pixel emblem
  const c = trim[4];
  if (facility === 'weapon_shop') {
    // Diagonal sword
    s.px(x + 7, y + 11, c); s.px(x + 8, y + 10, c); s.px(x + 9, y + 9, c);
    s.px(x + 10, y + 8, c); s.px(x + 11, y + 7, c); s.px(x + 12, y + 6, c);
    s.rect(x + 7, y + 9, 4, 1, GOLD_TRIM[3]);
  } else if (facility === 'armor_shop') {
    // Shield
    s.rect(x + 8, y + 5, 5, 6, c);
    s.px(x + 10, y + 11, c);
    s.px(x + 10, y + 7, trim[1]);
  } else if (facility === 'alchemy_shop') {
    // Glowing flask
    s.rect(x + 9, y + 5, 3, 2, c);
    s.rect(x + 8, y + 7, 5, 5, [232, 121, 249]);
  } else if (facility === 'blacksmith') {
    // Anvil
    s.rect(x + 7, y + 6, 7, 3, c);
    s.rect(x + 9, y + 9, 3, 2, c);
    s.rect(x + 7, y + 11, 7, 2, c);
  } else if (facility === 'inn') {
    // Warm beer mug
    s.rect(x + 8, y + 6, 5, 6, GOLD_TRIM[3]);
    s.rect(x + 8, y + 5, 5, 2, [255, 250, 235]);
  } else if (facility === 'guild') {
    // Eclipse star crest
    s.rect(x + 9, y + 5, 3, 7, GOLD_TRIM[4]);
    s.rect(x + 7, y + 7, 7, 3, GOLD_TRIM[4]);
  } else if (facility === 'storage') {
    // Chest lock
    s.rect(x + 7, y + 6, 7, 6, WOOD_RAMP_INLINE[2]);
    s.rect(x + 10, y + 8, 2, 2, GOLD_TRIM[4]);
  } else {
    // Coin pouch
    s.rect(x + 8, y + 6, 5, 6, GOLD_TRIM[3]);
  }
}

const WOOD_RAMP_INLINE = makeRamp('#784c2c');

export function getBuildingSprite(b: BuildingDef, litNight: boolean): HTMLCanvasElement {
  const key = `${b.id}_${litNight ? 'n' : 'd'}`;
  const hit = buildingCache.get(key);
  if (hit) return hit;

  const isGrand = b.facility === 'guild' || b.facility === 'inn';
  const padX = 28;
  const roofH = isGrand ? 68 : 54;
  const wallH = isGrand ? 66 : 56;
  const spriteW = b.w + padX * 2;
  const spriteH = roofH + wallH + 22;

  const s = new PixelArtSurface(spriteW, spriteH);
  const bx = padX;
  const roofTop = 16;
  const wallTop = roofTop + roofH - 8;

  const roofRamp = makeRamp(b.roofColor);
  const wallRamp = makeRamp(b.wallColor);
  const trimRamp = makeRamp(b.trimColor);
  const winGlow: RGB = b.facility === 'alchemy_shop' ? [216, 118, 255] : [251, 191, 36];

  // Tall stone chimney for blacksmith / inn / houses
  if (b.facility === 'blacksmith' || b.facility === 'inn' || b.facility === 'house') {
    const chX = bx + b.w - 30;
    s.stoneWall(chX, 2, 20, roofH + 14, STONE_BASE, 99);
    s.rect(chX - 2, 2, 24, 4, STONE_BASE[3]);
    s.rect(chX + 3, 2, 14, 2, [18, 12, 14]);
  }

  // Main front wall — dressed stone base + half-timbered plaster upper wall
  s.stoneWall(bx, wallTop + wallH - 18, b.w, 18, STONE_BASE, b.x);
  if (b.facility === 'guild' || b.facility === 'storage') {
    s.stoneWall(bx, wallTop, b.w, wallH - 18, wallRamp, b.x + 17);
  } else {
    // Textured plaster/stone facade
    for (let y = wallTop; y < wallTop + wallH - 18; y++) {
      for (let x = bx; x < bx + b.w; x++) {
        const d = bayer2(x, y) * 0.1 + ((x - bx) / b.w) * -0.14;
        const ri = Math.max(1, Math.min(wallRamp.length - 1, Math.floor((0.56 + d) * wallRamp.length)));
        s.px(x, y, wallRamp[ri]);
      }
    }
    // Half-timbered vertical & diagonal framing
    s.rect(bx, wallTop, 5, wallH - 16, DARK_TIMBER[1]);
    s.rect(bx + b.w - 5, wallTop, 5, wallH - 16, DARK_TIMBER[1]);
    s.rect(bx, wallTop + 2, b.w, 4, DARK_TIMBER[0]);
    s.rect(bx, wallTop + Math.floor((wallH - 18) * 0.55), b.w, 4, DARK_TIMBER[1]);
    s.capsule(bx + 4, wallTop + 6, bx + 20, wallTop + 22, 1.5, DARK_TIMBER);
    s.capsule(bx + b.w - 4, wallTop + 6, bx + b.w - 20, wallTop + 22, 1.5, DARK_TIMBER);
  }

  // Arched Gothic Oak Door with iron hinges & stone threshold
  const doorW = isGrand ? 30 : 24;
  const doorH = isGrand ? 38 : 32;
  const doorX = Math.round(bx + b.w * 0.5 - doorW * 0.5);
  const doorY = wallTop + wallH - doorH;
  s.stoneWall(doorX - 5, doorY - 5, doorW + 10, doorH + 5, STONE_BASE, 42);
  s.rect(doorX, doorY, doorW, doorH, OAK_DOOR[1]);
  // Vertical oak planks
  for (let px = doorX + 4; px < doorX + doorW; px += 5) {
    s.rect(px, doorY, 1, doorH, OAK_DOOR[0]);
  }
  // Iron strap hinges & brass knocker
  s.rect(doorX + 1, doorY + 8, 9, 2, IRON_TRIM[2]);
  s.rect(doorX + 1, doorY + 22, 9, 2, IRON_TRIM[2]);
  s.rect(doorX + doorW - 6, doorY + Math.floor(doorH * 0.52), 3, 3, GOLD_TRIM[4]);
  // Stone doorstep
  s.rect(doorX - 8, wallTop + wallH, doorW + 16, 6, STONE_BASE[2]);
  s.rect(doorX - 8, wallTop + wallH, doorW + 16, 2, STONE_BASE[3]);

  // Windows (glow warmly at night!)
  drawGothicWindow(s, bx + 16, wallTop + 14, 18, 22, litNight, winGlow);
  drawGothicWindow(s, bx + b.w - 34, wallTop + 14, 18, 22, litNight, winGlow);

  // Scalloped dark-fantasy shingle roof
  const rOver = 12;
  s.shingleRoof(bx - rOver, roofTop + 12, b.w + rOver * 2, roofH - 16, roofRamp, b.y);
  // Peaked roof ridge beam & trim crest
  s.rect(bx - rOver - 2, roofTop + 8, b.w + rOver * 2 + 4, 5, trimRamp[2]);
  s.rect(bx - rOver - 2, roofTop + 8, b.w + rOver * 2 + 4, 2, trimRamp[4]);
  // Front roof eaves shadow
  s.rect(bx - rOver, wallTop, b.w + rOver * 2, 4, [8, 8, 12], 190, false);

  // Special ornate facade details per building type
  if (b.facility === 'guild') {
    // Central grand gothic gable + glowing rose window + twin crimson banners
    const gx = Math.round(bx + b.w * 0.5);
    s.shadedPoly(
      [[gx - 34, roofTop + 26], [gx, roofTop - 4], [gx + 34, roofTop + 26]],
      roofRamp,
      (x, y, ry) => 0.72 - ry * 0.25 + bayer2(x, y) * 0.1
    );
    s.shadedEllipse(gx, roofTop + 20, 12, 12, litNight ? makeRamp('#fbbf24') : makeRamp('#6366f1'), 0.2);
    s.rect(gx - 1, roofTop + 8, 2, 24, IRON_TRIM[1]);
    s.rect(gx - 12, roofTop + 19, 24, 2, IRON_TRIM[1]);
    // Hanging guild banners
    s.rect(doorX - 18, wallTop + 6, 10, 26, makeRamp('#7f1d1d')[2]);
    s.rect(doorX + doorW + 8, wallTop + 6, 10, 26, makeRamp('#7f1d1d')[2]);
    s.px(doorX - 13, wallTop + 14, GOLD_TRIM[4]);
    s.px(doorX + doorW + 13, wallTop + 14, GOLD_TRIM[4]);
  } else if (b.facility === 'weapon_shop') {
    // Outdoor weapon rack displaying pixel swords
    const rx = bx - 22;
    const ry = wallTop + wallH - 22;
    s.rect(rx, ry, 20, 3, WOOD_RAMP_INLINE[2]);
    s.rect(rx + 2, ry - 18, 2, 22, IRON_TRIM[3]);
    s.rect(rx + 8, ry - 22, 2, 26, IRON_TRIM[4]);
    s.rect(rx + 14, ry - 16, 2, 20, IRON_TRIM[2]);
    s.rect(rx + 5, ry - 6, 8, 2, GOLD_TRIM[3]);
  } else if (b.facility === 'armor_shop') {
    // Outdoor armor mannequin with gleaming silver plate
    const ax = bx + b.w + 6;
    const ay = wallTop + wallH - 26;
    s.rect(ax + 6, ay, 3, 26, WOOD_RAMP_INLINE[1]);
    s.shadedEllipse(ax + 7.5, ay + 8, 7, 8, IRON_TRIM, 0.2);
    s.shadedEllipse(ax + 7.5, ay + 2, 4, 4, IRON_TRIM, 0.25);
  } else if (b.facility === 'blacksmith') {
    // Outdoor iron anvil + glowing forge coal barrel
    const ax = bx - 22;
    const ay = wallTop + wallH - 12;
    s.rect(ax, ay + 6, 16, 6, WOOD_RAMP_INLINE[1]);
    s.rect(ax - 2, ay, 20, 6, IRON_TRIM[2]);
    s.rect(ax - 2, ay, 20, 2, IRON_TRIM[4]);
    // Glowing embers next to forge door
    s.rect(bx + b.w + 4, ay, 14, 12, IRON_TRIM[1]);
    s.rect(bx + b.w + 6, ay - 2, 10, 4, [249, 115, 22], 255, false);
    s.rect(bx + b.w + 8, ay - 4, 6, 3, [254, 240, 138], 255, false);
  } else if (b.facility === 'inn') {
    // Tavern stacked ale barrels outside
    const ax = bx + b.w + 5;
    const ay = wallTop + wallH - 18;
    s.shadedEllipse(ax + 8, ay + 9, 8, 9, WOOD_RAMP_INLINE, 0.1);
    s.rect(ax, ay + 5, 16, 2, IRON_TRIM[1]);
    s.rect(ax, ay + 12, 16, 2, IRON_TRIM[1]);
  } else if (b.facility === 'item_shop' || b.facility === 'storage') {
    // Stacked supply crates
    const ax = bx - 20;
    const ay = wallTop + wallH - 14;
    s.rect(ax, ay, 16, 14, WOOD_RAMP_INLINE[2]);
    s.rect(ax + 1, ay + 1, 14, 12, WOOD_RAMP_INLINE[1]);
    s.capsule(ax + 2, ay + 2, ax + 14, ay + 12, 0.8, WOOD_RAMP_INLINE);
  }

  // Hanging iron facility signboard
  if (b.facility !== 'house') {
    drawHangingSign(s, bx + b.w - 6, wallTop + 26, b.facility, trimRamp);
  }

  s.applyOutline([6, 6, 10]);
  const canvas = s.toCanvas();
  buildingCache.set(key, canvas);
  return canvas;
}

/** Pre-baked HD pixel art gnarled tree (oak / frost pine / elven) */
export function getTreeSprite(foliageColor: string, variant = 0): HTMLCanvasElement {
  const key = `tree_${foliageColor}_${variant}`;
  const hit = propCache.get(key);
  if (hit) return hit;

  const s = new PixelArtSurface(76, 92);
  const cx = 38;
  const base = 82;
  const bark = makeRamp('#473021');
  const leaf = makeRamp(foliageColor);

  // Exposed roots & gnarled bark trunk
  s.capsule(cx - 8, base - 2, cx - 2, base - 16, 3.2, bark);
  s.capsule(cx + 8, base - 2, cx + 2, base - 16, 3.2, bark);
  s.capsule(cx, base - 6, cx + (variant % 2 ? 2 : -2), base - 40, 6.2, bark, -0.05);
  s.capsule(cx, base - 30, cx - 14, base - 48, 3.2, bark);
  s.capsule(cx, base - 32, cx + 14, base - 48, 3.2, bark);

  // Multi-tier shaded pixel leaf canopy clusters with dithered foliage
  s.shadedEllipse(cx - 14, base - 48, 16, 14, leaf, -0.08, true);
  s.shadedEllipse(cx + 14, base - 46, 15, 13, leaf, -0.14, true);
  s.shadedEllipse(cx, base - 58, 22, 18, leaf, 0.04, true);
  s.shadedEllipse(cx - 7, base - 64, 14, 11, leaf, 0.14, true);
  s.shadedEllipse(cx + 8, base - 60, 11, 9, leaf, 0.08, true);

  s.applyOutline([6, 6, 10]);
  const c = s.toCanvas();
  propCache.set(key, c);
  return c;
}

/** Pre-baked HD pixel art ore crystal vein, herb cluster, or fishing ripple node */
export function getGatherNodeSprite(gn: GatherNodeDef): HTMLCanvasElement {
  const key = `gn_${gn.kind}_${gn.itemId}`;
  const hit = propCache.get(key);
  if (hit) return hit;

  if (gn.kind === 'tree') return getTreeSprite(gn.itemId === 'frost_pine' ? '#2c7da0' : '#2d6a3e', 1);

  const s = new PixelArtSurface(56, 56);
  const cx = 28;
  const base = 44;

  if (gn.kind === 'ore') {
    const rock = makeRamp('#475569');
    const crystal = gn.itemId === 'silver_ore'
      ? makeRamp('#cbd5e1')
      : gn.itemId === 'eclipse_shard'
      ? makeRamp('#e11d48')
      : makeRamp('#94a3b8');
    // Craggy boulder base
    s.shadedEllipse(cx, base - 8, 18, 12, rock, -0.05, true);
    s.shadedEllipse(cx - 10, base - 4, 10, 7, rock, -0.1);
    // Faceted crystal shards jutting out
    s.shadedPoly([[cx - 9, base - 10], [cx - 14, base - 28], [cx - 4, base - 16]], crystal, () => 0.78);
    s.shadedPoly([[cx, base - 12], [cx + 4, base - 34], [cx + 11, base - 14]], crystal, () => 0.88);
    s.shadedPoly([[cx + 8, base - 8], [cx + 18, base - 22], [cx + 15, base - 6]], crystal, () => 0.65);
  } else if (gn.kind === 'herb') {
    const leaf = makeRamp('#15803d');
    const petal = gn.itemId === 'moon_bloom'
      ? makeRamp('#60a5fa')
      : gn.itemId === 'soul_fern'
      ? makeRamp('#c084fc')
      : makeRamp('#ef4444');
    s.capsule(cx - 6, base - 2, cx - 12, base - 16, 2.2, leaf);
    s.capsule(cx, base - 2, cx + 1, base - 22, 2.4, leaf);
    s.capsule(cx + 6, base - 2, cx + 13, base - 15, 2.2, leaf);
    s.shadedEllipse(cx - 12, base - 18, 4.5, 4.5, petal, 0.25);
    s.shadedEllipse(cx + 1, base - 24, 5.2, 5.2, petal, 0.3);
    s.shadedEllipse(cx + 13, base - 17, 4.2, 4.2, petal, 0.2);
  }

  s.applyOutline([6, 6, 10]);
  const c = s.toCanvas();
  propCache.set(key, c);
  return c;
}

/** Pre-baked HD pixel art ornate treasure chest */
export function getChestSprite(opened: boolean, hidden: boolean, sealed: boolean): HTMLCanvasElement {
  const key = `chest_${opened}_${hidden}_${sealed}`;
  const hit = propCache.get(key);
  if (hit) return hit;

  const s = new PixelArtSurface(48, 44);
  const wood = hidden ? makeRamp('#581c87') : makeRamp('#6b3f1d');
  const band = sealed ? IRON_TRIM : GOLD_TRIM;

  // Chest body
  s.rect(10, 20, 28, 16, wood[1]);
  s.rect(10, 20, 28, 4, wood[2]);
  // Iron/gold vertical straps
  s.rect(13, 20, 3, 16, band[2]);
  s.rect(32, 20, 3, 16, band[2]);

  if (opened) {
    // Open lid folded back + glittering coins inside
    s.rect(9, 10, 30, 10, wood[0]);
    s.rect(12, 18, 24, 5, GOLD_TRIM[4]);
  } else {
    // Domed locked lid
    s.shadedPoly([[9, 20], [12, 12], [36, 12], [39, 20]], wood, (x, y, ry) => 0.65 - ry * 0.2);
    s.rect(13, 12, 3, 8, band[3]);
    s.rect(32, 12, 3, 8, band[3]);
    s.rect(21, 18, 6, 7, band[4]);
    s.rect(23, 20, 2, 3, [20, 14, 18]);
  }

  s.applyOutline([6, 6, 10]);
  const c = s.toCanvas();
  propCache.set(key, c);
  return c;
}

/** Pre-baked HD pixel art carved stone dungeon archway portal */
export function getDungeonArchSprite(): HTMLCanvasElement {
  const key = 'dungeon_arch';
  const hit = propCache.get(key);
  if (hit) return hit;

  const s = new PixelArtSurface(96, 92);
  // Outer gothic carved stone masonry arch
  s.stoneWall(12, 16, 72, 68, STONE_BASE, 55);
  // Carve dark inner portal cavity
  s.rect(26, 30, 44, 54, [8, 6, 14], 255, false);
  s.shadedEllipse(48, 34, 22, 14, [[8, 6, 14], [12, 8, 18]]);
  // Stepped stone pediment & skull keystone
  s.rect(8, 10, 80, 9, STONE_BASE[2]);
  s.rect(8, 10, 80, 2, STONE_BASE[4]);
  s.shadedEllipse(48, 20, 6, 6.5, makeRamp('#cbd5e1'), 0.12);
  s.px(46, 20, [220, 38, 38], 255, false);
  s.px(50, 20, [220, 38, 38], 255, false);
  // Twin wrought-iron braziers flanking doorway
  s.rect(14, 62, 10, 8, IRON_TRIM[1]);
  s.rect(15, 56, 8, 6, [239, 68, 68], 255, false);
  s.rect(17, 54, 4, 4, [254, 240, 138], 255, false);
  s.rect(72, 62, 10, 8, IRON_TRIM[1]);
  s.rect(73, 56, 8, 6, [239, 68, 68], 255, false);
  s.rect(75, 54, 4, 4, [254, 240, 138], 255, false);

  s.applyOutline([6, 6, 10]);
  const c = s.toCanvas();
  propCache.set(key, c);
  return c;
}

/** Pre-baked HD pixel art wrought-iron streetlamp */
export function getLampSprite(lit: boolean): HTMLCanvasElement {
  const key = `lamp_${lit}`;
  const hit = propCache.get(key);
  if (hit) return hit;

  const s = new PixelArtSurface(28, 56);
  s.rect(12, 16, 4, 34, IRON_TRIM[1]);
  s.rect(9, 46, 10, 5, IRON_TRIM[2]);
  s.rect(8, 12, 12, 4, IRON_TRIM[2]);
  s.rect(9, 6, 10, 7, lit ? [254, 240, 138] : [71, 85, 105], 255, false);
  s.rect(8, 4, 12, 3, IRON_TRIM[3]);
  s.applyOutline([6, 6, 10]);
  const c = s.toCanvas();
  propCache.set(key, c);
  return c;
}

/** Pre-baked HD pixel art town square stone fountain */
export function getFountainSprite(): HTMLCanvasElement {
  const key = 'town_fountain';
  const hit = propCache.get(key);
  if (hit) return hit;

  const s = new PixelArtSurface(88, 72);
  s.shadedEllipse(44, 46, 36, 19, STONE_BASE, 0.05);
  s.shadedEllipse(44, 45, 29, 13, makeRamp('#1d4ed8'), 0.15);
  s.capsule(44, 44, 44, 20, 6.5, STONE_BASE, 0.18);
  s.shadedEllipse(44, 20, 13, 6, STONE_BASE, 0.2);
  s.shadedEllipse(44, 19, 8, 3, makeRamp('#60a5fa'), 0.25);
  s.rect(42, 12, 4, 7, [191, 219, 254], 255, false);

  s.applyOutline([6, 6, 10]);
  const c = s.toCanvas();
  propCache.set(key, c);
  return c;
}

/** Pre-baked HD pixel art dungeon rune puzzle obelisk */
export function getSwitchObeliskSprite(active: boolean, accentHex: string): HTMLCanvasElement {
  const key = `obelisk_${active}_${accentHex}`;
  const hit = propCache.get(key);
  if (hit) return hit;

  const s = new PixelArtSurface(48, 64);
  const accent = active ? makeRamp('#fbbf24') : makeRamp(accentHex);
  s.stoneWall(14, 14, 20, 42, STONE_BASE, 17);
  s.shadedPoly([[14, 14], [24, 4], [34, 14]], STONE_BASE, () => 0.72);
  // Glowing vertical rune line
  s.rect(22, 18, 4, 28, accent[3], 255, false);
  s.rect(19, 26, 10, 3, accent[4], 255, false);

  s.applyOutline([6, 6, 10]);
  const c = s.toCanvas();
  propCache.set(key, c);
  return c;
}
