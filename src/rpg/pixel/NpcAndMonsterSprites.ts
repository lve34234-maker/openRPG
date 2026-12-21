/**
 * PROJECT ECLIPSE — HD Pixel Art NPC & Monster Sprites
 * Pre-bakes crisp, animated (4-frame), 1px-dark-ink-outlined sprites matching
 * THE NAMELESS's exact dark-fantasy gothic shading & proportions.
 */

import { NpcDef } from '../types.ts';
import {
  bayer2,
  hexToRgb,
  makeRamp,
  PixelArtSurface,
  RGB,
} from './PixelCanvasUtils.ts';

export const NPC_FRAME_SIZE = 72;
export const NPC_PIVOT_X = 36;
export const NPC_PIVOT_Y = 62;

export const MONSTER_FRAME_SIZE = 88;
export const MONSTER_PIVOT_X = 44;
export const MONSTER_PIVOT_Y = 74;

const SKIN_RAMP = makeRamp('#dfb494');
const BOOT_RAMP = makeRamp('#261d1a');
const IRON_RAMP = makeRamp('#64748b');
const GOLD_RAMP = makeRamp('#d97706');
const WOOD_RAMP = makeRamp('#6b4423');
const WHITE_APRON = makeRamp('#d1d5db');

const npcCache = new Map<string, HTMLCanvasElement[]>();
const monsterCache = new Map<string, HTMLCanvasElement[]>();

