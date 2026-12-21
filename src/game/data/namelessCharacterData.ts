/**
 * PROJECT ECLIPSE — THE NAMELESS
 * Core animation definitions, 8-direction metadata, hitbox frames, and state enums.
 */

export const FRAME_SIZE = 128;
export const CHARACTER_PIVOT_X = 64;
export const CHARACTER_PIVOT_Y = 92;

export enum Direction8 {
  S = 0,  // 아래 (Down / Front)
  SW = 1, // 왼쪽 아래
  W = 2,  // 왼쪽
  NW = 3, // 왼쪽 위
  N = 4,  // 위 (Up / Back)
  NE = 5, // 오른쪽 위
  E = 6,  // 오른쪽
  SE = 7, // 오른쪽 아래
}

export const DIRECTION_LIST: Direction8[] = [
  Direction8.S,
  Direction8.SW,
  Direction8.W,
  Direction8.NW,
  Direction8.N,
  Direction8.NE,
  Direction8.E,
  Direction8.SE,
];

export interface DirectionMeta {
  id: Direction8;
  code: string;
  labelKo: string;
  labelEn: string;
  /** World-space unit vector (x right, y down) */
  vx: number;
  vy: number;
  /** Yaw in radians where 0 = facing South (+Y / toward camera) */
  yaw: number;
}

const SQRT2_INV = Math.SQRT1_2;

export const DIRECTION_META: Record<Direction8, DirectionMeta> = {
  [Direction8.S]:  { id: Direction8.S,  code: 'S',  labelKo: '아래',       labelEn: 'South',      vx: 0,          vy: 1,          yaw: 0 },
  [Direction8.SW]: { id: Direction8.SW, code: 'SW', labelKo: '왼쪽 아래',  labelEn: 'South-West', vx: -SQRT2_INV, vy: SQRT2_INV,  yaw: -Math.PI * 0.25 },
  [Direction8.W]:  { id: Direction8.W,  code: 'W',  labelKo: '왼쪽',       labelEn: 'West',       vx: -1,         vy: 0,          yaw: -Math.PI * 0.5 },
  [Direction8.NW]: { id: Direction8.NW, code: 'NW', labelKo: '왼쪽 위',    labelEn: 'North-West', vx: -SQRT2_INV, vy: -SQRT2_INV, yaw: -Math.PI * 0.75 },
  [Direction8.N]:  { id: Direction8.N,  code: 'N',  labelKo: '위',         labelEn: 'North',      vx: 0,          vy: -1,         yaw: Math.PI },
  [Direction8.NE]: { id: Direction8.NE, code: 'NE', labelKo: '오른쪽 위',  labelEn: 'North-East', vx: SQRT2_INV,  vy: -SQRT2_INV, yaw: Math.PI * 0.75 },
  [Direction8.E]:  { id: Direction8.E,  code: 'E',  labelKo: '오른쪽',     labelEn: 'East',       vx: 1,          vy: 0,          yaw: Math.PI * 0.5 },
  [Direction8.SE]: { id: Direction8.SE, code: 'SE', labelKo: '오른쪽 아래', labelEn: 'South-East', vx: SQRT2_INV,  vy: SQRT2_INV,  yaw: Math.PI * 0.25 },
};

export function vectorToDirection8(dx: number, dy: number): Direction8 {
  if (dx === 0 && dy === 0) return Direction8.S;
  const angle = Math.atan2(dy, dx); // 0 = E, PI/2 = S, PI/-PI = W, -PI/2 = N
  // Map to 8 sectors centered on E, SE, S, SW, W, NW, N, NE
  const octant = Math.round(angle / (Math.PI / 4));
  switch (octant) {
    case 0: return Direction8.E;
    case 1: return Direction8.SE;
    case 2: return Direction8.S;
    case 3: return Direction8.SW;
    case 4:
    case -4: return Direction8.W;
    case -3: return Direction8.NW;
    case -2: return Direction8.N;
    case -1: return Direction8.NE;
    default: return Direction8.S;
  }
}

