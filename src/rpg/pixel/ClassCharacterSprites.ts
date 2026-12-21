/**
 * PROJECT ECLIPSE — Distinct HD Pixel Art Class Character Sprites
 * Provides genuinely different character silhouettes, armor, headgear, capes,
 * belts, pauldrons, and accessories for non-default classes across 8 directions
 * and animated poses (NOT palette swaps of the knight sprite!).
 *
 * All 4 classes are rendered WITHOUT any baked-in weapon so that equipping
 * any sword, greatsword, katana, halberd, axe, pickaxe, or shovel renders
 * cleanly as a single separate weapon layer with ZERO duplicate swords!
 *
 * - eclipse_knight : Black medieval plate knight, fully enclosed dark helm
 *                    with glowing crimson visor eyes, silver filigree trim,
 *                    tattered billowing black cloak, belt gear, dark aura.
 * - shadow_blade   : Pointed assassin hood, face mask, cyan slit eyes, twin
 *                    fluttering scarf tails, sleek brigandine, dagger harness,
 *                    swallowtail cloak, agile crouched stance.
 * - blood_alchemist: Wide-brimmed gothic hat with brass band & crimson jewel,
 *                    brass monocle/goggles, upturned stiff collar, long flared
 *                    scholar coat with gold trim, potion vial belt & satchel,
 *                    floating crimson orb.
 * - runic_warden   : Towering broad-shouldered crusader, winged/crested
 *                    greathelm with golden T-visor, massive layered pauldrons,
 *                    fur-lined royal mantle, glowing rune tabard, kite buckler.
 */

import {
  AnimState,
  CHARACTER_PIVOT_X,
  CHARACTER_PIVOT_Y,
  Direction8,
  FRAME_SIZE,
} from '../../game/data/namelessCharacterData.ts';
import { PlayerClassId } from '../types.ts';
import { makeRamp, PixelArtSurface, RGB } from './PixelCanvasUtils.ts';

// Rich dark-fantasy material ramps
const SKIN_PALE = makeRamp('#cdb8ab');
const IRON_DARK = makeRamp('#222736');
const STEEL = makeRamp('#64748b');
const SILVER = makeRamp('#cbd5e1');
const GOLD = makeRamp('#d4a33b');
const GOLD_GLOW: RGB = [253, 224, 71];
const CYAN_GLOW: RGB = [56, 189, 248];
const CYAN_BRIGHT: RGB = [224, 242, 254];
const CRIMSON_GLOW: RGB = [244, 63, 94];
const CRIMSON_BRIGHT: RGB = [255, 205, 218];
const LEATHER = makeRamp('#3b271e');
const LEATHER_DARK = makeRamp('#211510');
const SHADOW_CLOTH = makeRamp('#1b2030');
const SHADOW_SCARF = makeRamp('#144761');
const ALCH_COAT = makeRamp('#4a1420');
const ALCH_DARK = makeRamp('#1e1419');
const ALCH_HAT = makeRamp('#1c1721');
const WARDEN_PLATE = makeRamp('#8b9bb4');
const WARDEN_BLUE = makeRamp('#203b66');
const FUR_CREAM = makeRamp('#b8ada0');
const VIAL_GREEN: RGB = [74, 222, 128];

const spriteCache = new Map<string, HTMLCanvasElement>();

interface PoseState {
  bobY: number;
  leanX: number;
  legStride: number;
  armSwing: number;
  scarfWave: number;
  attackRaise: boolean;
  castRaise: boolean;
  crouchY: number;
  drinkRaise: boolean;
  blockBrace: boolean;
}