function drawNpcFrame(npc: NpcDef, frame: number): HTMLCanvasElement {
  const s = new PixelArtSurface(NPC_FRAME_SIZE, NPC_FRAME_SIZE);
  const cx = NPC_PIVOT_X;
  const base = NPC_PIVOT_Y;
  const breath = [0, -1, 0, 1][frame % 4];
  const cloakSway = [0, 1, 2, 1][frame % 4];

  const cloak = makeRamp(npc.cloakColor);
  const hair = makeRamp(npc.hairColor);
  const accent = makeRamp(npc.accentColor);

  // Determine character archetype from ID/facility
  const id = npc.id;
  const isSmith = id.includes('smith');
  const isAlch = id.includes('alchemy');
  const isInn = id.includes('inn');
  const isGuild = id.includes('elena') || id.includes('lyra');
  const isWeapon = id.includes('rodrik');
  const isArmor = id.includes('clara');
  const isItem = id.includes('finn');
  const isStorage = id.includes('owen');
  const broad = isSmith || isInn || isWeapon || isStorage ? 1.5 : 0;

  // Back cloak cape fluttering
  s.shadedPoly(
    [
      [cx - 10 - broad, base - 32 + breath],
      [cx + 10 + broad, base - 32 + breath],
      [cx + 13 + broad + cloakSway, base - 6],
      [cx - 13 - broad + cloakSway * 0.5, base - 5],
    ],
    cloak,
    (x, y, ry) => 0.36 + (1 - ry) * 0.25 + (cx - x) * 0.01 + bayer2(x, y) * 0.08
  );

  // Boots & legs
  s.capsule(cx - 4.5, base - 16, cx - 5, base - 3, 2.8, BOOT_RAMP);
  s.capsule(cx + 4.5, base - 16, cx + 5, base - 3, 2.8, BOOT_RAMP);
  s.shadedEllipse(cx - 5.5, base - 2.5, 3.6, 2.0, BOOT_RAMP, 0.05);
  s.shadedEllipse(cx + 5.5, base - 2.5, 3.6, 2.0, BOOT_RAMP, 0.05);

  // Tunic / Torso
  s.shadedEllipse(cx, base - 24 + breath, 8.8 + broad, 11.2, cloak, 0.05, true);

  // Leather belt & silver/gold buckle
  s.rect(cx - 8 - broad, base - 19 + breath, 16 + broad * 2, 3, hexToRgb('#2d1c15'));
  s.rect(cx - 2, base - 19 + breath, 4, 3, accent[3]);

  // Role-specific torso attire
  if (isSmith) {
    // Heavy leather smithing apron
    s.shadedPoly(
      [
        [cx - 6, base - 28 + breath],
        [cx + 6, base - 28 + breath],
        [cx + 8, base - 8],
        [cx - 8, base - 8],
      ],
      makeRamp('#4a2d1b'),
      (x, y, ry) => 0.42 + (1 - ry) * 0.16 + bayer2(x, y) * 0.06
    );
  } else if (isInn) {
    // Crisp tavern apron
    s.shadedPoly(
      [
        [cx - 5, base - 27 + breath],
        [cx + 5, base - 27 + breath],
        [cx + 7, base - 10],
        [cx - 7, base - 10],
      ],
      WHITE_APRON,
      (x, y, ry) => 0.56 - ry * 0.15
    );
  } else if (isGuild || isArmor) {
    // Silver armored shoulder pauldrons & sash
    s.shadedEllipse(cx - 9, base - 31 + breath, 4.6, 3.8, IRON_RAMP, 0.18);
    s.shadedEllipse(cx + 9, base - 31 + breath, 4.6, 3.8, IRON_RAMP, 0.18);
    s.capsule(cx - 5, base - 32 + breath, cx + 6, base - 20 + breath, 1.5, accent, 0.15);
  } else if (isItem) {
    // Bulging leather backpack peaking over shoulders
    s.shadedEllipse(cx + 10, base - 28 + breath, 5.2, 7.2, WOOD_RAMP, 0.05);
    s.rect(cx + 8, base - 35 + breath, 5, 3, accent[3]);
  } else {
    // Ornate trim scarf / mantle
    s.shadedEllipse(cx, base - 32 + breath, 8.2 + broad * 0.6, 3.2, accent, 0.12);
  }

  // Arms
  s.capsule(cx - 9 - broad * 0.5, base - 30 + breath, cx - 12 - broad * 0.5, base - 20 + breath, 2.5, cloak);
  s.capsule(cx + 9 + broad * 0.5, base - 30 + breath, cx + 12 + broad * 0.5, base - 20 + breath, 2.5, cloak);
  s.shadedEllipse(cx - 12 - broad * 0.5, base - 19 + breath, 2.3, 2.3, SKIN_RAMP, 0.05);
  s.shadedEllipse(cx + 12 + broad * 0.5, base - 19 + breath, 2.3, 2.3, SKIN_RAMP, 0.05);

  // Head & Neck
  s.rect(cx - 2.5, base - 37 + breath, 5, 4, SKIN_RAMP[1]);
  s.shadedEllipse(cx, base - 42 + breath, 6.2, 6.8, SKIN_RAMP, 0.08);

  // Eyes (sharp expressive pixel dots)
  s.px(cx - 2.5, base - 41.5 + breath, [24, 18, 22], 255, false);
  s.px(cx + 2.5, base - 41.5 + breath, [24, 18, 22], 255, false);
  // Subtle sclera glint
  s.px(cx - 2.5, base - 42.5 + breath, [245, 240, 236], 180, false);
  s.px(cx + 2.5, base - 42.5 + breath, [245, 240, 236], 180, false);

  // Hair / Hood / Hat / Beard
  if (isAlch) {
    // Pointed gothic witch-scholar hood/hat
    s.shadedPoly(
      [
        [cx - 10, base - 46 + breath],
        [cx + 10, base - 46 + breath],
        [cx + 4, base - 56 + breath],
        [cx - 3, base - 58 + breath],
      ],
      cloak,
      (x, y, ry) => 0.52 - ry * 0.14 + (cx - x) * 0.015
    );
    s.rect(cx - 10, base - 46 + breath, 20, 2, accent[3]);
    // Hair framing cheeks
    s.shadedEllipse(cx - 5.5, base - 40 + breath, 2.2, 5.2, hair);
    s.shadedEllipse(cx + 5.5, base - 40 + breath, 2.2, 5.2, hair);
  } else {
    s.shadedEllipse(cx, base - 46.5 + breath, 7.0, 4.4, hair, 0.1);
    s.shadedEllipse(cx - 5.5, base - 43 + breath, 2.2, 4.0, hair);
    s.shadedEllipse(cx + 5.5, base - 43 + breath, 2.2, 4.0, hair);
    if (isSmith || isWeapon || isStorage) {
      // Rugged dark-fantasy beard
      s.shadedEllipse(cx, base - 36.5 + breath, 5.0, 3.6, hair, -0.06);
    }
    if (isGuild) {
      // Silver/emerald circlet crest
      s.rect(cx - 5, base - 46 + breath, 10, 1.8, accent[3]);
    }
  }

  // Distinct Role Prop held in hand / slung on back
  if (isSmith) {
    // Forging hammer resting over right shoulder
    s.capsule(cx - 13, base - 16 + breath, cx - 15, base - 44 + breath, 1.4, WOOD_RAMP);
    s.rect(cx - 21, base - 49 + breath, 12, 7, IRON_RAMP[2]);
    s.rect(cx - 21, base - 49 + breath, 12, 2, IRON_RAMP[4]);
  } else if (isAlch) {
    // Glowing magenta potion flask held in right hand
    s.shadedEllipse(cx + 14, base - 21 + breath, 3.8, 4.2, makeRamp('#c084fc'), 0.28);
    s.rect(cx + 13, base - 26 + breath, 3, 2, [226, 232, 240]);
    s.px(cx + 14, base - 21 + breath, [255, 225, 250], 255, false);
  } else if (isWeapon) {
    // Slung steel broadsword behind back
    s.capsule(cx + 12, base - 50 + breath, cx - 10, base - 10 + breath, 1.8, IRON_RAMP, 0.22);
    s.rect(cx + 7, base - 47 + breath, 9, 2, GOLD_RAMP[3]);
  } else if (isArmor) {
    // Upright silver kite shield propped beside left hand
    s.shadedPoly(
      [
        [cx + 9, base - 29 + breath],
        [cx + 21, base - 29 + breath],
        [cx + 20, base - 15 + breath],
        [cx + 15, base - 8 + breath],
        [cx + 10, base - 15 + breath],
      ],
      IRON_RAMP,
      (x, y, ry) => 0.62 - ry * 0.2 + (15 - (x - cx)) * 0.02
    );
    s.rect(cx + 14, base - 25 + breath, 2, 12, accent[3]);
  } else if (isInn) {
    // Warm glowing wooden tankard held up
    s.rect(cx + 12, base - 25 + breath, 6, 8, WOOD_RAMP[2]);
    s.rect(cx + 12, base - 26 + breath, 6, 2, [250, 240, 215]);
  } else if (isGuild) {
    if (id.includes('lyra')) {
      // Curved elven yew bow
      s.capsule(cx + 14, base - 44 + breath, cx + 18, base - 24 + breath, 1.4, WOOD_RAMP);
      s.capsule(cx + 18, base - 24 + breath, cx + 14, base - 6 + breath, 1.4, WOOD_RAMP);
    } else {
      // Rolled guild parchment scroll with gold wax seal
      s.rect(cx + 11, base - 24 + breath, 8, 5, [235, 222, 192]);
      s.rect(cx + 14, base - 22 + breath, 2, 2, [185, 28, 28]);
    }
  } else if (isStorage) {
    // Brass ledger book
    s.rect(cx + 10, base - 24 + breath, 7, 9, makeRamp('#78350f')[2]);
    s.rect(cx + 10, base - 24 + breath, 2, 9, GOLD_RAMP[3]);
  }

  s.applyOutline([6, 6, 10]);
  return s.toCanvas();
}