export enum AnimState {
  IDLE = 'IDLE',
  WALK = 'WALK',
  RUN = 'RUN',
  SPRINT = 'SPRINT',
  TURN = 'TURN',
  JUMP = 'JUMP',
  FALL = 'FALL',
  LANDING = 'LANDING',
  ATTACK_01 = 'ATTACK_01',
  ATTACK_02 = 'ATTACK_02',
  ATTACK_03 = 'ATTACK_03',
  HEAVY_ATTACK = 'HEAVY_ATTACK',
  CHARGED_ATTACK = 'CHARGED_ATTACK',
  BLOCK = 'BLOCK',
  PARRY = 'PARRY',
  DODGE = 'DODGE',
  HIT = 'HIT',
  HIT_BACK = 'HIT_BACK',
  KNOCKBACK = 'KNOCKBACK',
  DEATH = 'DEATH',
  VICTORY = 'VICTORY',
  INTERACT = 'INTERACT',
  PICKUP = 'PICKUP',
  DRINK_POTION = 'DRINK_POTION',
  CAST_SKILL = 'CAST_SKILL',
}

export type AnimCategory = 'Basic' | 'Aerial' | 'Combat' | 'Reaction' | 'Special';

export interface HitboxSpec {
  /** Frame index (inclusive) when attack hitbox activates */
  startFrame: number;
  /** Frame index (inclusive) when attack hitbox deactivates */
  endFrame: number;
  /** Forward distance from player center (world px) */
  forwardOffset: number;
  /** Circular hit radius (world px) */
  radius: number;
  /** Arc half-angle in radians (PI = full circle) */
  arcHalfAngle: number;
  damage: number;
  knockback: number;
  hitstopSec: number;
  staminaCost: number;
  manaGain: number;
  vfxType: 'slash_right' | 'slash_up' | 'slash_down' | 'slash_heavy' | 'slash_charge' | 'shockwave';
}

export interface AnimationDef {
  state: AnimState;
  key: string; // matches filename <key>.png
  labelEn: string;
  labelKo: string;
  category: AnimCategory;
  frames: number;
  fps: number;
  loop: boolean;
  /** Hold on last frame when non-looping (e.g., DEATH) */
  holdLastFrame?: boolean;
  /** Lock movement velocity unless root motion drives it */
  locksMovement: boolean;
  /** Earliest frame from which a combo or dodge cancel can trigger */
  cancelFromFrame?: number;
  /** Forward velocity impulse ratio (multiplied by move speed) during active phase */
  lungeSpeed?: number;
  lungeStartFrame?: number;
  lungeEndFrame?: number;
  /** Active combat hitbox definition */
  hitbox?: HitboxSpec;
  /** Frame indices that emit footstep SFX & dust */
  stepFrames?: number[];
  /** Frame index for special event (heal, pickup, interact, cast, parry) */
  eventFrame?: number;
  /** Description shown in the inspector */
  description: string;
  /** URL path to generated sprite sheet PNG */
  sheetUrl: string;
}

const BASE_PATH = `${(import.meta.env.BASE_URL || './').replace(/\/?$/, '/')}assets/characters/nameless`;