function computePose(state: AnimState, frame: number): PoseState {
  const f = Math.floor(frame);
  const t = (f / 8) * Math.PI * 2;
  switch (state) {
    case AnimState.WALK:
      return {
        bobY: Math.round(Math.abs(Math.sin(t * 2)) * -2),
        leanX: 1,
        legStride: Math.round(Math.sin(t) * 6),
        armSwing: Math.round(Math.sin(t) * 5),
        scarfWave: Math.round(Math.sin(t * 2) * 3) + 2,
        attackRaise: false,
        castRaise: false,
        crouchY: 0,
        drinkRaise: false,
        blockBrace: false,
      };
    case AnimState.RUN:
      return {
        bobY: Math.round(Math.abs(Math.sin(t * 2)) * -3),
        leanX: 3,
        legStride: Math.round(Math.sin(t) * 9),
        armSwing: Math.round(Math.sin(t) * 7),
        scarfWave: Math.round(Math.sin(t * 2) * 4) + 5,
        attackRaise: false,
        castRaise: false,
        crouchY: 1,
        drinkRaise: false,
        blockBrace: false,
      };
    case AnimState.SPRINT:
      return {
        bobY: Math.round(Math.abs(Math.sin(t * 2)) * -4),
        leanX: 5,
        legStride: Math.round(Math.sin(t) * 11),
        armSwing: Math.round(Math.sin(t) * 9),
        scarfWave: Math.round(Math.sin(t * 2) * 5) + 8,
        attackRaise: false,
        castRaise: false,
        crouchY: 3,
        drinkRaise: false,
        blockBrace: false,
      };
    case AnimState.DODGE:
      return {
        bobY: 4,
        leanX: 7,
        legStride: 8,
        armSwing: -6,
        scarfWave: 10,
        attackRaise: false,
        castRaise: false,
        crouchY: 6,
        drinkRaise: false,
        blockBrace: false,
      };
    case AnimState.ATTACK_01:
    case AnimState.ATTACK_02:
    case AnimState.ATTACK_03:
    case AnimState.HEAVY_ATTACK:
    case AnimState.CHARGED_ATTACK:
      return {
        bobY: 1,
        leanX: 4,
        legStride: 6,
        armSwing: -8,
        scarfWave: 6,
        attackRaise: true,
        castRaise: false,
        crouchY: 2,
        drinkRaise: false,
        blockBrace: false,
      };
    case AnimState.CAST_SKILL:
      return {
        bobY: -2,
        leanX: -1,
        legStride: 3,
        armSwing: 0,
        scarfWave: 5 + (f % 3),
        attackRaise: false,
        castRaise: true,
        crouchY: 0,
        drinkRaise: false,
        blockBrace: false,
      };
    case AnimState.BLOCK:
    case AnimState.PARRY:
      return {
        bobY: 2,
        leanX: -1,
        legStride: 4,
        armSwing: -4,
        scarfWave: 2,
        attackRaise: false,
        castRaise: false,
        crouchY: 3,
        drinkRaise: false,
        blockBrace: true,
      };
    case AnimState.DRINK_POTION:
      return {
        bobY: 0,
        leanX: 0,
        legStride: 0,
        armSwing: 0,
        scarfWave: 1,
        attackRaise: false,
        castRaise: false,
        crouchY: 0,
        drinkRaise: true,
        blockBrace: false,
      };
    case AnimState.PICKUP:
    case AnimState.INTERACT:
      return {
        bobY: 2,
        leanX: 3,
        legStride: 3,
        armSwing: 6,
        scarfWave: 2,
        attackRaise: false,
        castRaise: false,
        crouchY: state === AnimState.PICKUP ? 6 : 1,
        drinkRaise: false,
        blockBrace: false,
      };
    case AnimState.HIT:
    case AnimState.HIT_BACK:
    case AnimState.KNOCKBACK:
      return {
        bobY: 1,
        leanX: -4,
        legStride: 5,
        armSwing: -5,
        scarfWave: -4,
        attackRaise: false,
        castRaise: false,
        crouchY: 2,
        drinkRaise: false,
        blockBrace: false,
      };
    default: {
      // Gentle breathing idle
      const idlePhase = (f % 4);
      const breath = idlePhase === 1 || idlePhase === 2 ? -1 : 0;
      const sway = idlePhase === 0 ? 0 : idlePhase === 1 ? 2 : idlePhase === 2 ? 3 : 1;
      return {
        bobY: breath,
        leanX: 0,
        legStride: 0,
        armSwing: 0,
        scarfWave: sway,
        attackRaise: false,
        castRaise: false,
        crouchY: 0,
        drinkRaise: false,
        blockBrace: false,
      };
    }
  }
}

interface DirInfo {
  isBack: boolean;
  isSide: boolean;
  isDiag: boolean;
  flipX: boolean;
}

function getDirInfo(dir: Direction8): DirInfo {
  switch (dir) {
    case Direction8.S:  return { isBack: false, isSide: false, isDiag: false, flipX: false };
    case Direction8.SE: return { isBack: false, isSide: false, isDiag: true,  flipX: false };
    case Direction8.E:  return { isBack: false, isSide: true,  isDiag: false, flipX: false };
    case Direction8.NE: return { isBack: true,  isSide: false, isDiag: true,  flipX: false };
    case Direction8.N:  return { isBack: true,  isSide: false, isDiag: false, flipX: false };
    case Direction8.NW: return { isBack: true,  isSide: false, isDiag: true,  flipX: true };
    case Direction8.W:  return { isBack: false, isSide: true,  isDiag: false, flipX: true };
    case Direction8.SW: return { isBack: false, isSide: false, isDiag: true,  flipX: true };
  }
}

/**
 * Draw Shadow Blade (그림자 검사) — sleek hooded assassin silhouette
 */