export function getNpcSpriteFrames(npc: NpcDef): HTMLCanvasElement[] {
  let frames = npcCache.get(npc.id);
  if (!frames) {
    frames = [0, 1, 2, 3].map((f) => drawNpcFrame(npc, f));
    npcCache.set(npc.id, frames);
  }
  return frames;
}

function drawMonsterFrame(
  monsterId: string,
  tier: 'normal' | 'elite' | 'boss',
  bodyColor: string,
  accentColor: string,
  frame: number
): HTMLCanvasElement {
  const s = new PixelArtSurface(MONSTER_FRAME_SIZE, MONSTER_FRAME_SIZE);
  const cx = MONSTER_PIVOT_X;
  const base = MONSTER_PIVOT_Y;
  const bob = [0, -2, -1, 1][frame % 4];
  const body = makeRamp(bodyColor);
  const accent = makeRamp(accentColor);
  const eyeRgb: RGB = hexToRgb(accentColor);
  const scale = tier === 'boss' ? 1.28 : tier === 'elite' ? 1.08 : 0.94;

  const isWisp = monsterId.includes('wisp') || monsterId.includes('wraith') || monsterId.includes('lich');
  const isWolf = monsterId.includes('wolf') || monsterId.includes('hound');
  const isDrake = monsterId.includes('drake');
  const isStag = monsterId.includes('stag');
  const isGolem = monsterId.includes('golem') || monsterId.includes('yeti');
  const isRaider = monsterId.includes('raider') || monsterId.includes('bandit');
  const isSlime = monsterId.includes('slime') || monsterId.includes('jelly');
  const isGoblin = monsterId.includes('goblin');
  const isSpider = monsterId.includes('spider');
  const isGargoyle = monsterId.includes('gargoyle') || monsterId.includes('bat');

  if (isSlime) {
    // Bouncing glossy translucent dark-fantasy jelly slime
    const squish = [0, 3, 1, -2][frame % 4];
    const rx = (15 + squish * 0.9) * scale;
    const ry = (12 - squish * 0.65) * scale;
    s.shadedEllipse(cx, base - ry - 2, rx, ry, body, 0.16, true);
    // Glowing inner core & rising bubbles
    s.shadedEllipse(cx - 2, base - ry + 1, 5.2 * scale, 4.2 * scale, accent, 0.35);
    s.px(cx - 6 * scale, base - ry * 1.45, [255, 255, 255], 220, false);
    s.px(cx - 4 * scale, base - ry * 1.55, [255, 255, 255], 190, false);
    // Expressive dark predator eyes
    s.rect(cx - 5 * scale, base - ry - 1, 3, 3, [14, 10, 18], 255, false);
    s.rect(cx + 3 * scale, base - ry - 1, 3, 3, [14, 10, 18], 255, false);
  } else if (isGoblin) {
    // Hunched cunning forest/cave goblin raider with pointed ears & rusty dagger
    const green = makeRamp(bodyColor);
    const rag = makeRamp(accentColor);
    s.capsule(cx - 5 * scale, base - 13 * scale, cx - 6 * scale, base - 3, 2.5 * scale, green);
    s.capsule(cx + 5 * scale, base - 13 * scale, cx + 6 * scale, base - 3, 2.5 * scale, green);
    s.shadedEllipse(cx, base - 19 * scale + bob, 7.8 * scale, 8.2 * scale, rag, 0.05);
    s.shadedEllipse(cx, base - 29 * scale + bob, 6.8 * scale, 6.2 * scale, green, 0.12);
    // Large pointed ears
    s.shadedPoly([[cx - 6 * scale, base - 31 * scale + bob], [cx - 16 * scale, base - 34 * scale + bob], [cx - 6 * scale, base - 26 * scale + bob]], green, () => 0.65);
    s.shadedPoly([[cx + 6 * scale, base - 31 * scale + bob], [cx + 16 * scale, base - 34 * scale + bob], [cx + 6 * scale, base - 26 * scale + bob]], green, () => 0.65);
    // Fierce amber eyes
    s.rect(cx - 4 * scale, base - 30 * scale + bob, 2.5, 2.5, [250, 204, 21], 255, false);
    s.rect(cx + 2 * scale, base - 30 * scale + bob, 2.5, 2.5, [250, 204, 21], 255, false);
    // Jagged rusty cleaver
    s.capsule(cx + 9 * scale, base - 18 * scale + bob, cx + 18 * scale, base - 31 * scale + bob, 2.0, IRON_RAMP, 0.18);
  } else if (isSpider) {
    // Articulated 8-legged giant thorn spider with glowing emerald/crimson cluster eyes
    const legLift = [0, -3, 0, 2][frame % 4];
    for (let side of [-1, 1]) {
      for (let i = 0; i < 4; i++) {
        const yOff = (i - 1.5) * 4.5 * scale;
        const lift = (i % 2 === 0 ? legLift : -legLift) * side * 0.5;
        s.capsule(cx + side * 8 * scale, base - 19 * scale + yOff, cx + side * 19 * scale, base - 28 * scale + yOff + lift, 1.8 * scale, body);
        s.capsule(cx + side * 19 * scale, base - 28 * scale + yOff + lift, cx + side * 26 * scale, base - 5, 1.5 * scale, body);
      }
    }
    s.shadedEllipse(cx, base - 22 * scale + bob * 0.4, 13 * scale, 10 * scale, body, 0.08, true);
    s.shadedEllipse(cx, base - 16 * scale + bob * 0.5, 8.5 * scale, 7.5 * scale, body, 0.14);
    // Cluster of glowing eyes
    for (const ex of [-4, -1.5, 1.5, 4]) {
      s.px(cx + ex * scale, base - 15 * scale + bob * 0.5, eyeRgb, 255, false);
    }
    s.px(cx, base - 25 * scale, accent[3]);
  } else if (isGargoyle) {
    // Winged obsidian stone gargoyle hovering above ground
    const flap = [0, -7, -11, -4][frame % 4];
    const hv = bob - 10;
    s.shadedPoly([[cx - 5, base - 34 + hv], [cx - 28, base - 52 + flap + hv], [cx - 24, base - 28 + flap * 0.4 + hv], [cx - 10, base - 24 + hv]], accent, () => 0.45);
    s.shadedPoly([[cx + 5, base - 34 + hv], [cx + 28, base - 52 + flap + hv], [cx + 24, base - 28 + flap * 0.4 + hv], [cx + 10, base - 24 + hv]], accent, () => 0.45);
    s.shadedEllipse(cx, base - 28 + hv, 10 * scale, 12 * scale, body, 0.14);
    s.shadedEllipse(cx, base - 42 + hv, 7.5 * scale, 7 * scale, body, 0.18);
    s.capsule(cx - 5, base - 47 + hv, cx - 10, base - 56 + hv, 1.6, IRON_RAMP);
    s.capsule(cx + 5, base - 47 + hv, cx + 10, base - 56 + hv, 1.6, IRON_RAMP);
    s.rect(cx - 4, base - 43 + hv, 2.5, 2.5, eyeRgb, 255, false);
    s.rect(cx + 2, base - 43 + hv, 2.5, 2.5, eyeRgb, 255, false);
  } else if (isRaider) {
    // Hooded crimson-scarf brigand / marauder / captain boss
    const isCapt = tier === 'boss' || monsterId.includes('captain');
    const isArch = monsterId.includes('archer');
    const leather = makeRamp(bodyColor);
    const scarf = makeRamp(accentColor);
    // Flowing dark bandit cloak
    s.shadedPoly(
      [
        [cx - 10 * scale, base - 34 * scale + bob],
        [cx + 10 * scale, base - 34 * scale + bob],
        [cx + 14 * scale + bob * 0.7, base - 5],
        [cx - 14 * scale - bob * 0.5, base - 5],
      ],
      isCapt ? makeRamp('#58101c') : makeRamp('#272227'),
      (x, y, ry) => 0.36 + (1 - ry) * 0.22 + bayer2(x, y) * 0.08
    );
    // Boots
    s.capsule(cx - 5 * scale, base - 16 * scale, cx - 6 * scale, base - 3, 3.0 * scale, BOOT_RAMP);
    s.capsule(cx + 5 * scale, base - 16 * scale, cx + 6 * scale, base - 3, 3.0 * scale, BOOT_RAMP);
    // Brigandine torso & crossed belt straps
    s.shadedEllipse(cx, base - 25 * scale + bob, 9.5 * scale, 11.5 * scale, leather, 0.06, true);
    s.capsule(cx - 7 * scale, base - 33 * scale + bob, cx + 7 * scale, base - 18 * scale + bob, 1.8 * scale, BOOT_RAMP);
    s.rect(cx - 9 * scale, base - 19 * scale + bob, 18 * scale, 3 * scale, BOOT_RAMP[2]);
    // Fur collar or spiked pauldron for captain
    if (isCapt) {
      s.shadedEllipse(cx - 11 * scale, base - 34 * scale + bob, 5.5 * scale, 4.5 * scale, IRON_RAMP, 0.22);
      s.shadedEllipse(cx + 11 * scale, base - 34 * scale + bob, 5.5 * scale, 4.5 * scale, IRON_RAMP, 0.22);
      s.shadedEllipse(cx, base - 35 * scale + bob, 10 * scale, 3.2 * scale, makeRamp('#b8b0a4'), 0.14);
    }
    // Lower face covered by crimson bandit scarf + hooded cowl
    s.shadedEllipse(cx, base - 41 * scale + bob, 6.6 * scale, 6.8 * scale, SKIN_RAMP, 0.05);
    s.rect(cx - 6.5 * scale, base - 40 * scale + bob, 13 * scale, 5 * scale, scarf[2]);
    s.shadedPoly(
      [
        [cx - 8 * scale, base - 42 * scale + bob],
        [cx, base - 52 * scale + bob],
        [cx + 8 * scale, base - 42 * scale + bob],
      ],
      isCapt ? IRON_RAMP : scarf,
      (x, y, ry) => 0.48 + (1 - ry) * 0.28 + bayer2(x, y) * 0.1
    );
    // Glinting eyes beneath hood
    s.rect(cx - 3.5 * scale, base - 43 * scale + bob, 2.5, 2, [254, 240, 138], 255, false);
    s.rect(cx + 1.5 * scale, base - 43 * scale + bob, 2.5, 2, [254, 240, 138], 255, false);
    // Weapons: Crossbow for archer, Greataxe for captain, Curved Saber for scout
    if (isArch) {
      s.rect(cx + 8 * scale, base - 25 * scale + bob, 14 * scale, 3, WOOD_RAMP[2]);
      s.capsule(cx + 17 * scale, base - 34 * scale + bob, cx + 17 * scale, base - 16 * scale + bob, 1.4, IRON_RAMP, 0.22);
    } else if (isCapt) {
      s.capsule(cx + 14 * scale, base - 50 * scale + bob, cx + 10 * scale, base - 6 * scale, 1.8 * scale, WOOD_RAMP);
      s.shadedPoly(
        [[cx + 14 * scale, base - 50 * scale + bob], [cx + 27 * scale, base - 45 * scale + bob], [cx + 24 * scale, base - 34 * scale + bob], [cx + 13 * scale, base - 38 * scale + bob]],
        IRON_RAMP,
        () => 0.78
      );
      s.px(cx + 25 * scale, base - 38 * scale + bob, [220, 38, 38]);
    } else {
      s.capsule(cx + 12 * scale, base - 22 * scale + bob, cx + 22 * scale, base - 41 * scale + bob, 1.8, IRON_RAMP, 0.26);
      s.rect(cx + 9 * scale, base - 23 * scale + bob, 6, 2, GOLD_RAMP[3]);
    }
  } else if (isWisp) {
    // Floating tattered ghostly mantle with glowing eyes & lantern/scythe
    const hover = bob * 1.5 - 8;
    s.shadedPoly(
      [
        [cx - 11 * scale, base - 44 * scale + hover],
        [cx + 11 * scale, base - 44 * scale + hover],
        [cx + 15 * scale, base - 12 * scale + hover],
        [cx + 6 * scale, base - 19 * scale + hover],
        [cx, base - 9 * scale + hover],
        [cx - 7 * scale, base - 18 * scale + hover],
        [cx - 15 * scale, base - 11 * scale + hover],
      ],
      body,
      (x, y, ry) => 0.48 - ry * 0.22 + bayer2(x, y) * 0.1
    );
    s.shadedEllipse(cx, base - 45 * scale + hover, 9 * scale, 10 * scale, body, 0.12);
    // Recessed hood darkness & burning spectral eyes
    s.shadedEllipse(cx, base - 44 * scale + hover, 5.5 * scale, 5.5 * scale, [[8, 6, 12], [14, 10, 20]]);
    s.rect(cx - 3.5 * scale, base - 45 * scale + hover, 2.5 * scale, 2.5 * scale, eyeRgb, 255, false);
    s.rect(cx + 1.5 * scale, base - 45 * scale + hover, 2.5 * scale, 2.5 * scale, eyeRgb, 255, false);
    // Orbiting spectral scythe or lantern
    if (tier === 'boss') {
      s.capsule(cx + 16 * scale, base - 54 * scale + hover, cx + 10 * scale, base - 6 * scale + hover, 1.5, IRON_RAMP);
      s.shadedPoly(
        [
          [cx + 16 * scale, base - 54 * scale + hover],
          [cx + 29 * scale, base - 49 * scale + hover],
          [cx + 24 * scale, base - 41 * scale + hover],
        ],
        accent,
        () => 0.85
      );
    }
  } else if (isWolf) {
    // Low menacing armored dire wolf / abyss hound
    s.shadedEllipse(cx, base - 19 * scale + bob * 0.5, 17 * scale, 9 * scale, body, 0.04, true);
    // Legs
    s.capsule(cx - 11 * scale, base - 16 * scale, cx - 13 * scale, base - 3, 2.6 * scale, body);
    s.capsule(cx - 4 * scale, base - 16 * scale, cx - 4 * scale, base - 3, 2.4 * scale, body);
    s.capsule(cx + 7 * scale, base - 16 * scale, cx + 10 * scale, base - 3, 2.6 * scale, body);
    s.capsule(cx + 13 * scale, base - 16 * scale, cx + 15 * scale, base - 3, 2.4 * scale, body);
    // Bushy spiked tail
    s.capsule(cx + 15 * scale, base - 20 * scale, cx + 25 * scale, base - 28 * scale + bob, 3.0 * scale, body);
    // Head + snout + ears
    s.shadedEllipse(cx - 16 * scale, base - 26 * scale + bob * 0.6, 8.5 * scale, 7 * scale, body, 0.14);
    s.shadedEllipse(cx - 24 * scale, base - 24 * scale + bob * 0.6, 4.5 * scale, 3.5 * scale, body);
    s.shadedPoly([[cx - 18 * scale, base - 32 * scale], [cx - 15 * scale, base - 40 * scale], [cx - 12 * scale, base - 32 * scale]], accent, () => 0.72);
    s.shadedPoly([[cx - 12 * scale, base - 32 * scale], [cx - 9 * scale, base - 39 * scale], [cx - 7 * scale, base - 32 * scale]], accent, () => 0.72);
    // Spine crests
    s.px(cx - 6 * scale, base - 29 * scale, accent[3]);
    s.px(cx, base - 29 * scale, accent[3]);
    s.px(cx + 6 * scale, base - 28 * scale, accent[3]);
    // Glowing predator eye
    s.rect(cx - 20 * scale, base - 27.5 * scale + bob * 0.6, 3, 2.5, eyeRgb, 255, false);
  } else if (isDrake) {
    // Winged obsidian fire dragon
    const flap = [0, -5, -8, -3][frame % 4];
    // Huge bat wings
    s.shadedPoly(
      [
        [cx - 6, base - 36 + bob],
        [cx - 34, base - 58 + flap],
        [cx - 30, base - 32 + flap * 0.5],
        [cx - 14, base - 24],
      ],
      accent,
      (x, y, ry) => 0.42 + (1 - ry) * 0.35 + bayer2(x, y) * 0.1
    );
    s.shadedPoly(
      [
        [cx + 6, base - 36 + bob],
        [cx + 34, base - 58 + flap],
        [cx + 30, base - 32 + flap * 0.5],
        [cx + 14, base - 24],
      ],
      accent,
      (x, y, ry) => 0.42 + (1 - ry) * 0.35 + bayer2(x, y) * 0.1
    );
    s.shadedEllipse(cx, base - 24 + bob, 14, 15, body, 0.08, true);
    s.shadedEllipse(cx, base - 42 + bob, 10, 9, body, 0.16);
    s.capsule(cx - 10, base - 14, cx - 14, base - 3, 4, body);
    s.capsule(cx + 10, base - 14, cx + 14, base - 3, 4, body);
    // Horns & glowing magma eyes
    s.capsule(cx - 6, base - 48 + bob, cx - 13, base - 59 + bob, 2.2, IRON_RAMP);
    s.capsule(cx + 6, base - 48 + bob, cx + 13, base - 59 + bob, 2.2, IRON_RAMP);
    s.rect(cx - 5, base - 43 + bob, 3, 3, eyeRgb, 255, false);
    s.rect(cx + 2, base - 43 + bob, 3, 3, eyeRgb, 255, false);
  } else if (isGolem) {
    // Craggy glacial stone golem with glowing chest rune core
    s.shadedEllipse(cx, base - 31 * scale + bob, 17 * scale, 16 * scale, body, 0.12, true);
    s.shadedEllipse(cx - 19 * scale, base - 29 * scale + bob, 7 * scale, 10 * scale, body, 0.15);
    s.shadedEllipse(cx + 19 * scale, base - 29 * scale + bob, 7 * scale, 10 * scale, body, 0.15);
    s.capsule(cx - 18 * scale, base - 22 * scale, cx - 20 * scale, base - 5, 5.5 * scale, body);
    s.capsule(cx + 18 * scale, base - 22 * scale, cx + 20 * scale, base - 5, 5.5 * scale, body);
    s.capsule(cx - 8 * scale, base - 16 * scale, cx - 9 * scale, base - 3, 5.5 * scale, body);
    s.capsule(cx + 8 * scale, base - 16 * scale, cx + 9 * scale, base - 3, 5.5 * scale, body);
    // Glowing rune core & eyes
    s.shadedEllipse(cx, base - 32 * scale + bob, 4.5 * scale, 5.5 * scale, accent, 0.35);
    s.rect(cx - 5 * scale, base - 44 * scale + bob, 3.5, 2.5, eyeRgb, 255, false);
    s.rect(cx + 2 * scale, base - 44 * scale + bob, 3.5, 2.5, eyeRgb, 255, false);
  } else {
    // Gothic Dread Knight / Bone Sentinel / Elder Stag / Eclipse Sovereign BOSS!
    // Sweeping tattered cape behind body
    s.shadedPoly(
      [
        [cx - 12 * scale, base - 40 * scale + bob],
        [cx + 12 * scale, base - 40 * scale + bob],
        [cx + 18 * scale + bob, base - 4],
        [cx - 18 * scale - bob, base - 4],
      ],
      tier === 'boss' ? makeRamp('#580f1d') : makeRamp('#191b26'),
      (x, y, ry) => 0.35 + (1 - ry) * 0.2 + bayer2(x, y) * 0.08
    );
    // Armored legs
    s.capsule(cx - 6 * scale, base - 19 * scale, cx - 7 * scale, base - 3, 3.5 * scale, body);
    s.capsule(cx + 6 * scale, base - 19 * scale, cx + 7 * scale, base - 3, 3.5 * scale, body);
    // Heavy chest cuirass & pauldrons
    s.shadedEllipse(cx, base - 29 * scale + bob, 11 * scale, 12.5 * scale, body, 0.08, true);
    s.shadedEllipse(cx - 12 * scale, base - 36 * scale + bob, 5.8 * scale, 5.2 * scale, body, 0.16);
    s.shadedEllipse(cx + 12 * scale, base - 36 * scale + bob, 5.8 * scale, 5.2 * scale, body, 0.16);
    s.rect(cx - 1.5, base - 39 * scale + bob, 3, 18 * scale, accent[3]);
    // Greathelm / Crown / Stag Antlers
    s.shadedEllipse(cx, base - 45 * scale + bob, 6.8 * scale, 7.6 * scale, body, 0.14);
    if (isStag || tier === 'boss') {
      // Imposing antlers / eclipse sovereign horns
      s.capsule(cx - 5 * scale, base - 50 * scale + bob, cx - 17 * scale, base - 64 * scale + bob, 2.0, accent, 0.25);
      s.capsule(cx + 5 * scale, base - 50 * scale + bob, cx + 17 * scale, base - 64 * scale + bob, 2.0, accent, 0.25);
      s.capsule(cx - 11 * scale, base - 56 * scale + bob, cx - 13 * scale, base - 66 * scale + bob, 1.4, accent, 0.3);
      s.capsule(cx + 11 * scale, base - 56 * scale + bob, cx + 13 * scale, base - 66 * scale + bob, 1.4, accent, 0.3);
    }
    // Visor slit & burning eyes
    s.rect(cx - 4.5 * scale, base - 46 * scale + bob, 9 * scale, 3, [8, 6, 10]);
    s.rect(cx - 3.5 * scale, base - 45.5 * scale + bob, 2.6, 2.2, eyeRgb, 255, false);
    s.rect(cx + 1.0 * scale, base - 45.5 * scale + bob, 2.6, 2.2, eyeRgb, 255, false);
    // Colossal weapon resting at right side
    s.capsule(cx + 15 * scale, base - 50 * scale + bob, cx + 19 * scale, base - 8 * scale, 2.1 * scale, IRON_RAMP, 0.22);
    s.rect(cx + 11 * scale, base - 23 * scale + bob, 10 * scale, 3, accent[3]);
  }

  s.applyOutline([6, 6, 10]);
  return s.toCanvas();
}

export function getMonsterSpriteFrames(
  monsterId: string,
  tier: 'normal' | 'elite' | 'boss',
  bodyColor: string,
  accentColor: string
): HTMLCanvasElement[] {
  const key = `${monsterId}_${tier}_${bodyColor}_${accentColor}`;
  let frames = monsterCache.get(key);
  if (!frames) {
    frames = [0, 1, 2, 3].map((f) => drawMonsterFrame(monsterId, tier, bodyColor, accentColor, f));
    monsterCache.set(key, frames);
  }
  return frames;
}