export const ANIMATION_DEFS: Record<AnimState, AnimationDef> = {
  [AnimState.IDLE]: {
    state: AnimState.IDLE,
    key: 'idle',
    labelEn: 'Idle',
    labelKo: '기본 대기',
    category: 'Basic',
    frames: 6,
    fps: 6,
    loop: true,
    locksMovement: false,
    description: 'Slow breathing cycle with cloak sway, faint visor eye pulse, and leaking dark aura.',
    sheetUrl: `${BASE_PATH}/idle.png`,
  },
  [AnimState.WALK]: {
    state: AnimState.WALK,
    key: 'walk',
    labelEn: 'Walk',
    labelKo: '걷기',
    category: 'Basic',
    frames: 8,
    fps: 9,
    loop: true,
    locksMovement: false,
    stepFrames: [2, 6],
    description: 'Deliberate armored march with shoulder counter-twist and weight transfer.',
    sheetUrl: `${BASE_PATH}/walk.png`,
  },
  [AnimState.RUN]: {
    state: AnimState.RUN,
    key: 'run',
    labelEn: 'Run',
    labelKo: '달리기',
    category: 'Basic',
    frames: 8,
    fps: 12,
    loop: true,
    locksMovement: false,
    stepFrames: [1, 5],
    description: 'Forward-leaning combat stride with trailing greatsword and billowing mantle.',
    sheetUrl: `${BASE_PATH}/run.png`,
  },
  [AnimState.SPRINT]: {
    state: AnimState.SPRINT,
    key: 'sprint',
    labelEn: 'Sprint',
    labelKo: '전력 질주',
    category: 'Basic',
    frames: 8,
    fps: 15,
    loop: true,
    locksMovement: false,
    stepFrames: [0, 4],
    description: 'Low aggressive charge with sword swept far back and cloak fully streaming.',
    sheetUrl: `${BASE_PATH}/sprint.png`,
  },
  [AnimState.TURN]: {
    state: AnimState.TURN,
    key: 'turn',
    labelEn: 'Turn',
    labelKo: '방향 전환',
    category: 'Basic',
    frames: 4,
    fps: 14,
    loop: false,
    locksMovement: false,
    description: 'Crisp armored pivot shifting torso, cloak inertia, and blade counterweight.',
    sheetUrl: `${BASE_PATH}/turn.png`,
  },
  [AnimState.JUMP]: {
    state: AnimState.JUMP,
    key: 'jump',
    labelEn: 'Jump',
    labelKo: '점프',
    category: 'Aerial',
    frames: 4,
    fps: 11,
    loop: false,
    holdLastFrame: true,
    locksMovement: false,
    description: 'Coiled knee compression into upward armored leap with cloak trailing below.',
    sheetUrl: `${BASE_PATH}/jump.png`,
  },
  [AnimState.FALL]: {
    state: AnimState.FALL,
    key: 'fall',
    labelEn: 'Fall',
    labelKo: '낙하',
    category: 'Aerial',
    frames: 4,
    fps: 10,
    loop: true,
    locksMovement: false,
    description: 'Suspended descent with legs extended and tattered cloak flaring upward.',
    sheetUrl: `${BASE_PATH}/fall.png`,
  },
  [AnimState.LANDING]: {
    state: AnimState.LANDING,
    key: 'landing',
    labelEn: 'Landing',
    labelKo: '착지',
    category: 'Aerial',
    frames: 4,
    fps: 12,
    loop: false,
    locksMovement: true,
    cancelFromFrame: 3,
    stepFrames: [1],
    description: 'Heavy crouched absorption with cape whipping downward and recovering to stance.',
    sheetUrl: `${BASE_PATH}/landing.png`,
  },
  [AnimState.ATTACK_01]: {
    state: AnimState.ATTACK_01,
    key: 'attack_01',
    labelEn: 'Attack 01',
    labelKo: '기본 베기',
    category: 'Combat',
    frames: 7,
    fps: 14,
    loop: false,
    locksMovement: true,
    cancelFromFrame: 4,
    lungeSpeed: 135,
    lungeStartFrame: 2,
    lungeEndFrame: 3,
    hitbox: {
      startFrame: 2,
      endFrame: 3,
      forwardOffset: 34,
      radius: 40,
      arcHalfAngle: 1.35,
      damage: 24,
      knockback: 140,
      hitstopSec: 0.055,
      staminaCost: 12,
      manaGain: 8,
      vfxType: 'slash_right',
    },
    description: 'Horizontal right-to-left greatsword cleave with wide crimson-silver smear arc.',
    sheetUrl: `${BASE_PATH}/attack_01.png`,
  },
  [AnimState.ATTACK_02]: {
    state: AnimState.ATTACK_02,
    key: 'attack_02',
    labelEn: 'Attack 02',
    labelKo: '올려 베기',
    category: 'Combat',
    frames: 7,
    fps: 14,
    loop: false,
    locksMovement: true,
    cancelFromFrame: 4,
    lungeSpeed: 155,
    lungeStartFrame: 2,
    lungeEndFrame: 3,
    hitbox: {
      startFrame: 2,
      endFrame: 3,
      forwardOffset: 36,
      radius: 42,
      arcHalfAngle: 1.25,
      damage: 30,
      knockback: 170,
      hitstopSec: 0.065,
      staminaCost: 14,
      manaGain: 10,
      vfxType: 'slash_up',
    },
    description: 'Rising reverse diagonal uppercut launching embers along the steel arc.',
    sheetUrl: `${BASE_PATH}/attack_02.png`,
  },
  [AnimState.ATTACK_03]: {
    state: AnimState.ATTACK_03,
    key: 'attack_03',
    labelEn: 'Attack 03',
    labelKo: '내려 베기',
    category: 'Combat',
    frames: 8,
    fps: 13,
    loop: false,
    locksMovement: true,
    cancelFromFrame: 6,
    lungeSpeed: 185,
    lungeStartFrame: 2,
    lungeEndFrame: 4,
    hitbox: {
      startFrame: 3,
      endFrame: 4,
      forwardOffset: 42,
      radius: 48,
      arcHalfAngle: 1.15,
      damage: 46,
      knockback: 260,
      hitstopSec: 0.095,
      staminaCost: 20,
      manaGain: 15,
      vfxType: 'slash_down',
    },
    description: 'Finisher overhead slam driving the black-iron blade deep into the flagstones.',
    sheetUrl: `${BASE_PATH}/attack_03.png`,
  },
  [AnimState.HEAVY_ATTACK]: {
    state: AnimState.HEAVY_ATTACK,
    key: 'heavy_attack',
    labelEn: 'Heavy Attack',
    labelKo: '강공격',
    category: 'Combat',
    frames: 10,
    fps: 13,
    loop: false,
    locksMovement: true,
    cancelFromFrame: 8,
    lungeSpeed: 220,
    lungeStartFrame: 4,
    lungeEndFrame: 5,
    hitbox: {
      startFrame: 4,
      endFrame: 6,
      forwardOffset: 44,
      radius: 54,
      arcHalfAngle: 1.65,
      damage: 62,
      knockback: 320,
      hitstopSec: 0.11,
      staminaCost: 28,
      manaGain: 18,
      vfxType: 'slash_heavy',
    },
    description: 'Slow coiled anticipation unleashing a punishing wide eclipse cleave.',
    sheetUrl: `${BASE_PATH}/heavy_attack.png`,
  },
  [AnimState.CHARGED_ATTACK]: {
    state: AnimState.CHARGED_ATTACK,
    key: 'charged_attack',
    labelEn: 'Charged Attack',
    labelKo: '차지 공격',
    category: 'Combat',
    frames: 10,
    fps: 12,
    loop: false,
    locksMovement: true,
    cancelFromFrame: 8,
    lungeSpeed: 260,
    lungeStartFrame: 5,
    lungeEndFrame: 6,
    hitbox: {
      startFrame: 5,
      endFrame: 7,
      forwardOffset: 48,
      radius: 66,
      arcHalfAngle: Math.PI,
      damage: 88,
      knockback: 380,
      hitstopSec: 0.135,
      staminaCost: 34,
      manaGain: 22,
      vfxType: 'slash_charge',
    },
    description: 'Darkness gathers violently into the greatsword before a 360-degree crimson shockwave.',
    sheetUrl: `${BASE_PATH}/charged_attack.png`,
  },
  [AnimState.BLOCK]: {
    state: AnimState.BLOCK,
    key: 'block',
    labelEn: 'Block',
    labelKo: '방어',
    category: 'Combat',
    frames: 4,
    fps: 8,
    loop: true,
    locksMovement: false,
    description: 'Braced diagonal greatsword guard reducing incoming damage by 75%.',
    sheetUrl: `${BASE_PATH}/block.png`,
  },
  [AnimState.PARRY]: {
    state: AnimState.PARRY,
    key: 'parry',
    labelEn: 'Parry',
    labelKo: '패링',
    category: 'Combat',
    frames: 6,
    fps: 14,
    loop: false,
    locksMovement: true,
    cancelFromFrame: 4,
    eventFrame: 2,
    description: 'Timed upward deflection with blinding silver-white steel clash flare.',
    sheetUrl: `${BASE_PATH}/parry.png`,
  },
  [AnimState.DODGE]: {
    state: AnimState.DODGE,
    key: 'dodge',
    labelEn: 'Dodge',
    labelKo: '회피',
    category: 'Combat',
    frames: 7,
    fps: 16,
    loop: false,
    locksMovement: true,
    cancelFromFrame: 5,
    lungeSpeed: 390,
    lungeStartFrame: 1,
    lungeEndFrame: 4,
    description: 'Explosive low-profile phantom dash leaving dark crimson afterimages.',
    sheetUrl: `${BASE_PATH}/dodge.png`,
  },
  [AnimState.HIT]: {
    state: AnimState.HIT,
    key: 'hit_front',
    labelEn: 'Hit Front',
    labelKo: '정면 피격',
    category: 'Reaction',
    frames: 5,
    fps: 13,
    loop: false,
    locksMovement: true,
    cancelFromFrame: 4,
    description: 'Sharp torso recoil snapping helmet back with armor rattle.',
    sheetUrl: `${BASE_PATH}/hit_front.png`,
  },
  [AnimState.HIT_BACK]: {
    state: AnimState.HIT_BACK,
    key: 'hit_back',
    labelEn: 'Hit Back',
    labelKo: '후방 피격',
    category: 'Reaction',
    frames: 5,
    fps: 13,
    loop: false,
    locksMovement: true,
    cancelFromFrame: 4,
    description: 'Sudden forward hunch from a strike to the shoulder blades.',
    sheetUrl: `${BASE_PATH}/hit_back.png`,
  },
  [AnimState.KNOCKBACK]: {
    state: AnimState.KNOCKBACK,
    key: 'knockback',
    labelEn: 'Knockback',
    labelKo: '밀려남',
    category: 'Reaction',
    frames: 6,
    fps: 12,
    loop: false,
    locksMovement: true,
    cancelFromFrame: 5,
    description: 'Heavy skidding slide backward bracing the greatsword against the stone.',
    sheetUrl: `${BASE_PATH}/knockback.png`,
  },
  [AnimState.DEATH]: {
    state: AnimState.DEATH,
    key: 'death',
    labelEn: 'Death',
    labelKo: '사망',
    category: 'Reaction',
    frames: 10,
    fps: 9,
    loop: false,
    holdLastFrame: true,
    locksMovement: true,
    description: 'Staggers to one knee, collapses across the cloak as visor eyes extinguish.',
    sheetUrl: `${BASE_PATH}/death.png`,
  },
  [AnimState.VICTORY]: {
    state: AnimState.VICTORY,
    key: 'victory',
    labelEn: 'Victory',
    labelKo: '승리',
    category: 'Reaction',
    frames: 8,
    fps: 10,
    loop: false,
    holdLastFrame: true,
    locksMovement: true,
    description: 'Plants the black-iron greatsword vertically and raises gauntleted fist.',
    sheetUrl: `${BASE_PATH}/victory.png`,
  },
  [AnimState.INTERACT]: {
    state: AnimState.INTERACT,
    key: 'interact',
    labelEn: 'Interact',
    labelKo: '상호작용',
    category: 'Special',
    frames: 6,
    fps: 10,
    loop: false,
    locksMovement: true,
    eventFrame: 3,
    description: 'Extends left gauntlet toward shrine brazier or ancient seal.',
    sheetUrl: `${BASE_PATH}/interact.png`,
  },
  [AnimState.PICKUP]: {
    state: AnimState.PICKUP,
    key: 'pickup',
    labelEn: 'Pickup',
    labelKo: '아이템 획득',
    category: 'Special',
    frames: 6,
    fps: 11,
    loop: false,
    locksMovement: true,
    eventFrame: 3,
    description: 'Drops to one knee and retrieves fallen ember relic from the ground.',
    sheetUrl: `${BASE_PATH}/pickup.png`,
  },
  [AnimState.DRINK_POTION]: {
    state: AnimState.DRINK_POTION,
    key: 'drink_potion',
    labelEn: 'Drink Potion',
    labelKo: '물약 사용',
    category: 'Special',
    frames: 8,
    fps: 10,
    loop: false,
    locksMovement: true,
    eventFrame: 4,
    description: 'Uncorks crimson vial from belt and pours glowing elixir beneath the visor.',
    sheetUrl: `${BASE_PATH}/drink_potion.png`,
  },
  [AnimState.CAST_SKILL]: {
    state: AnimState.CAST_SKILL,
    key: 'cast_skill',
    labelEn: 'Cast Skill',
    labelKo: '마법 사용',
    category: 'Special',
    frames: 8,
    fps: 12,
    loop: false,
    locksMovement: true,
    eventFrame: 4,
    hitbox: {
      startFrame: 4,
      endFrame: 5,
      forwardOffset: 0,
      radius: 92,
      arcHalfAngle: Math.PI,
      damage: 54,
      knockback: 280,
      hitstopSec: 0.08,
      staminaCost: 0,
      manaGain: -30,
      vfxType: 'shockwave',
    },
    description: 'Channels crimson eclipse runes upward through the armor into a radial burst.',
    sheetUrl: `${BASE_PATH}/cast_skill.png`,
  },
};

export const ALL_ANIMATION_STATES: AnimState[] = [
  AnimState.IDLE,
  AnimState.WALK,
  AnimState.RUN,
  AnimState.SPRINT,
  AnimState.TURN,
  AnimState.JUMP,
  AnimState.FALL,
  AnimState.LANDING,
  AnimState.ATTACK_01,
  AnimState.ATTACK_02,
  AnimState.ATTACK_03,
  AnimState.HEAVY_ATTACK,
  AnimState.CHARGED_ATTACK,
  AnimState.BLOCK,
  AnimState.PARRY,
  AnimState.DODGE,
  AnimState.HIT,
  AnimState.HIT_BACK,
  AnimState.KNOCKBACK,
  AnimState.DEATH,
  AnimState.VICTORY,
  AnimState.INTERACT,
  AnimState.PICKUP,
  AnimState.DRINK_POTION,
  AnimState.CAST_SKILL,
];

export const ANIMATION_CATEGORIES: AnimCategory[] = [
  'Basic',
  'Aerial',
  'Combat',
  'Reaction',
  'Special',
];