function buildShadowBlade(s: PixelArtSurface, p: PoseState, d: DirInfo): void {
  const cx = CHARACTER_PIVOT_X;
  const feetY = CHARACTER_PIVOT_Y;
  const hipY = feetY - 19 + p.bobY + p.crouchY;
  const chestY = hipY - 16;
  const headY = chestY - 12;
  const lean = d.isSide ? p.leanX : d.isDiag ? Math.round(p.leanX * 0.6) : 0;

  // Flowing twin swallowtail cloak & scarf behind body
  if (!d.isBack) {
    const sw = p.scarfWave;
    s.shadedPoly(
      [
        [cx - 12 + lean, chestY + 2],
        [cx + 10 + lean, chestY + 2],
        [cx + 14 - sw * 0.5, feetY - 9],
        [cx + 4 - sw * 0.3, feetY - 16],
        [cx - 10 - sw * 0.6, feetY - 7],
      ],
      SHADOW_CLOTH,
      (_, __, ry) => 0.58 - ry * 0.38
    );
    // Long fluttering cyan-teal assassin scarf tail trailing sideways/back
    s.shadedPoly(
      [
        [cx - 5 + lean, chestY - 1],
        [cx - 20 - sw * 1.1, chestY + 4 + Math.round(sw * 0.4)],
        [cx - 24 - sw * 1.3, chestY + 9 + Math.round(sw * 0.5)],
        [cx - 6 + lean, chestY + 6],
      ],
      SHADOW_SCARF,
      (_, __, ry) => 0.72 - ry * 0.35
    );
  }

  // Agile legs (slim boots + wrapped shin guards)
  const stride = d.isSide ? p.legStride : d.isDiag ? Math.round(p.legStride * 0.7) : 0;
  const yStride = !d.isSide ? Math.round(p.legStride * 0.45) : 0;
  const legSpread = d.isSide ? 2 : 5;
  // Back leg
  s.capsule(cx - legSpread + lean * 0.4, hipY, cx - legSpread - stride, feetY - 2 - Math.max(0, -yStride), 3.4, IRON_DARK, -0.1);
  s.rect(cx - legSpread - stride - 3, feetY - 5 - Math.max(0, -yStride), 7, 5, LEATHER_DARK[2]);
  // Front leg
  s.capsule(cx + legSpread + lean * 0.4, hipY, cx + legSpread + stride, feetY - 2 - Math.max(0, yStride), 3.6, SHADOW_CLOTH, 0.08);
  s.rect(cx + legSpread + stride - 3, feetY - 5 - Math.max(0, yStride), 8, 5, LEATHER[2]);
  // Silver knee strap accent
  s.rect(cx + legSpread + Math.round(stride * 0.5) - 2, hipY + 8, 5, 2, SILVER[3]);

  // Narrow agile torso (fitted shadow brigandine)
  const torsoW = d.isSide ? 7.5 : 9.5;
  s.shadedEllipse(cx + lean, chestY + 8, torsoW, 10, SHADOW_CLOTH, 0.08, true);
  // Cross leather harness straps
  s.capsule(cx - torsoW + 1 + lean, chestY + 1, cx + torsoW - 2 + lean, hipY - 2, 1.4, LEATHER);
  if (!d.isSide) {
    s.capsule(cx + torsoW - 1 + lean, chestY + 1, cx - torsoW + 2 + lean, hipY - 2, 1.4, LEATHER);
  }
  // Waist sash & silver throwing dagger sheath
  s.rect(cx - torsoW + lean, hipY - 3, torsoW * 2, 4, SHADOW_SCARF[2]);
  s.rect(cx - 2 + lean, hipY - 3, 4, 4, SILVER[3]);
  // Belt throwing dagger handle peeking on hip
  s.rect(cx - torsoW - 2 + lean, hipY - 2, 4, 8, STEEL[2]);
  s.px(cx - torsoW - 1 + lean, hipY - 3, CYAN_GLOW);

  // Curved crescent shoulder pauldrons
  s.shadedEllipse(cx - torsoW + lean, chestY + 1, 5.2, 3.6, STEEL, 0.25);
  s.shadedEllipse(cx + torsoW + lean, chestY + 1, 5.2, 3.6, STEEL, 0.15);
  // Wrap-around scarf collar
  s.shadedEllipse(cx + lean, chestY - 2, torsoW + 1, 3.8, SHADOW_SCARF, 0.15);

  // Arms (sleek bracers + fingerless gloves)
  const armY = p.castRaise ? chestY - 11 : p.attackRaise ? chestY - 4 : hipY - 2;
  const armXOff = p.castRaise ? 12 : p.attackRaise ? 14 : 3;
  // Back arm
  s.capsule(cx - torsoW + lean, chestY + 2, cx - torsoW - armXOff * 0.5 + lean, armY - p.armSwing * 0.4, 2.8, SHADOW_CLOTH, -0.05);
  // Front arm
  s.capsule(cx + torsoW + lean, chestY + 2, cx + torsoW + armXOff + lean, armY + p.armSwing * 0.4, 3.0, SHADOW_CLOTH, 0.15);
  if (p.drinkRaise) {
    s.rect(cx + 6 + lean, headY + 4, 4, 6, CRIMSON_GLOW);
  }

  // Distinct pointed assassin hood (NOT a knight helmet!)
  s.shadedEllipse(cx + lean, headY + 2, 8.2, 8.6, SHADOW_CLOTH, 0.12);
  // Tall pointed hood tip curving backward
  s.shadedPoly(
    [
      [cx - 6 + lean, headY - 3],
      [cx + 5 + lean, headY - 5],
      [cx - 11 - (d.isSide ? 4 : 1) + lean, headY - 15],
      [cx - 9 + lean, headY - 1],
    ],
    SHADOW_CLOTH,
    (_, __, ry) => 0.35 + (1 - ry) * 0.38
  );
  // Hood silver trim edge
  if (!d.isBack) {
    // Dark recessed shadow inside hood
    s.shadedEllipse(cx + (d.isSide ? 2 : 0) + lean, headY + 2, 5.2, 5.6, IRON_DARK, -0.35);
    // Lower face dark cloth mask
    s.rect(cx - 4 + (d.isSide ? 2 : 0) + lean, headY + 3, 8, 4, SHADOW_SCARF[1]);
    // Glowing narrow cyan assassin eyes
    if (d.isSide) {
      s.rect(cx + 3 + lean, headY + 1, 3, 1, CYAN_GLOW);
      s.px(cx + 4 + lean, headY + 1, CYAN_BRIGHT);
    } else {
      s.rect(cx - 4 + lean, headY + 1, 2, 1, CYAN_GLOW);
      s.rect(cx + 2 + lean, headY + 1, 2, 1, CYAN_GLOW);
      s.px(cx - 3 + lean, headY + 1, CYAN_BRIGHT);
      s.px(cx + 2 + lean, headY + 1, CYAN_BRIGHT);
    }
  } else {
    // Back of cloak & flowing twin tails covering back
    const sw = p.scarfWave;
    s.shadedPoly(
      [
        [cx - 11 + lean, chestY - 1],
        [cx + 11 + lean, chestY - 1],
        [cx + 14 + sw * 0.3, feetY - 8],
        [cx + 3, feetY - 17],
        [cx - 2, feetY - 17],
        [cx - 14 - sw * 0.3, feetY - 8],
      ],
      SHADOW_CLOTH,
      (_, __, ry) => 0.62 - ry * 0.36
    );
    // Twin cyan scarf tails flowing prominently from back collar
    s.shadedPoly(
      [
        [cx - 4 + lean, chestY - 1],
        [cx + 4 + lean, chestY - 1],
        [cx + 11 + sw * 0.6, hipY + 8],
        [cx + 5 + sw * 0.4, hipY + 10],
        [cx, hipY + 1],
        [cx - 7 - sw * 0.5, hipY + 12],
        [cx - 12 - sw * 0.6, hipY + 9],
      ],
      SHADOW_SCARF,
      (_, __, ry) => 0.72 - ry * 0.32
    );
  }
}

