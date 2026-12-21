/**
 * PROJECT ECLIPSE — HD Pixel Art Held Weapon & Tool Sprites
 * Draws distinct pixel-art weapons and tools right in the player's hand:
 * - Tools: logging axe, battle axe, iron pickaxe, explorer shovel
 * - Weapons: silver claymore, shadow katana, frost halberd, eclipse reaver
 * (The default iron_greatsword uses the base knight sprite's black sword.)
 */

import { makeRamp, PixelArtSurface } from './PixelCanvasUtils.ts';

const WOOD = makeRamp('#7b5233');
const STEEL = makeRamp('#a8b4c4');
const SILVER = makeRamp('#dbeafe');
const DARK_IRON = makeRamp('#4b5263');
const CRIMSON = makeRamp('#dc2626');
const FROST = makeRamp('#38bdf8');

const cache = new Map<string, HTMLCanvasElement>();

export function getEquippedToolSprite(
  itemId: string,
  style?: string,
  classId?: string
): HTMLCanvasElement | null {
  if (!itemId) return null;

  const key = `${itemId}_${style ?? 'none'}_${classId ?? 'knight'}`;
  const hit = cache.get(key);
  if (hit) return hit;

  const s = new PixelArtSurface(36, 48);

  if (style === 'axe') {
    s.capsule(18, 43, 18, 12, 1.5, WOOD);
    s.rect(16, 33, 4, 2, [58, 38, 28]);
    s.rect(16, 37, 4, 2, [58, 38, 28]);
    const isBattle = itemId === 'battle_axe';
    const headRamp = isBattle ? DARK_IRON : STEEL;
    s.shadedPoly(
      [[19, 12], [29, 8], [32, 15], [29, 23], [19, 20]],
      headRamp,
      (_x, _y, ry) => 0.45 + (1 - ry) * 0.35
    );
    s.capsule(30, 10, 30, 21, 0.9, isBattle ? CRIMSON : [[226, 232, 240], [248, 250, 252]]);
    if (isBattle) {
      s.shadedPoly(
        [[17, 12], [7, 8], [4, 15], [7, 23], [17, 20]],
        headRamp,
        (_x, _y, ry) => 0.45 + (1 - ry) * 0.35
      );
      s.capsule(6, 10, 6, 21, 0.9, CRIMSON);
      s.shadedPoly([[15, 11], [18, 4], [21, 11]], STEEL, () => 0.78);
    } else {
      s.rect(13, 14, 4, 6, DARK_IRON[2]);
    }
    s.rect(16, 12, 4, 8, DARK_IRON[1]);
  } else if (style === 'pickaxe') {
    s.capsule(18, 43, 18, 12, 1.5, WOOD);
    s.rect(16, 33, 4, 2, [58, 38, 28]);
    s.shadedPoly(
      [[5, 20], [10, 13], [18, 11], [26, 13], [31, 20], [26, 17], [18, 16], [10, 17]],
      STEEL,
      (_x, _y, ry) => 0.55 + (1 - ry) * 0.3
    );
    s.rect(5, 19, 3, 2, [147, 197, 253], 255, false);
    s.rect(28, 19, 3, 2, [147, 197, 253], 255, false);
    s.rect(15, 11, 6, 6, DARK_IRON[1]);
  } else if (style === 'shovel') {
    s.capsule(18, 41, 18, 16, 1.5, WOOD);
    s.rect(14, 40, 8, 3, WOOD[1]);
    s.shadedPoly(
      [[12, 20], [24, 20], [24, 11], [18, 5], [12, 11]],
      STEEL,
      (_x, _y, ry) => 0.42 + (1 - ry) * 0.38
    );
    s.rect(17, 9, 2, 11, DARK_IRON[3]);
    s.capsule(13, 10, 18, 5, 0.8, [[241, 245, 249], [255, 255, 255]]);
    s.capsule(23, 10, 18, 5, 0.8, [[226, 232, 240], [248, 250, 252]]);
  } else if (itemId === 'silver_claymore') {
    s.capsule(18, 44, 18, 35, 1.4, WOOD);
    s.rect(11, 33, 14, 3, DARK_IRON[3]);
    s.rect(17, 43, 3, 3, [251, 191, 36]);
    s.shadedPoly([[15, 33], [16, 6], [18, 2], [20, 6], [21, 33]], SILVER, (_x, _y, ry) => 0.55 + (1 - ry) * 0.35);
    s.rect(17, 8, 2, 24, [255, 255, 255], 255, false);
  } else if (itemId === 'shadow_katana' || style === 'blade') {
    s.capsule(18, 44, 18, 34, 1.2, makeRamp('#1e202a'));
    s.rect(14, 33, 8, 2, [217, 119, 6]);
    s.capsule(18, 33, 21, 4, 1.6, DARK_IRON);
    s.capsule(19, 32, 22, 4, 0.8, CRIMSON);
  } else if (itemId === 'frost_halberd' || style === 'halberd') {
    s.capsule(18, 45, 18, 8, 1.4, makeRamp('#64748b'));
    s.shadedPoly([[16, 12], [18, 1], [20, 12]], FROST, () => 0.85);
    s.shadedPoly([[19, 10], [29, 8], [30, 18], [19, 22]], FROST, (_x, _y, ry) => 0.55 + (1 - ry) * 0.35);
    s.capsule(29, 9, 29, 18, 0.8, [[224, 242, 254], [255, 255, 255]]);
    s.rect(13, 12, 4, 3, SILVER[2]);
  } else if (itemId === 'eclipse_reaver') {
    s.capsule(18, 44, 18, 35, 1.5, makeRamp('#301014'));
    s.shadedPoly([[9, 34], [18, 31], [27, 34], [18, 37]], CRIMSON, () => 0.72);
    s.shadedPoly([[14, 33], [15, 5], [18, 1], [21, 5], [22, 33]], DARK_IRON, (_x, _y, ry) => 0.3 + (1 - ry) * 0.3);
    s.rect(17, 6, 2, 26, [248, 113, 113], 255, false);
    s.capsule(14, 30, 15, 7, 0.7, CRIMSON);
    s.capsule(22, 30, 21, 7, 0.7, CRIMSON);
  } else if (classId === 'blood_alchemist') {
    // Ornate crimson alchemy staff with glowing glass orb!
    s.capsule(18, 45, 18, 11, 1.4, makeRamp('#4a1f28'));
    s.shadedPoly([[13, 12], [18, 5], [23, 12], [18, 17]], makeRamp('#d4a33b'), () => 0.8);
    s.shadedEllipse(18, 11, 4, 4, CRIMSON, 0.45);
    s.px(17, 10, [255, 224, 232]);
  } else if (classId === 'shadow_blade') {
    // Curved cyan spirit-edged assassin blade
    s.capsule(18, 44, 18, 35, 1.2, makeRamp('#1b2030'));
    s.rect(14, 34, 8, 2, [148, 163, 184]);
    s.capsule(18, 34, 22, 7, 1.4, DARK_IRON);
    s.capsule(19, 32, 23, 7, 0.8, FROST);
  } else if (classId === 'runic_warden') {
    // Gleaming golden-inlaid runic greatsword
    s.capsule(18, 44, 18, 35, 1.4, makeRamp('#203b66'));
    s.rect(10, 33, 16, 3, [212, 163, 59]);
    s.shadedPoly([[14, 33], [15, 5], [18, 1], [21, 5], [22, 33]], SILVER, (_x, _y, ry) => 0.55 + (1 - ry) * 0.3);
    s.rect(17, 9, 2, 20, [253, 224, 71], 255, false);
  } else if (itemId === 'iron_greatsword' || style === 'greatsword') {
    // Classic heavy black-iron greatsword (layered independently — never doubled!)
    s.capsule(18, 44, 18, 35, 1.5, makeRamp('#1b1d26'));
    s.rect(10, 33, 16, 3, DARK_IRON[3]);
    s.rect(17, 43, 3, 3, STEEL[2]);
    s.shadedPoly([[14, 33], [15, 5], [18, 1], [21, 5], [22, 33]], DARK_IRON, (_x, _y, ry) => 0.36 + (1 - ry) * 0.35);
    s.rect(17, 6, 2, 25, STEEL[2], 255, false);
    s.px(18, 4, [241, 245, 249]);
  } else {
    return null;
  }

  s.applyOutline([6, 6, 10]);
  const c = s.toCanvas();
  cache.set(key, c);
  return c;
}