/**
 * Draw Blood Alchemist (혈액 연금술사) — wide-brimmed gothic hat & long flared scholar coat
 */
function buildBloodAlchemist(s: PixelArtSurface, p: PoseState, d: DirInfo): void {
  const cx = CHARACTER_PIVOT_X;
  const feetY = CHARACTER_PIVOT_Y;
  const hipY = feetY - 18 + p.bobY + p.crouchY;
  const chestY = hipY - 15;
  const headY = chestY - 12;
  const lean = d.isSide ? Math.round(p.leanX * 0.6) : 0;
  const sw = p.scarfWave;

  // Boots peeking gently beneath long coat
  const stride = d.isSide ? Math.round(p.legStride * 0.7) : 0;
  s.rect(cx - 5 - stride, feetY - 5, 6, 5, LEATHER_DARK[2]);
  s.rect(cx + 1 + stride, feetY - 5, 6, 5, LEATHER[2]);

  // Iconic LONG FLARED GOTHIC COAT / SCHOLAR ROBE (reaches near ankles!)
  s.shadedPoly(
    [
      [cx - 9 + lean, chestY + 2],
      [cx + 9 + lean, chestY + 2],
      [cx + 16 - sw * 0.25, feetY - 5],
      [cx + 6, feetY - 4],
      [cx - 6, feetY - 4],
      [cx - 16 - sw * 0.35, feetY - 5],
    ],
    ALCH_COAT,
    (x, __, ry) => 0.58 - ry * 0.24 - Math.abs(x - cx) * 0.012
  );
  // Dark obsidian under-robe split in front
  if (!d.isBack && !d.isSide) {
    s.shadedPoly(
      [
        [cx - 3 + lean, hipY - 2],
        [cx + 3 + lean, hipY - 2],
        [cx + 6, feetY - 4],
        [cx - 6, feetY - 4],
      ],
      ALCH_DARK,
      (_, __, ry) => 0.45 - ry * 0.2
    );
  }
  // Ornate gold embroidery trim along coat hem
  s.rect(cx - 15 + lean * 0.1, feetY - 7, 30, 2, GOLD[3]);
  // Gold central front coat buttons
  if (!d.isBack) {
    s.px(cx + lean, chestY + 5, GOLD[4]);
    s.px(cx + lean, chestY + 10, GOLD[4]);
    s.px(cx + lean, chestY + 15, GOLD[4]);
  }

  // Leather potion belt packed with glowing glass vials!
  s.rect(cx - 10 + lean, hipY - 3, 20, 4, LEATHER[2]);
  s.rect(cx - 2 + lean, hipY - 3, 5, 4, GOLD[3]); // ornate brass buckle
  // Glowing alchemy belt vials (crimson + emerald!)
  if (!d.isBack) {
    s.rect(cx - 9 + lean, hipY - 1, 3, 5, CRIMSON_GLOW);
    s.px(cx - 8 + lean, hipY, CRIMSON_BRIGHT);
    s.rect(cx + 6 + lean, hipY - 1, 3, 5, VIAL_GREEN);
  } else {
    // Large back satchel with glowing crimson elixir bottles
    s.rect(cx - 8 + lean, chestY + 8, 16, 11, LEATHER[2]);
    s.rect(cx - 6 + lean, chestY + 4, 4, 5, CRIMSON_GLOW);
    s.rect(cx + 2 + lean, chestY + 4, 4, 5, VIAL_GREEN);
    s.rect(cx - 7 + lean, chestY + 11, 14, 2, GOLD[2]);
  }

  // High upturned stiff scholar mantle collar
  const shoulderW = d.isSide ? 8 : 11;
  s.shadedPoly(
    [
      [cx - shoulderW - 1 + lean, chestY - 5],
      [cx + shoulderW + 1 + lean, chestY - 5],
      [cx + shoulderW + lean, chestY + 5],
      [cx - shoulderW + lean, chestY + 5],
    ],
    ALCH_DARK,
    (_, __, ry) => 0.4 + (1 - ry) * 0.25
  );
  // Gold shoulder trim clasp
  s.rect(cx - 5 + lean, chestY + 1, 10, 2, GOLD[3]);

  // Arms in wide cuffed coat sleeves
  const armY = p.castRaise ? chestY - 12 : p.attackRaise ? chestY - 5 : hipY;
  const armXOff = p.castRaise ? 12 : p.attackRaise ? 13 : 4;
  s.capsule(cx - shoulderW + 1 + lean, chestY + 3, cx - shoulderW - armXOff * 0.4 + lean, armY, 3.3, ALCH_COAT, 0.05);
  s.capsule(cx + shoulderW - 1 + lean, chestY + 3, cx + shoulderW + armXOff + lean, armY, 3.4, ALCH_COAT, 0.14);
  // Pale hand / cuffed wrist
  s.rect(cx + shoulderW + armXOff - 2 + lean, armY - 1, 4, 4, SKIN_PALE[2]);

  // Head & Face with glowing crimson alchemy lens
  s.shadedEllipse(cx + lean, headY + 2, 7.2, 7.5, ALCH_DARK, 0.0);
  if (!d.isBack) {
    s.shadedEllipse(cx + (d.isSide ? 2 : 0) + lean, headY + 3, 4.8, 4.6, SKIN_PALE, -0.08);
    // Brass monocle/goggles with glowing crimson lens!
    const eyeX = d.isSide ? cx + 3 + lean : cx + 2 + lean;
    s.rect(cx - 4 + lean, headY + 2, 3, 2, GOLD[2]);
    s.rect(eyeX - 1, headY + 1, 4, 4, GOLD[3]);
    s.rect(eyeX, headY + 2, 2, 2, CRIMSON_GLOW);
    s.px(eyeX, headY + 2, CRIMSON_BRIGHT);
  }

  // Signature WIDE-BRIMMED GOTHIC WITCH / PLAGUE-HUNTER HAT!
  s.shadedEllipse(cx + lean, headY - 3, 18, 4.8, ALCH_HAT, 0.15, true);
  // Crimson-gold hatband
  s.rect(cx - 9 + lean, headY - 6, 18, 3, ALCH_COAT[3]);
  s.rect(cx - 2 + lean, headY - 6, 4, 3, GOLD[4]);
  // Tall angled pointed crown
  s.shadedPoly(
    [
      [cx - 8 + lean, headY - 5],
      [cx + 8 + lean, headY - 5],
      [cx + 5 + lean, headY - 17],
      [cx - 6 - (d.isSide ? 3 : 0) + lean, headY - 21],
    ],
    ALCH_HAT,
    (_, __, ry) => 0.45 + (1 - ry) * 0.35
  );
  // Glowing crimson gem mounted at hat brim front
  if (!d.isBack) {
    s.rect(cx + (d.isSide ? 3 : -1) + lean, headY - 6, 2, 2, CRIMSON_BRIGHT);
  }

  // Orbiting glowing crimson blood-orb floating beside shoulder!
  const orbX = cx - 18 + Math.round(Math.sin(sw * 0.9) * 2);
  const orbY = headY + 12 + Math.round(Math.cos(sw * 0.9) * 2);
  s.shadedEllipse(orbX, orbY, 3.2, 3.2, makeRamp('#e11d48'), 0.45);
  s.px(orbX - 1, orbY - 1, CRIMSON_BRIGHT);
}

/**
 * Draw Runic Warden (룬 수호자) — broad-shouldered towering crusader with winged helm & kite buckler
 */
function buildRunicWarden(s: PixelArtSurface, p: PoseState, d: DirInfo): void {
  const cx = CHARACTER_PIVOT_X;
  const feetY = CHARACTER_PIVOT_Y;
  const hipY = feetY - 20 + p.bobY + p.crouchY;
  const chestY = hipY - 18;
  const headY = chestY - 13;
  const lean = d.isSide ? Math.round(p.leanX * 0.7) : 0;
  const sw = p.scarfWave;

  // Heavy royal blue mantle trailing behind
  if (!d.isBack) {
    s.shadedPoly(
      [
        [cx - 14 + lean, chestY + 1],
        [cx + 14 + lean, chestY + 1],
        [cx + 17 - sw * 0.25, feetY - 8],
        [cx - 17 - sw * 0.35, feetY - 8],
      ],
      WARDEN_BLUE,
      (_, __, ry) => 0.65 - ry * 0.32
    );
  }

  // Heavy armored greaves & wide heroic stance
  const stride = d.isSide ? Math.round(p.legStride * 0.75) : 0;
  const spread = d.isSide ? 3 : 6;
  s.capsule(cx - spread, hipY, cx - spread - stride, feetY - 3, 4.4, WARDEN_PLATE, -0.05);
  s.rect(cx - spread - stride - 4, feetY - 6, 9, 6, STEEL[1]);
  s.capsule(cx + spread, hipY, cx + spread + stride, feetY - 3, 4.6, WARDEN_PLATE, 0.16);
  s.rect(cx + spread + stride - 4, feetY - 6, 9, 6, WARDEN_PLATE[2]);
  // Gold kneecap bosses
  s.rect(cx + spread + Math.round(stride * 0.5) - 2, hipY + 8, 5, 3, GOLD[3]);
  s.rect(cx - spread - Math.round(stride * 0.5) - 2, hipY + 8, 5, 3, GOLD[2]);

  // Broad muscular armored cuirass
  const tw = d.isSide ? 10 : 13;
  s.shadedEllipse(cx + lean, chestY + 9, tw, 12, WARDEN_PLATE, 0.18, true);
  // Royal blue & gold rune tabard hanging down center!
  s.rect(cx - 5 + lean, chestY + 3, 10, 26, WARDEN_BLUE[2]);
  s.rect(cx - 5 + lean, chestY + 27, 10, 2, GOLD[3]);
  s.rect(cx - 5 + lean, chestY + 3, 1, 25, GOLD[3]);
  s.rect(cx + 4 + lean, chestY + 3, 1, 25, GOLD[3]);
  // Glowing golden rune cross on chest
  if (!d.isBack) {
    s.rect(cx - 1 + lean, chestY + 6, 2, 11, GOLD_GLOW);
    s.rect(cx - 4 + lean, chestY + 9, 8, 2, GOLD_GLOW);
  }
  // Heavy gold-trimmed fauld belt
  s.rect(cx - tw + 1 + lean, hipY - 3, tw * 2 - 2, 5, GOLD[2]);
  s.rect(cx - 3 + lean, hipY - 4, 6, 6, GOLD[4]);

  // Plush white-cream fur mantle draped across shoulders
  s.shadedEllipse(cx + lean, chestY + 1, tw + 4, 5.2, FUR_CREAM, 0.25, true);

  // MASSIVE layered lion/rune shoulder pauldrons!
  s.shadedEllipse(cx - tw - 1 + lean, chestY + 3, 7.6, 6.2, WARDEN_PLATE, 0.3);
  s.rect(cx - tw - 6 + lean, chestY + 5, 11, 2, GOLD[3]);
  s.shadedEllipse(cx + tw + 1 + lean, chestY + 3, 7.6, 6.2, WARDEN_PLATE, 0.22);
  s.rect(cx + tw - 5 + lean, chestY + 5, 11, 2, GOLD[3]);

  // Heavy gauntleted arms
  const armY = p.castRaise ? chestY - 12 : p.attackRaise ? chestY - 5 : hipY;
  const armXOff = p.castRaise ? 14 : p.attackRaise ? 15 : 5;
  s.capsule(cx - tw + lean, chestY + 4, cx - tw - armXOff * 0.4 + lean, armY, 4.0, WARDEN_PLATE, 0.08);
  s.capsule(cx + tw + lean, chestY + 4, cx + tw + armXOff + lean, armY, 4.2, WARDEN_PLATE, 0.18);

  // Ornate kite buckler shield on off-hand (makes silhouette unmistakable!)
  if (!d.isBack || d.isDiag) {
    const shX = cx - tw - 4 + lean;
    const shY = p.blockBrace ? chestY + 3 : chestY + 10;
    s.shadedPoly(
      [
        [shX - 7, shY - 8],
        [shX + 7, shY - 8],
        [shX + 7, shY + 5],
        [shX, shY + 13],
        [shX - 7, shY + 5],
      ],
      WARDEN_BLUE,
      (_, __, ry) => 0.72 - ry * 0.3
    );
    s.rect(shX - 6, shY - 8, 12, 2, GOLD[4]);
    s.rect(shX - 1, shY - 4, 2, 11, GOLD_GLOW);
    s.rect(shX - 4, shY - 1, 8, 2, GOLD_GLOW);
  }

  // Towering CRESTED & WINGED GREATHELM (dramatic heroic profile!)
  s.shadedEllipse(cx + lean, headY + 1, 8.8, 9.6, WARDEN_PLATE, 0.25);
  // Golden helm wings protruding outward from both sides!
  s.shadedPoly(
    [
      [cx - 7 + lean, headY - 1],
      [cx - 17 + lean, headY - 12],
      [cx - 13 + lean, headY - 13],
      [cx - 6 + lean, headY - 4],
    ],
    GOLD,
    (_, __, ry) => 0.85 - ry * 0.3
  );
  s.shadedPoly(
    [
      [cx + 7 + lean, headY - 1],
      [cx + 17 + lean, headY - 12],
      [cx + 13 + lean, headY - 13],
      [cx + 6 + lean, headY - 4],
    ],
    GOLD,
    (_, __, ry) => 0.85 - ry * 0.3
  );
  // Tall flowing royal blue crest plume atop helm!
  s.shadedPoly(
    [
      [cx - 3 + lean, headY - 8],
      [cx + 4 + lean, headY - 8],
      [cx + 2 - sw * 0.4 + lean, headY - 19],
      [cx - 9 - sw * 0.6 + lean, headY - 16],
    ],
    WARDEN_BLUE,
    (_, __, ry) => 0.75 - ry * 0.3
  );

  if (!d.isBack) {
    // Gleaming golden T-visor slit!
    const vx = d.isSide ? cx + 3 + lean : cx + lean;
    s.rect(vx - 5, headY - 1, 10, 2, GOLD[4]);
    s.rect(vx - 1, headY - 1, 2, 7, GOLD[4]);
    // Glowing golden eyes inside visor cavity
    s.rect(vx - 4, headY, 8, 1, [20, 24, 34]);
    s.px(vx - 2, headY, GOLD_GLOW);
    s.px(vx + 2, headY, GOLD_GLOW);
  } else {
    // Full royal blue cape draped across broad back with glowing rune emblem
    s.shadedPoly(
      [
        [cx - 15 + lean, chestY + 2],
        [cx + 15 + lean, chestY + 2],
        [cx + 18 + sw * 0.2, feetY - 7],
        [cx - 18 - sw * 0.2, feetY - 7],
      ],
      WARDEN_BLUE,
      (_, __, ry) => 0.66 - ry * 0.34
    );
    s.rect(cx - 1, chestY + 9, 2, 16, GOLD_GLOW);
    s.rect(cx - 5, chestY + 13, 10, 2, GOLD_GLOW);
    s.rect(cx - 17, feetY - 9, 34, 2, GOLD[3]);
  }
}

/**
 * Draw Eclipse Knight (이클립스 기사) — WEAPON-FREE iconic black-plate knight silhouette
 * Fully enclosed dark medieval helm with faint glowing red eyes, silver metallic trim,
 * tattered billowing black cloak, waist belt pouches, dark leaking mist!
 */
function buildEclipseKnight(s: PixelArtSurface, p: PoseState, d: DirInfo): void {
  const cx = CHARACTER_PIVOT_X;
  const feetY = CHARACTER_PIVOT_Y;
  const hipY = feetY - 20 + p.bobY + p.crouchY;
  const chestY = hipY - 17;
  const headY = chestY - 13;
  const lean = d.isSide ? Math.round(p.leanX * 0.7) : d.isDiag ? Math.round(p.leanX * 0.45) : 0;
  const sw = p.scarfWave;

  // Tattered flowing black knight cape behind torso
  if (!d.isBack) {
    s.shadedPoly(
      [
        [cx - 13 + lean, chestY + 1],
        [cx + 12 + lean, chestY + 1],
        [cx + 15 - sw * 0.35, feetY - 6],
        [cx + 8 - sw * 0.4, feetY - 12],
        [cx + 1 - sw * 0.3, feetY - 5],
        [cx - 8 - sw * 0.5, feetY - 11],
        [cx - 16 - sw * 0.45, feetY - 6],
      ],
      IRON_DARK,
      (_, __, ry) => 0.46 - ry * 0.32
    );
  }

  // Heavy articulated black-iron greaves & sabatons
  const stride = d.isSide ? Math.round(p.legStride * 0.8) : d.isDiag ? Math.round(p.legStride * 0.55) : 0;
  const yStride = !d.isSide ? Math.round(p.legStride * 0.4) : 0;
  const legSpread = d.isSide ? 2 : 5.5;
  // Back leg
  s.capsule(cx - legSpread + lean * 0.3, hipY, cx - legSpread - stride, feetY - 3 - Math.max(0, -yStride), 4.0, IRON_DARK, -0.1);
  s.rect(cx - legSpread - stride - 4, feetY - 6 - Math.max(0, -yStride), 9, 6, IRON_DARK[0]);
  // Front leg
  s.capsule(cx + legSpread + lean * 0.3, hipY, cx + legSpread + stride, feetY - 3 - Math.max(0, yStride), 4.2, IRON_DARK, 0.14);
  s.rect(cx + legSpread + stride - 4, feetY - 6 - Math.max(0, yStride), 9, 6, STEEL[1]);
  // Silver knee poleyn trim
  s.rect(cx + legSpread + Math.round(stride * 0.5) - 2, hipY + 8, 5, 3, SILVER[3]);
  s.rect(cx - legSpread - Math.round(stride * 0.5) - 2, hipY + 8, 5, 3, STEEL[2]);

  // Sculpted black-iron plate cuirass
  const tw = d.isSide ? 9.5 : 12;
  s.shadedEllipse(cx + lean, chestY + 8, tw, 11.5, IRON_DARK, 0.16, true);
  // Crisp silver chest bevels & center ridge
  if (!d.isBack) {
    s.rect(cx - 1 + lean, chestY + 2, 2, 14, SILVER[2]);
    s.rect(cx - tw + 4 + lean, chestY + 5, tw * 2 - 8, 2, SILVER[3]);
  }
  // Articulated waist faulds & leather gear belt
  s.shadedPoly(
    [
      [cx - tw + 1 + lean, hipY - 2],
      [cx + tw - 1 + lean, hipY - 2],
      [cx + tw + 2 + lean, hipY + 6],
      [cx - tw - 2 + lean, hipY + 6],
    ],
    IRON_DARK,
    (_, __, ry) => 0.5 - ry * 0.25
  );
  s.rect(cx - tw + 1 + lean, hipY - 3, tw * 2 - 2, 4, LEATHER[2]);
  s.rect(cx - 2 + lean, hipY - 3, 5, 4, SILVER[3]);
  // Belt potion pouch & side buckle
  s.rect(cx - tw - 1 + lean, hipY - 1, 5, 6, LEATHER_DARK[2]);
  s.px(cx - tw + 1 + lean, hipY + 1, CRIMSON_GLOW);

  // Layered silver-edged gothic shoulder pauldrons
  s.shadedEllipse(cx - tw + lean, chestY + 2, 6.8, 5.2, IRON_DARK, 0.24);
  s.rect(cx - tw - 5 + lean, chestY + 4, 10, 2, SILVER[3]);
  s.shadedEllipse(cx + tw + lean, chestY + 2, 6.8, 5.2, IRON_DARK, 0.18);
  s.rect(cx + tw - 5 + lean, chestY + 4, 10, 2, SILVER[3]);

  // High armored gorget collar with subtle dark magic wisp
  s.shadedEllipse(cx + lean, chestY - 2, 8.5, 3.8, STEEL, 0.15);

  // Articulated gauntleted arms (NO weapon baked in!)
  const armY = p.castRaise ? chestY - 12 : p.attackRaise ? chestY - 4 : hipY - 1;
  const armXOff = p.castRaise ? 13 : p.attackRaise ? 12 : 4;
  s.capsule(cx - tw + lean, chestY + 3, cx - tw - armXOff * 0.4 + lean, armY - p.armSwing * 0.35, 3.6, IRON_DARK, -0.05);
  s.rect(cx - tw - Math.round(armXOff * 0.4) - 2 + lean, armY - Math.round(p.armSwing * 0.35) - 2, 5, 5, STEEL[2]);
  s.capsule(cx + tw + lean, chestY + 3, cx + tw + armXOff + lean, armY + p.armSwing * 0.35, 3.8, IRON_DARK, 0.14);
  s.rect(cx + tw + armXOff - 2 + lean, armY + Math.round(p.armSwing * 0.35) - 2, 5, 5, SILVER[2]);

  // Iconic enclosed medieval black-iron helm with silver ridge & glowing crimson eyes
  s.shadedEllipse(cx + lean, headY + 2, 8.4, 9.2, IRON_DARK, 0.24);
  // Central vertical silver brow crest
  s.rect(cx - 1 + lean, headY - 7, 2, 8, SILVER[3]);
  if (!d.isBack) {
    const vx = d.isSide ? cx + 3 + lean : cx + lean;
    // Deep recessed visor slit cavity
    s.rect(vx - 5, headY + 1, 10, 3, [8, 8, 12]);
    s.rect(vx - 6, headY, 12, 1, SILVER[2]);
    // Faintly glowing crimson eyes deep inside helm
    if (d.isSide) {
      s.rect(vx + 1, headY + 2, 3, 1, CRIMSON_GLOW);
      s.px(vx + 2, headY + 2, CRIMSON_BRIGHT);
    } else {
      s.rect(vx - 4, headY + 2, 2, 1, CRIMSON_GLOW);
      s.rect(vx + 2, headY + 2, 2, 1, CRIMSON_GLOW);
      s.px(vx - 3, headY + 2, CRIMSON_BRIGHT);
      s.px(vx + 2, headY + 2, CRIMSON_BRIGHT);
    }
    // Breathing faceplate vents
    s.px(vx - 2, headY + 6, SILVER[1]);
    s.px(vx + 1, headY + 6, SILVER[1]);
  } else {
    // Full tattered billowing black cloak covering back
    s.shadedPoly(
      [
        [cx - 14 + lean, chestY + 1],
        [cx + 14 + lean, chestY + 1],
        [cx + 17 + sw * 0.3, feetY - 6],
        [cx + 8 + sw * 0.2, feetY - 12],
        [cx, feetY - 5],
        [cx - 9 - sw * 0.2, feetY - 11],
        [cx - 17 - sw * 0.3, feetY - 6],
      ],
      IRON_DARK,
      (_, __, ry) => 0.48 - ry * 0.32
    );
    // Faint crimson-silver eclipse clasp between shoulders
    s.rect(cx - 2, chestY + 5, 4, 4, SILVER[2]);
    s.rect(cx - 1, chestY + 6, 2, 2, CRIMSON_GLOW);
  }
}

export function getClassCharacterSprite(
  classId: PlayerClassId,
  state: AnimState,
  direction: Direction8,
  frame: number
): HTMLCanvasElement {
  const animFrame = Math.floor(frame) % 8;
  // Bucket rare states cleanly to keep cache compact & snappy
  const normState =
    state === AnimState.WALK ||
    state === AnimState.RUN ||
    state === AnimState.SPRINT ||
    state === AnimState.IDLE ||
    state === AnimState.DODGE ||
    state === AnimState.CAST_SKILL ||
    state === AnimState.BLOCK ||
    state === AnimState.PARRY ||
    state === AnimState.DRINK_POTION ||
    state === AnimState.PICKUP ||
    state === AnimState.INTERACT ||
    state === AnimState.ATTACK_01 ||
    state === AnimState.ATTACK_02 ||
    state === AnimState.ATTACK_03 ||
    state === AnimState.HEAVY_ATTACK ||
    state === AnimState.CHARGED_ATTACK ||
    state === AnimState.HIT ||
    state === AnimState.HIT_BACK ||
    state === AnimState.KNOCKBACK
      ? state
      : AnimState.IDLE;

  const cacheKey = `${classId}_${normState}_${direction}_${animFrame}`;
  const hit = spriteCache.get(cacheKey);
  if (hit) return hit;

  const s = new PixelArtSurface(FRAME_SIZE, FRAME_SIZE);
  const p = computePose(normState, animFrame);
  const d = getDirInfo(direction);

  if (classId === 'eclipse_knight') {
    buildEclipseKnight(s, p, d);
  } else if (classId === 'shadow_blade') {
    buildShadowBlade(s, p, d);
  } else if (classId === 'blood_alchemist') {
    buildBloodAlchemist(s, p, d);
  } else if (classId === 'runic_warden') {
    buildRunicWarden(s, p, d);
  }

  s.applyOutline([6, 6, 10]);
  let canvas = s.toCanvas();

  // Horizontal mirror cleanly produces W / NW / SW facing sprites
  if (d.flipX) {
    const flipped = document.createElement('canvas');
    flipped.width = FRAME_SIZE;
    flipped.height = FRAME_SIZE;
    const fctx = flipped.getContext('2d');
    if (fctx) {
      fctx.imageSmoothingEnabled = false;
      fctx.translate(FRAME_SIZE, 0);
      fctx.scale(-1, 1);
      fctx.drawImage(canvas, 0, 0);
      canvas = flipped;
    }
  }

  if (spriteCache.size > 480) {
    const first = spriteCache.keys().next().value;
    if (first) spriteCache.delete(first);
  }
  spriteCache.set(cacheKey, canvas);
  return canvas;
}
