/**
 * PROJECT ECLIPSE — THE NAMELESS
 * Deterministic 3D-to-HD-Pixel-Art Character Rasterizer.
 *
 * Generates crisp, unblurred, transparent 96×96 pixel sprite frames across
 * all 8 directions and all 25 animations with consistent armor silhouette,
 * fluted pauldrons, silver trim, crimson visor eyes, tattered cloak physics,
 * waist potion vial, oversized black-iron greatsword, leaking dark aura,
 * and baked slash smear arcs.
 */

import {
  ANIMATION_DEFS,
  AnimState,
  CHARACTER_PIVOT_X,
  CHARACTER_PIVOT_Y,
  DIRECTION_META,
  Direction8,
  FRAME_SIZE,
} from './data/namelessCharacterData.ts';

interface Vec3 {
  x: number;
  y: number;
  z: number;
}

const MAT_EMPTY = 0;
const MAT_ARMOR = 1;
const MAT_SILVER = 2;
const MAT_CLOAK_OUT = 3;
const MAT_CLOAK_IN = 4;
const MAT_LEATHER = 5;
const MAT_EYE = 6;
const MAT_BLADE = 7;
const MAT_BLADE_EDGE = 8;
const MAT_CRIMSON_VFX = 9;
const MAT_SILVER_VFX = 10;
const MAT_SMOKE = 11;
const MAT_GOLD_SLIT = 12; // dark visor interior recess

const OUTLINED_MATS = new Set([
  MAT_ARMOR,
  MAT_SILVER,
  MAT_CLOAK_OUT,
  MAT_CLOAK_IN,
  MAT_LEATHER,
  MAT_BLADE,
  MAT_BLADE_EDGE,
  MAT_GOLD_SLIT,
]);

type RGB = [number, number, number];

const RAMPS: Record<number, RGB[]> = {
  // Obsidian dark plate armor (moody soot-iron with crisp moonlight speculars)
  [MAT_ARMOR]: [
    [10, 12, 18],
    [18, 21, 30],
    [29, 34, 47],
    [46, 54, 72],
    [76, 88, 116],
  ],
  // Forged silver trim & engravings (refined cool pewter to bright edge glint)
  [MAT_SILVER]: [
    [52, 58, 74],
    [96, 106, 126],
    [146, 156, 178],
    [198, 206, 224],
    [238, 242, 252],
  ],
  // Outer tattered cloak (matte soot-black with faint indigo shift)
  [MAT_CLOAK_OUT]: [
    [9, 9, 14],
    [16, 16, 24],
    [26, 27, 39],
    [41, 42, 59],
  ],
  // Inner cloak lining (dried blood crimson)
  [MAT_CLOAK_IN]: [
    [32, 6, 12],
    [60, 11, 22],
    [98, 18, 34],
    [138, 28, 46],
  ],
  // Dark belt leather & sword grip
  [MAT_LEATHER]: [
    [24, 15, 13],
    [46, 28, 22],
    [74, 46, 35],
    [102, 66, 48],
  ],
  // Black-iron greatsword fuller & core
  [MAT_BLADE]: [
    [14, 16, 24],
    [28, 32, 46],
    [48, 55, 76],
    [78, 88, 116],
    [118, 130, 162],
  ],
  // Razor edge bevel of the greatsword
  [MAT_BLADE_EDGE]: [
    [74, 82, 102],
    [134, 146, 172],
    [194, 204, 226],
    [238, 243, 255],
  ],
};

// Light direction: upper-left-front cool moonlight (screen-space oriented)
const LIGHT_LEN = Math.hypot(-0.48, 0.72, 0.50);
const LX = -0.48 / LIGHT_LEN;
const LY = 0.72 / LIGHT_LEN;
const LZ = 0.50 / LIGHT_LEN;

// Subtle crimson under-rim light
const RL_LEN = Math.hypot(0.65, -0.30, 0.35);
const RLX = 0.65 / RL_LEN;
const RLY = -0.30 / RL_LEN;
const RLZ = 0.35 / RL_LEN;

// Quarter-view camera pitch constants
const COS_P = 0.91;
const SIN_P = 0.41;

function clamp(v: number, min: number, max: number): number {
  return v < min ? min : v > max ? max : v;
}

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

function smooth(t: number): number {
  const c = clamp(t, 0, 1);
  return c * c * (3 - 2 * c);
}

function vAdd(a: Vec3, b: Vec3): Vec3 {
  return { x: a.x + b.x, y: a.y + b.y, z: a.z + b.z };
}

function vSub(a: Vec3, b: Vec3): Vec3 {
  return { x: a.x - b.x, y: a.y - b.y, z: a.z - b.z };
}

function vScale(a: Vec3, s: number): Vec3 {
  return { x: a.x * s, y: a.y * s, z: a.z * s };
}

function vLen(a: Vec3): number {
  return Math.hypot(a.x, a.y, a.z);
}

function vNorm(a: Vec3): Vec3 {
  const l = vLen(a);
  if (l < 1e-6) return { x: 0, y: 1, z: 0 };
  return { x: a.x / l, y: a.y / l, z: a.z / l };
}

function vCross(a: Vec3, b: Vec3): Vec3 {
  return {
    x: a.y * b.z - a.z * b.y,
    y: a.z * b.x - a.x * b.z,
    z: a.x * b.y - a.y * b.x,
  };
}

function vDot(a: Vec3, b: Vec3): number {
  return a.x * b.x + a.y * b.y + a.z * b.z;
}

function rotX(v: Vec3, a: number): Vec3 {
  const c = Math.cos(a);
  const s = Math.sin(a);
  return { x: v.x, y: v.y * c - v.z * s, z: v.y * s + v.z * c };
}

function rotY(v: Vec3, a: number): Vec3 {
  const c = Math.cos(a);
  const s = Math.sin(a);
  return { x: v.x * c + v.z * s, y: v.y, z: -v.x * s + v.z * c };
}

function rotZ(v: Vec3, a: number): Vec3 {
  const c = Math.cos(a);
  const s = Math.sin(a);
  return { x: v.x * c - v.y * s, y: v.x * s + v.y * c, z: v.z };
}

/** Rotate local vector by pitch (X), yaw (Y), roll (Z) */
function rotEuler(v: Vec3, rx: number, ry: number, rz: number): Vec3 {
  let out = v;
  if (rz !== 0) out = rotZ(out, rz);
  if (rx !== 0) out = rotX(out, rx);
  if (ry !== 0) out = rotY(out, ry);
  return out;
}

function hash2(x: number, y: number, seed: number): number {
  let h = (x * 374761393 + y * 668265263 + seed * 1442695041) | 0;
  h = ((h ^ (h >> 13)) * 1274126177) | 0;
  return ((h ^ (h >> 16)) >>> 0) / 4294967295;
}

interface SlashSpec {
  /** Start angle in local horizontal/vertical plane */
  a0: number;
  a1: number;
  /** Sweep plane orientation in local coords */
  tiltX: number;
  tiltZ: number;
  innerR: number;
  outerR: number;
  centerY: number;
  centerZ: number;
  intensity: number;
  crimson: boolean;
  fullCircle?: boolean;
}

interface Pose {
  rootX: number;
  rootY: number; // height offset from ground (+up)
  rootZ: number;
  rootPitch: number; // forward lean (+ leans forward toward +Z)
  rootYaw: number;
  rootRoll: number;

  torsoPitch: number;
  torsoYaw: number;
  torsoRoll: number;

  headPitch: number;
  headYaw: number;
  headRoll: number;

  /** Foot positions relative to rootXZ on ground plane */
  lFoot: Vec3;
  rFoot: Vec3;
  lKneeBias: Vec3;
  rKneeBias: Vec3;

  /** Hand target positions in character torso-aligned space (origin = pelvis) */
  rHand: Vec3; // Sword hand (-X side)
  lHand: Vec3; // Off hand (+X side)

  /** Sword direction vector in character space (from hilt toward tip) */
  swordDir: Vec3;
  /** Sword blade flat normal hint (determines wide face orientation) */
  swordFlat: Vec3;
  /** Optional detached sword position (e.g., victory planted or death fallen) */
  swordOverridePos?: Vec3;
  swordLengthScale?: number;
  /** Whether blade glows with crimson dark magic */
  swordGlow: number;

  /** Cloak dynamics */
  cloakWindX: number;
  cloakWindY: number;
  cloakWindZ: number;
  cloakFlare: number;
  cloakWavePhase: number;

  /** Eye glow brightness 0..1.4 */
  eyeGlow: number;
  /** Dark armor leak intensity 0..1.5 */
  auraIntensity: number;

  /** Optional baked slash arc */
  slash?: SlashSpec;
  /** Optional parry cross-flare */
  parryFlash?: number;
  /** Optional potion held in left hand (0..1 glow) */
  showPotion?: number;
  /** Optional cast rune burst */
  castAura?: number;
  /** Optional charge orb at sword crossguard */
  chargeOrb?: number;
  /** Optional collapse full body lie-down pitch override (0=standing, 1=flat prone) */
  collapseAmount?: number;
}

function defaultPose(): Pose {
  return {
    rootX: 0,
    rootY: 0,
    rootZ: 0,
    rootPitch: 0.05,
    rootYaw: 0,
    rootRoll: 0,

    torsoPitch: 0.04,
    torsoYaw: -0.08,
    torsoRoll: 0,

    headPitch: 0.06,
    headYaw: 0.08,
    headRoll: 0,

    // Character's right side is -X, left side is +X
    rFoot: { x: -5.6, y: 0, z: 2.2 },
    lFoot: { x: 5.8, y: 0, z: -2.0 },
    rKneeBias: { x: -1.5, y: 1.5, z: 10 },
    lKneeBias: { x: 1.5, y: 1.5, z: 10 },

    rHand: { x: -11.5, y: 10.5, z: 6.5 },
    lHand: { x: 10.2, y: 10.0, z: 5.0 },

    swordDir: vNorm({ x: -0.35, y: -0.62, z: -0.70 }),
    swordFlat: { x: 0.25, y: 0.5, z: -0.8 },
    swordGlow: 0.15,

    cloakWindX: 0.6,
    cloakWindY: 0,
    cloakWindZ: -4.5,
    cloakFlare: 1.0,
    cloakWavePhase: 0,

    eyeGlow: 0.95,
    auraIntensity: 0.55,
  };
}

/** Smooth two-bone IK solver */
function solveIK(origin: Vec3, target: Vec3, l1: number, l2: number, bendDir: Vec3): Vec3 {
  const diff = vSub(target, origin);
  const dist = clamp(vLen(diff), 0.1, l1 + l2 - 0.05);
  const dir = vNorm(diff);
  const cosA = clamp((l1 * l1 + dist * dist - l2 * l2) / (2 * l1 * dist), -1, 1);
  const along = l1 * cosA;
  const perp = Math.sqrt(Math.max(0, l1 * l1 - along * along));
  // Orthogonalize bendDir against dir
  const proj = vDot(bendDir, dir);
  let bend = vSub(bendDir, vScale(dir, proj));
  if (vLen(bend) < 1e-4) {
    bend = { x: 0, y: 0, z: 1 };
  } else {
    bend = vNorm(bend);
  }
  return vAdd(vAdd(origin, vScale(dir, along)), vScale(bend, perp));
}

function getPose(state: AnimState, frame: number, totalFrames: number): Pose {
  const p = defaultPose();
  const t = totalFrames > 1 ? frame / (totalFrames - 1) : 0;
  const loopT = (frame / totalFrames) * Math.PI * 2;
  p.cloakWavePhase = loopT;

  switch (state) {
    case AnimState.IDLE: {
      const breath = Math.sin(loopT);
      p.rootY = breath * 0.8;
      p.torsoPitch = 0.05 + breath * 0.04;
      p.headPitch = 0.05 - breath * 0.02;
      p.rHand = { x: -11.8, y: 10.2 + breath * 0.9, z: 6.2 };
      p.lHand = { x: 10.5, y: 10.5 + breath * 0.6, z: 4.5 };
      p.swordDir = vNorm({ x: -0.28, y: -0.58 - breath * 0.04, z: -0.76 });
      p.cloakWindX = Math.sin(loopT) * 1.4;
      p.cloakWindZ = -4.2 - Math.cos(loopT) * 1.3;
      p.eyeGlow = 0.85 + Math.sin(loopT) * 0.28;
      p.auraIntensity = 0.55 + Math.sin(loopT + 1) * 0.18;
      break;
    }

    case AnimState.WALK: {
      const s = Math.sin(loopT);
      const c = Math.cos(loopT);
      p.rootY = Math.abs(c) * 1.5 - 0.5;
      p.rootPitch = 0.10;
      p.torsoYaw = -s * 0.14;
      p.torsoRoll = s * 0.04;
      p.headPitch = 0.04;
      p.headYaw = s * 0.10;
      p.rFoot = { x: -5.4, y: Math.max(0, c * 4.0), z: s * 9.0 };
      p.lFoot = { x: 5.4, y: Math.max(0, -c * 4.0), z: -s * 9.0 };
      p.rHand = { x: -12.0, y: 10.0 + Math.abs(s) * 0.8, z: 5.0 - s * 3.0 };
      p.lHand = { x: 10.5, y: 10.2, z: 3.5 + s * 4.2 };
      p.swordDir = vNorm({ x: -0.25, y: -0.55, z: -0.80 });
      p.cloakWindZ = -6.8 - Math.abs(s) * 1.6;
      p.cloakWindX = s * 1.6;
      p.cloakFlare = 1.15;
      break;
    }

    case AnimState.RUN: {
      const s = Math.sin(loopT);
      const c = Math.cos(loopT);
      p.rootY = Math.abs(c) * 3.2 - 1.0;
      p.rootPitch = 0.28;
      p.torsoYaw = -s * 0.24;
      p.torsoPitch = 0.12;
      p.headPitch = -0.18;
      p.headYaw = s * 0.18;
      p.rFoot = { x: -5.0, y: Math.max(0, c * 6.5), z: s * 13.5 };
      p.lFoot = { x: 5.0, y: Math.max(0, -c * 6.5), z: -s * 13.5 };
      p.rHand = { x: -12.8, y: 9.0, z: 2.0 - s * 4.0 };
      p.lHand = { x: 10.8, y: 11.2, z: 6.0 + s * 6.5 };
      p.swordDir = vNorm({ x: -0.30, y: -0.36, z: -0.88 });
      p.cloakWindZ = -12.5 - Math.abs(s) * 2.5;
      p.cloakWindY = 2.0 + Math.abs(c) * 1.2;
      p.cloakWindX = s * 2.2;
      p.cloakFlare = 1.35;
      p.auraIntensity = 0.85;
      break;
    }

    case AnimState.SPRINT: {
      const s = Math.sin(loopT);
      const c = Math.cos(loopT);
      p.rootY = Math.abs(c) * 4.2 - 1.5;
      p.rootPitch = 0.44;
      p.torsoYaw = -0.22 - s * 0.20;
      p.torsoPitch = 0.18;
      p.headPitch = -0.34;
      p.headYaw = 0.16;
      p.rFoot = { x: -4.8, y: Math.max(0, c * 8.0), z: s * 16.5 };
      p.lFoot = { x: 4.8, y: Math.max(0, -c * 8.0), z: -s * 16.5 };
      p.rHand = { x: -13.5, y: 8.5, z: -4.5 };
      p.lHand = { x: 10.2, y: 10.5, z: 8.0 + s * 7.5 };
      p.swordDir = vNorm({ x: -0.38, y: -0.14, z: -0.91 });
      p.swordGlow = 0.42;
      p.cloakWindZ = -17.5 - Math.abs(s) * 2.5;
      p.cloakWindY = 4.5 + Math.abs(c) * 1.8;
      p.cloakFlare = 1.65;
      p.eyeGlow = 1.25;
      p.auraIntensity = 1.2;
      break;
    }

    case AnimState.TURN: {
      const arc = Math.sin(t * Math.PI);
      p.rootYaw = lerp(-0.55, 0.08, smooth(t));
      p.torsoYaw = lerp(-0.45, 0.12, smooth(t));
      p.rootY = -arc * 2.0;
      p.rootPitch = 0.12 + arc * 0.08;
      p.rFoot = { x: -7.0, y: arc * 2.2, z: -3.5 + t * 6 };
      p.lFoot = { x: 6.5, y: 0, z: 3.0 - t * 4 };
      p.rHand = { x: -12.5, y: 10.0, z: 3.5 + arc * 4.5 };
      p.lHand = { x: 11.0, y: 11.5, z: 4.0 + arc * 3.0 };
      p.swordDir = vNorm({ x: -0.65 * (1 - t) - 0.25 * t, y: -0.35, z: -0.55 });
      p.cloakWindX = -arc * 10.5;
      p.cloakWindZ = -6.0;
      p.cloakFlare = 1.5;
      break;
    }

    case AnimState.JUMP: {
      if (frame === 0) {
        // Coiled crouch anticipation
        p.rootY = -5.5;
        p.rootPitch = 0.30;
        p.rFoot = { x: -6.0, y: 0, z: 3.0 };
        p.lFoot = { x: 6.0, y: 0, z: -3.0 };
        p.rHand = { x: -12.5, y: 7.5, z: 3.0 };
        p.lHand = { x: 11.5, y: 8.5, z: 4.0 };
        p.swordDir = vNorm({ x: -0.45, y: -0.25, z: -0.85 });
        p.cloakWindZ = -5.5;
      } else {
        const up = smooth((frame - 0.5) / 2.5);
        p.rootY = lerp(2.0, 12.5, up);
        p.rootPitch = 0.14 - up * 0.10;
        p.rFoot = { x: -5.4, y: 3.5 + up * 4.0, z: 5.5 - up * 3.0 };
        p.lFoot = { x: 5.4, y: 1.5 + up * 1.5, z: -5.5 };
        p.rHand = { x: -13.0, y: 12.5 + up * 4.0, z: 3.0 };
        p.lHand = { x: 12.2, y: 14.0 + up * 3.5, z: 4.0 };
        p.swordDir = vNorm({ x: -0.35, y: 0.35, z: -0.85 });
        p.cloakWindZ = -7.0;
        p.cloakWindY = -8.5 * up;
        p.cloakFlare = 1.45;
      }
      break;
    }

    case AnimState.FALL: {
      const sway = Math.sin(loopT);
      p.rootY = 9.0 + sway * 1.2;
      p.rootPitch = -0.10;
      p.torsoPitch = -0.06;
      p.headPitch = 0.25;
      p.rFoot = { x: -5.8, y: 3.0 + sway * 1.2, z: -3.5 };
      p.lFoot = { x: 5.8, y: 1.2 - sway * 1.0, z: 4.0 };
      p.rHand = { x: -14.2, y: 15.5, z: 1.5 };
      p.lHand = { x: 13.5, y: 16.5, z: 2.5 };
      p.swordDir = vNorm({ x: -0.55, y: 0.45, z: -0.70 });
      p.cloakWindZ = -5.5;
      p.cloakWindY = 12.5 + sway * 2.0;
      p.cloakFlare = 1.75;
      break;
    }

    case AnimState.LANDING: {
      const k = [0.65, 1.0, 0.55, 0.12][frame] ?? 0;
      p.rootY = -k * 7.8;
      p.rootPitch = 0.32 * k;
      p.torsoPitch = 0.20 * k;
      p.headPitch = -0.15 * k;
      p.rFoot = { x: -6.8, y: 0, z: 5.5 * k };
      p.lFoot = { x: 6.8, y: 0, z: -4.0 * k };
      p.rHand = { x: -13.0, y: 8.5 - k * 3.0, z: 7.0 };
      p.lHand = { x: 10.5, y: 6.0 - k * 3.5, z: 9.0 * k };
      p.swordDir = vNorm({ x: -0.45, y: -0.60, z: -0.55 });
      p.cloakWindZ = -8.5 * k - 3.5;
      p.cloakWindY = -4.5 * k;
      p.cloakFlare = 1.45;
      break;
    }

    case AnimState.ATTACK_01: {
      // Horizontal right-to-left cleave
      // 0-1 anticipation, 2-3 active cleave, 4-5 follow-through, 6 recovery
      const f = frame;
      if (f <= 1) {
        const w = f === 0 ? 0.65 : 1.0;
        p.rootY = -1.8 * w;
        p.torsoYaw = -0.82 * w;
        p.torsoPitch = 0.12 * w;
        p.headYaw = 0.65 * w;
        p.rFoot = { x: -6.8, y: 0, z: -4.0 * w };
        p.lFoot = { x: 6.8, y: 0, z: 4.5 * w };
        p.rHand = { x: -13.5, y: 12.5, z: -4.5 * w };
        p.lHand = { x: -5.5, y: 11.5, z: 5.0 };
        p.swordDir = vNorm({ x: -0.88, y: 0.25, z: -0.40 });
        p.swordGlow = 0.45 * w;
        p.cloakWindX = 5.0 * w;
        p.cloakWindZ = -6.0;
      } else if (f <= 3) {
        const s = f === 2 ? 0.52 : 1.0;
        p.rootZ = 3.5 * s;
        p.rootY = -2.2;
        p.rootPitch = 0.20;
        p.torsoYaw = lerp(-0.85, 0.95, s);
        p.headYaw = lerp(0.5, -0.55, s);
        p.rFoot = { x: -6.0, y: 0, z: 8.0 * s };
        p.lFoot = { x: 6.2, y: 0, z: -5.5 };
        const ang = lerp(-1.15, 1.15, s);
        p.rHand = { x: Math.sin(ang) * 14.5, y: 12.5, z: Math.cos(ang) * 10.5 };
        p.lHand = { x: Math.sin(ang) * 10.5 + 3.0, y: 11.5, z: Math.cos(ang) * 8.0 };
        p.swordDir = vNorm({ x: Math.sin(ang), y: 0.04, z: Math.cos(ang) });
        p.swordFlat = { x: 0, y: 1, z: 0 };
        p.swordGlow = 1.0;
        p.cloakWindX = -10.0 * s;
        p.cloakWindZ = -10.5;
        p.cloakFlare = 1.6;
        p.slash = {
          a0: f === 2 ? -1.45 : -0.45,
          a1: f === 2 ? 0.65 : 1.55,
          tiltX: 0.14,
          tiltZ: -0.10,
          innerR: 15,
          outerR: 40,
          centerY: 29,
          centerZ: 8,
          intensity: f === 2 ? 1.0 : 0.72,
          crimson: true,
        };
      } else {
        const rec = (f - 3) / 3;
        p.rootZ = lerp(3.5, 0, rec);
        p.rootY = lerp(-2.0, 0, rec);
        p.torsoYaw = lerp(0.95, -0.08, smooth(rec));
        p.headYaw = lerp(-0.5, 0.08, smooth(rec));
        p.rFoot = { x: -5.8, y: 0, z: lerp(7.0, 2.2, rec) };
        p.lFoot = { x: 6.0, y: 0, z: lerp(-5.0, -2.0, rec) };
        p.rHand = {
          x: lerp(12.5, -11.5, smooth(rec)),
          y: lerp(11.0, 10.5, smooth(rec)),
          z: lerp(7.0, 6.5, smooth(rec)),
        };
        p.lHand = {
          x: lerp(10.5, 10.2, smooth(rec)),
          y: lerp(11.0, 10.0, smooth(rec)),
          z: lerp(5.0, 5.0, smooth(rec)),
        };
        p.swordDir = vNorm({
          x: lerp(0.85, -0.35, smooth(rec)),
          y: lerp(-0.15, -0.62, smooth(rec)),
          z: lerp(0.45, -0.70, smooth(rec)),
        });
        p.swordGlow = lerp(0.65, 0.15, rec);
        p.cloakWindX = lerp(-8.0, 0.5, rec);
        p.cloakWindZ = lerp(-9.0, -4.5, rec);
      }
      break;
    }

    case AnimState.ATTACK_02: {
      // Rising diagonal uppercut (left-low to right-high)
      const f = frame;
      if (f <= 1) {
        const w = f === 0 ? 0.65 : 1.0;
        p.rootY = -4.2 * w;
        p.rootPitch = 0.28 * w;
        p.torsoYaw = 0.80 * w;
        p.rFoot = { x: -6.5, y: 0, z: 3.5 };
        p.lFoot = { x: 6.5, y: 0, z: -4.5 };
        p.rHand = { x: 10.5 * w, y: 5.5, z: 6.0 };
        p.lHand = { x: 12.5, y: 7.0, z: 4.5 };
        p.swordDir = vNorm({ x: 0.82, y: -0.55, z: 0.15 });
        p.swordGlow = 0.55 * w;
        p.cloakWindX = -5.5 * w;
      } else if (f <= 3) {
        const s = f === 2 ? 0.55 : 1.0;
        p.rootZ = 3.8 * s;
        p.rootY = lerp(-3.5, 2.5, s);
        p.rootPitch = lerp(0.18, -0.14, s);
        p.torsoYaw = lerp(0.80, -0.92, s);
        p.rFoot = { x: -6.2, y: 0, z: 8.0 * s };
        p.lFoot = { x: 6.2, y: 0, z: -5.5 };
        const ang = lerp(1.15, -1.20, s);
        p.rHand = {
          x: Math.sin(ang) * 13.5,
          y: lerp(6.5, 21.5, s),
          z: Math.cos(ang) * 10.0,
        };
        p.lHand = { x: p.rHand.x + 2.5, y: p.rHand.y - 2.0, z: p.rHand.z - 2.0 };
        p.swordDir = vNorm({ x: Math.sin(ang) * 0.72, y: lerp(-0.35, 0.90, s), z: Math.cos(ang) * 0.65 });
        p.swordGlow = 1.05;
        p.cloakWindX = 11.0 * s;
        p.cloakWindZ = -10.0;
        p.cloakFlare = 1.65;
        p.slash = {
          a0: f === 2 ? 1.50 : 0.45,
          a1: f === 2 ? -0.55 : -1.55,
          tiltX: 0.85,
          tiltZ: 0.65,
          innerR: 15,
          outerR: 40,
          centerY: 31,
          centerZ: 8,
          intensity: f === 2 ? 1.0 : 0.78,
          crimson: true,
        };
      } else {
        const rec = (f - 3) / 3;
        p.rootZ = lerp(3.8, 0, rec);
        p.rootY = lerp(2.0, 0, rec);
        p.torsoYaw = lerp(-0.90, -0.08, smooth(rec));
        p.rHand = {
          x: lerp(-12.5, -11.5, smooth(rec)),
          y: lerp(20.5, 10.5, smooth(rec)),
          z: lerp(5.0, 6.5, smooth(rec)),
        };
        p.lHand = { x: lerp(4.0, 10.2, smooth(rec)), y: lerp(14.0, 10.0, smooth(rec)), z: 5.0 };
        p.swordDir = vNorm({
          x: lerp(-0.55, -0.35, smooth(rec)),
          y: lerp(0.80, -0.62, smooth(rec)),
          z: lerp(0.20, -0.70, smooth(rec)),
        });
        p.swordGlow = lerp(0.7, 0.15, rec);
        p.cloakWindX = lerp(9.0, 0.5, rec);
      }
      break;
    }

    case AnimState.ATTACK_03: {
      // Massive overhead downward slam finisher
      const f = frame;
      if (f <= 2) {
        const w = f / 2;
        p.rootY = lerp(0, 3.0, w);
        p.rootPitch = lerp(0.05, -0.25, w);
        p.torsoPitch = lerp(0.04, -0.22, w);
        p.rFoot = { x: -6.2, y: 0, z: -2.0 };
        p.lFoot = { x: 6.2, y: 0, z: 3.5 };
        p.rHand = { x: -4.5, y: lerp(12, 24.5, w), z: lerp(6, -5.5, w) };
        p.lHand = { x: 3.5, y: lerp(12, 23.0, w), z: lerp(5, -4.5, w) };
        p.swordDir = vNorm({ x: 0.0, y: 0.72, z: -0.68 });
        p.swordGlow = 0.4 + 0.65 * w;
        p.cloakWindY = -2.0;
        p.cloakWindZ = -8.0;
        p.cloakFlare = 1.4;
      } else if (f <= 4) {
        const s = f === 3 ? 0.58 : 1.0;
        p.rootZ = 5.5 * s;
        p.rootY = lerp(1.5, -5.8, s);
        p.rootPitch = lerp(0.15, 0.48, s);
        p.torsoPitch = 0.28 * s;
        p.rFoot = { x: -6.5, y: 0, z: 9.5 * s };
        p.lFoot = { x: 6.5, y: 0, z: -6.5 };
        p.rHand = { x: -3.0, y: lerp(19.5, 4.5, s), z: lerp(10.0, 14.5, s) };
        p.lHand = { x: 2.8, y: lerp(18.5, 5.2, s), z: lerp(9.0, 13.0, s) };
        p.swordDir = vNorm({ x: 0.02, y: lerp(0.45, -0.58, s), z: lerp(0.89, 0.81, s) });
        p.swordGlow = 1.35;
        p.cloakWindZ = -13.5;
        p.cloakWindY = 6.5 * s;
        p.cloakFlare = 1.85;
        p.slash = {
          a0: f === 3 ? -1.4 : -0.3,
          a1: f === 3 ? 0.85 : 1.55,
          tiltX: Math.PI * 0.48,
          tiltZ: 0.0,
          innerR: 15,
          outerR: 42,
          centerY: 30,
          centerZ: 10,
          intensity: f === 3 ? 1.15 : 0.85,
          crimson: true,
        };
      } else {
        const rec = (f - 4) / 3;
        p.rootZ = lerp(5.5, 0, smooth(rec));
        p.rootY = lerp(-5.5, 0, smooth(rec));
        p.rootPitch = lerp(0.45, 0.05, smooth(rec));
        p.torsoPitch = lerp(0.25, 0.04, smooth(rec));
        p.rFoot = { x: -6.0, y: 0, z: lerp(8.0, 2.2, rec) };
        p.lFoot = { x: 6.0, y: 0, z: lerp(-5.5, -2.0, rec) };
        p.rHand = { x: lerp(-3.0, -11.5, smooth(rec)), y: lerp(4.8, 10.5, smooth(rec)), z: lerp(13.5, 6.5, smooth(rec)) };
        p.lHand = { x: lerp(2.8, 10.2, smooth(rec)), y: lerp(5.5, 10.0, smooth(rec)), z: lerp(12.0, 5.0, smooth(rec)) };
        p.swordDir = vNorm({
          x: lerp(0.02, -0.35, smooth(rec)),
          y: lerp(-0.55, -0.62, smooth(rec)),
          z: lerp(0.82, -0.70, smooth(rec)),
        });
        p.swordGlow = lerp(0.95, 0.15, rec);
      }
      break;
    }

    case AnimState.HEAVY_ATTACK: {
      // Heavy windup + sweeping colossal cleave
      const f = frame;
      if (f <= 3) {
        const w = f / 3;
        p.rootY = -3.8 * w;
        p.rootPitch = 0.15 * w;
        p.torsoYaw = -1.25 * w;
        p.headYaw = 0.95 * w;
        p.rFoot = { x: -7.5, y: 0, z: -5.5 * w };
        p.lFoot = { x: 7.2, y: 0, z: 5.5 * w };
        p.rHand = { x: -14.5, y: 14.5, z: -7.5 * w };
        p.lHand = { x: -6.5, y: 13.0, z: -2.0 * w };
        p.swordDir = vNorm({ x: -0.82, y: 0.22, z: -0.52 });
        p.swordGlow = 0.4 + 0.9 * w;
        p.chargeOrb = w * 0.7;
        p.auraIntensity = 1.1;
        p.cloakWindX = 8.0 * w;
        p.cloakWindZ = -7.5;
      } else if (f <= 6) {
        const s = (f - 4) / 2;
        p.rootZ = 6.5 * smooth(s);
        p.rootY = -3.2;
        p.rootPitch = 0.30;
        p.torsoYaw = lerp(-1.25, 1.35, smooth(s));
        p.headYaw = lerp(0.8, -0.8, smooth(s));
        p.rFoot = { x: -6.5, y: 0, z: 9.5 };
        p.lFoot = { x: 6.8, y: 0, z: -7.5 };
        const ang = lerp(-1.65, 1.75, smooth(s));
        p.rHand = { x: Math.sin(ang) * 15.0, y: 12.0, z: Math.cos(ang) * 11.5 };
        p.lHand = { x: Math.sin(ang) * 11.0 + 2.0, y: 11.2, z: Math.cos(ang) * 8.5 };
        p.swordDir = vNorm({ x: Math.sin(ang), y: -0.05, z: Math.cos(ang) });
        p.swordFlat = { x: 0, y: 1, z: 0 };
        p.swordGlow = 1.45;
        p.cloakWindX = -15.0;
        p.cloakWindZ = -12.0;
        p.cloakFlare = 1.95;
        p.slash = {
          a0: ang - 1.3,
          a1: ang + 0.45,
          tiltX: 0.12,
          tiltZ: -0.08,
          innerR: 13,
          outerR: 44,
          centerY: 28,
          centerZ: 8,
          intensity: 1.25 - s * 0.35,
          crimson: true,
        };
      } else {
        const rec = (f - 6) / 3;
        p.rootZ = lerp(6.0, 0, smooth(rec));
        p.rootY = lerp(-3.0, 0, smooth(rec));
        p.torsoYaw = lerp(1.25, -0.08, smooth(rec));
        p.rHand = { x: lerp(13.5, -11.5, smooth(rec)), y: lerp(10.5, 10.5, smooth(rec)), z: lerp(6.5, 6.5, smooth(rec)) };
        p.swordDir = vNorm({
          x: lerp(0.88, -0.35, smooth(rec)),
          y: lerp(-0.22, -0.62, smooth(rec)),
          z: lerp(0.42, -0.70, smooth(rec)),
        });
        p.swordGlow = lerp(0.95, 0.15, rec);
        p.cloakWindX = lerp(-10.0, 0.5, rec);
      }
      break;
    }

    case AnimState.CHARGED_ATTACK: {
      // Dramatic eclipse charge -> spinning 360 crimson nova slash
      const f = frame;
      if (f <= 4) {
        const w = f / 4;
        p.rootY = -5.5 * w;
        p.rootPitch = 0.25 * w;
        p.torsoYaw = -0.95 * w;
        p.rFoot = { x: -7.5, y: 0, z: -4.5 * w };
        p.lFoot = { x: 7.5, y: 0, z: 5.5 * w };
        p.rHand = { x: -13.0, y: 12.0 + Math.sin(w * 12) * 0.7, z: -4.0 };
        p.lHand = { x: 8.5, y: 12.5, z: 5.5 };
        p.swordDir = vNorm({ x: -0.75, y: 0.45, z: -0.45 });
        p.swordGlow = 0.6 + w * 1.1;
        p.chargeOrb = 0.4 + w * 1.1;
        p.eyeGlow = 1.1 + w * 0.4;
        p.auraIntensity = 1.5;
        p.cloakWindZ = -10.5 - w * 5.0;
        p.cloakWindY = 3.5 + Math.sin(f * 2.2) * 2.0;
        p.cloakFlare = 1.75;
      } else if (f <= 7) {
        const s = (f - 5) / 2;
        const spin = lerp(-Math.PI * 0.65, Math.PI * 1.35, s);
        p.rootZ = 4.5;
        p.rootY = -2.0;
        p.rootYaw = spin;
        p.torsoYaw = 0.35;
        p.rHand = { x: -14.0, y: 12.5, z: 8.5 };
        p.lHand = { x: -5.5, y: 12.0, z: 6.5 };
        p.swordDir = vNorm({ x: -0.15, y: 0.0, z: 0.99 });
        p.swordFlat = { x: 0, y: 1, z: 0 };
        p.swordGlow = 1.6;
        p.auraIntensity = 1.6;
        p.cloakWindZ = -14.0;
        p.cloakFlare = 2.0;
        p.slash = {
          a0: 0,
          a1: Math.PI * 2,
          tiltX: 0.08,
          tiltZ: 0.06,
          innerR: 13,
          outerR: 45,
          centerY: 28,
          centerZ: 0,
          intensity: 1.3 - s * 0.35,
          crimson: true,
          fullCircle: true,
        };
      } else {
        const rec = (f - 7) / 2;
        p.rootZ = lerp(4.5, 0, rec);
        p.rootY = lerp(-2.0, 0, rec);
        p.torsoYaw = lerp(0.55, -0.08, rec);
        p.swordGlow = lerp(1.0, 0.2, rec);
        p.cloakWindZ = lerp(-10, -4.5, rec);
      }
      break;
    }

    case AnimState.BLOCK: {
      const b = Math.sin(loopT);
      p.rootY = -2.8 + b * 0.5;
      p.rootPitch = 0.14;
      p.torsoYaw = 0.36;
      p.headYaw = -0.32;
      p.rFoot = { x: -6.5, y: 0, z: -4.2 };
      p.lFoot = { x: 6.5, y: 0, z: 4.8 };
      p.rHand = { x: -6.0, y: 12.0, z: 9.5 };
      p.lHand = { x: 5.0, y: 16.5, z: 10.5 };
      p.swordDir = vNorm({ x: 0.62, y: 0.76, z: 0.18 });
      p.swordFlat = { x: 0, y: 0, z: 1 };
      p.swordGlow = 0.35;
      p.cloakWindZ = -5.5;
      break;
    }

    case AnimState.PARRY: {
      // Crisp outward/upward sword deflection + blazing silver cross flash
      const f = frame;
      const peak = f === 2 ? 1.0 : f === 1 ? 0.65 : f === 3 ? 0.55 : 0.0;
      p.rootY = -2.2 + peak * 1.5;
      p.rootPitch = 0.10 - peak * 0.18;
      p.torsoYaw = lerp(0.45, -0.78, smooth(Math.min(1, f / 2.2)));
      p.headYaw = -p.torsoYaw * 0.75;
      p.rFoot = { x: -6.8, y: 0, z: 4.5 };
      p.lFoot = { x: 6.8, y: 0, z: -4.5 };
      p.rHand = { x: lerp(3.5, -13.5, Math.min(1, f / 2.2)), y: lerp(10.0, 19.5, Math.min(1, f / 2.2)), z: 11.5 };
      p.lHand = { x: 11.5, y: 11.0, z: 4.0 };
      p.swordDir = vNorm({ x: lerp(0.75, -0.78, Math.min(1, f / 2.2)), y: lerp(0.55, 0.58, f / 5), z: 0.35 });
      p.swordGlow = 0.4 + peak * 0.9;
      p.parryFlash = f === 2 ? 1.0 : f === 3 ? 0.45 : 0;
      p.cloakWindX = 9.0 * peak;
      p.cloakWindZ = -8.5;
      break;
    }

    case AnimState.DODGE: {
      // Low phantom dash with billowing cloak
      const arc = Math.sin(t * Math.PI);
      p.rootY = -3.8 * arc;
      p.rootPitch = 0.58 * arc + 0.15;
      p.torsoYaw = -0.35 * arc;
      p.headPitch = -0.45 * arc;
      p.rFoot = { x: -5.2, y: 2.5 * arc, z: 10.5 * arc };
      p.lFoot = { x: 5.2, y: 1.5 * arc, z: -13.0 * arc };
      p.rHand = { x: -13.5, y: 8.5, z: -6.0 * arc };
      p.lHand = { x: 10.5, y: 10.5, z: 9.0 * arc };
      p.swordDir = vNorm({ x: -0.42, y: -0.08, z: -0.90 });
      p.cloakWindZ = -19.5 * arc - 6.0;
      p.cloakWindY = 5.5 * arc;
      p.cloakFlare = 1.9;
      p.eyeGlow = 1.35;
      p.auraIntensity = 1.45;
      break;
    }

    case AnimState.HIT: {
      // Front stagger recoil
      const k = Math.sin(t * Math.PI);
      p.rootZ = -5.5 * k;
      p.rootY = -1.8 * k;
      p.rootPitch = -0.34 * k;
      p.torsoPitch = -0.26 * k;
      p.headPitch = -0.35 * k;
      p.rHand = { x: -14.0, y: 13.5, z: 3.0 };
      p.lHand = { x: 13.2, y: 15.0, z: 4.0 };
      p.swordDir = vNorm({ x: -0.65, y: -0.40, z: -0.65 });
      p.cloakWindZ = 4.5 * k - 3.0;
      p.cloakFlare = 1.45;
      p.eyeGlow = 0.55;
      break;
    }

    case AnimState.HIT_BACK: {
      // Struck from behind -> pitched forward
      const k = Math.sin(t * Math.PI);
      p.rootZ = 5.0 * k;
      p.rootY = -2.2 * k;
      p.rootPitch = 0.44 * k;
      p.torsoPitch = 0.30 * k;
      p.headPitch = 0.40 * k;
      p.rHand = { x: -13.5, y: 9.0, z: 9.5 };
      p.lHand = { x: 13.0, y: 9.5, z: 10.5 };
      p.swordDir = vNorm({ x: -0.45, y: -0.65, z: 0.45 });
      p.cloakWindZ = -12.5 * k - 4.0;
      p.cloakWindY = 4.0 * k;
      break;
    }

    case AnimState.KNOCKBACK: {
      // Sliding heavily backwards bracing greatsword
      const k = Math.sin(Math.min(1, t * 1.15) * Math.PI);
      p.rootZ = -7.5 * k;
      p.rootY = -5.2 * k;
      p.rootPitch = -0.38 * k;
      p.torsoPitch = -0.18 * k;
      p.rFoot = { x: -7.0, y: 0, z: 9.0 * k };
      p.lFoot = { x: 7.0, y: 0, z: -6.5 * k };
      p.rHand = { x: -10.0, y: 6.5, z: 8.5 };
      p.lHand = { x: 12.5, y: 12.5, z: 6.0 };
      p.swordDir = vNorm({ x: -0.35, y: -0.82, z: 0.40 });
      p.cloakWindZ = 9.0 * k;
      p.cloakWindY = 2.0;
      p.cloakFlare = 1.65;
      break;
    }

    case AnimState.DEATH: {
      // 0..3 kneel, 4..7 collapse onto floor, 8..9 limp with extinguished visor
      if (frame <= 3) {
        const k = frame / 3;
        p.rootY = -k * 10.5;
        p.rootPitch = 0.25 * k;
        p.torsoPitch = 0.22 * k;
        p.headPitch = 0.35 * k;
        p.rFoot = { x: -6.0, y: 0, z: 5.5 * k };
        p.lFoot = { x: 6.0, y: 0, z: -6.5 * k };
        p.rHand = { x: -10.5, y: 5.5 - k * 3.0, z: 8.5 };
        p.lHand = { x: 10.0, y: 6.0 - k * 3.5, z: 7.0 };
        p.swordDir = vNorm({ x: -0.20, y: -0.92, z: 0.30 });
        p.eyeGlow = lerp(0.95, 0.35, k);
        p.cloakWindZ = -5.5;
        p.cloakFlare = 1.3;
        p.collapseAmount = 0;
      } else {
        const c = smooth((frame - 3) / 4.5);
        p.rootY = lerp(-10.5, -18.0, c);
        p.collapseAmount = c;
        p.rFoot = { x: -5.5, y: 0, z: -12.0 * c };
        p.lFoot = { x: 5.5, y: 0, z: -10.0 * c };
        p.rHand = { x: -12.0, y: 3.0, z: 8.0 };
        p.lHand = { x: 12.5, y: 2.0, z: 5.0 };
        p.swordDir = vNorm({ x: -0.82, y: -0.04, z: 0.56 });
        p.swordOverridePos = { x: -16.5, y: 2.5, z: 4.5 };
        p.eyeGlow = frame >= 8 ? 0.0 : lerp(0.35, 0.08, c);
        p.auraIntensity = frame >= 8 ? 0.08 : lerp(0.45, 0.12, c);
        p.cloakWindZ = -10.0;
        p.cloakWindY = -3.0;
        p.cloakFlare = 1.5;
      }
      break;
    }

    case AnimState.VICTORY: {
      // Plants greatsword vertically beside right side and raises left fist
      const k = smooth(Math.min(1, t * 1.6));
      const hold = Math.sin(t * Math.PI * 2) * 0.4;
      p.rootY = -1.2 * k + hold * 0.4;
      p.rootPitch = -0.08 * k;
      p.torsoPitch = -0.06 * k;
      p.headPitch = -0.18 * k;
      p.rFoot = { x: -6.2, y: 0, z: 1.5 };
      p.lFoot = { x: 6.2, y: 0, z: -1.5 };
      p.rHand = { x: -11.5, y: lerp(10.5, 16.5, k), z: 7.5 };
      p.lHand = { x: 11.2, y: lerp(10.0, 26.5, k), z: 5.5 };
      p.swordDir = vNorm({ x: 0.0, y: -1.0, z: 0.04 });
      p.swordOverridePos = { x: -11.5, y: 27.5, z: 8.5 };
      p.swordLengthScale = 0.88;
      p.swordGlow = 0.55 * k;
      p.eyeGlow = 1.25;
      p.cloakWindX = 3.5;
      p.cloakWindZ = -6.5;
      p.cloakFlare = 1.3;
      break;
    }

    case AnimState.INTERACT: {
      const k = Math.sin(t * Math.PI);
      p.rootY = -2.2 * k;
      p.rootPitch = 0.16 * k;
      p.torsoYaw = -0.25 * k;
      p.lHand = { x: 6.5, y: 12.5 + 3.5 * k, z: 4.5 + 11.0 * k };
      p.rHand = { x: -12.0, y: 10.0, z: 5.5 };
      p.swordDir = vNorm({ x: -0.35, y: -0.58, z: -0.72 });
      p.auraIntensity = 0.7 + 0.4 * k;
      p.eyeGlow = 1.15;
      break;
    }

    case AnimState.PICKUP: {
      const k = Math.sin(t * Math.PI);
      p.rootY = -10.5 * k;
      p.rootPitch = 0.45 * k;
      p.torsoPitch = 0.28 * k;
      p.headPitch = 0.35 * k;
      p.rFoot = { x: -6.2, y: 0, z: 6.0 * k };
      p.lFoot = { x: 6.2, y: 0, z: -6.0 * k };
      p.lHand = { x: 5.5, y: lerp(10.0, 2.0, k), z: lerp(5.0, 12.5, k) };
      p.rHand = { x: -12.5, y: 9.5, z: 4.0 };
      p.swordDir = vNorm({ x: -0.35, y: -0.45, z: -0.82 });
      p.cloakWindZ = -6.5;
      p.cloakFlare = 1.35;
      break;
    }

    case AnimState.DRINK_POTION: {
      // Raise crimson vial right up to the visor slit
      const k = Math.sin(Math.min(1, t * 1.15) * Math.PI);
      p.rootY = -0.8 * k;
      p.headPitch = -0.32 * k;
      p.torsoPitch = -0.10 * k;
      p.lHand = {
        x: lerp(10.2, 2.8, k),
        y: lerp(10.0, 25.5, k),
        z: lerp(5.0, 9.0, k),
      };
      p.rHand = { x: -12.2, y: 9.8, z: 5.5 };
      p.swordDir = vNorm({ x: -0.32, y: -0.62, z: -0.71 });
      p.showPotion = k;
      p.eyeGlow = 0.95 + 0.4 * k;
      break;
    }

    case AnimState.CAST_SKILL: {
      // Dark magic invocation raising gauntlets and summoning crimson eclipse aura
      const k = Math.sin(t * Math.PI);
      const burst = frame >= 3 && frame <= 5 ? 1.0 : 0.35 * k;
      p.rootY = 2.6 * k;
      p.rootPitch = -0.12 * k;
      p.torsoPitch = -0.10 * k;
      p.headPitch = -0.22 * k;
      p.rHand = { x: -13.5, y: 12.0 + 11.0 * k, z: 7.5 };
      p.lHand = { x: 13.5, y: 12.0 + 12.0 * k, z: 8.5 };
      p.swordDir = vNorm({ x: -0.28, y: 0.92, z: 0.10 });
      p.swordGlow = 1.4;
      p.castAura = burst;
      p.eyeGlow = 1.5;
      p.auraIntensity = 1.65;
      p.cloakWindZ = -9.5 - 5.5 * k;
      p.cloakWindY = 8.5 * k;
      p.cloakFlare = 1.9;
      break;
    }
  }

  if (state === AnimState.DEATH && frame >= 4) {
    // Keep greatsword resting beside knight within cell bounds
    const c = smooth((frame - 3) / 4.5);
    p.rootY = lerp(-10.5, -15.5, c);
    p.swordOverridePos = { x: -13.0, y: 2.8, z: 3.5 };
    p.swordLengthScale = 0.85;
  }
  if (state === AnimState.FALL) {
    p.rootY = 6.5 + Math.sin(loopT) * 1.1;
  }
  if (state === AnimState.JUMP && frame >= 1) {
    const up = smooth((frame - 0.5) / 2.5);
    p.rootY = lerp(2.0, 9.5, up);
  }
  if (state === AnimState.ATTACK_03 && frame >= 3 && frame <= 4) {
    p.swordLengthScale = 0.96;
  }
  if (state === AnimState.CAST_SKILL) {
    p.swordLengthScale = 0.90;
  }
  return p;
}

class PixelBuffer {
  readonly width = FRAME_SIZE;
  readonly height = FRAME_SIZE;
  readonly rgba = new Uint8ClampedArray(FRAME_SIZE * FRAME_SIZE * 4);
  readonly z = new Float32Array(FRAME_SIZE * FRAME_SIZE);
  readonly mat = new Uint8Array(FRAME_SIZE * FRAME_SIZE);

  constructor() {
    this.z.fill(-1e9);
  }

  putRaw(px: number, py: number, depth: number, mat: number, r: number, g: number, b: number, a = 255): void {
    const ix = Math.round(px);
    const iy = Math.round(py);
    if (ix < 0 || ix >= this.width || iy < 0 || iy >= this.height) return;
    const idx = iy * this.width + ix;
    if (a < 255) {
      // Alpha-blended VFX over existing or behind? Always let VFX draw nicely over dark outline
      if (depth + 0.5 < this.z[idx] && this.mat[idx] !== MAT_EMPTY) return;
      const o = idx * 4;
      const srcA = a / 255;
      const dstA = this.rgba[o + 3] / 255;
      const outA = srcA + dstA * (1 - srcA);
      if (outA < 0.01) return;
      this.rgba[o] = Math.round((r * srcA + this.rgba[o] * dstA * (1 - srcA)) / outA);
      this.rgba[o + 1] = Math.round((g * srcA + this.rgba[o + 1] * dstA * (1 - srcA)) / outA);
      this.rgba[o + 2] = Math.round((b * srcA + this.rgba[o + 2] * dstA * (1 - srcA)) / outA);
      this.rgba[o + 3] = Math.round(outA * 255);
      if (mat !== MAT_SMOKE && mat !== MAT_CRIMSON_VFX && mat !== MAT_SILVER_VFX) {
        this.mat[idx] = mat;
        this.z[idx] = depth;
      }
      return;
    }
    if (depth < this.z[idx]) return;
    this.z[idx] = depth;
    this.mat[idx] = mat;
    const o = idx * 4;
    this.rgba[o] = clamp(Math.round(r), 0, 255);
    this.rgba[o + 1] = clamp(Math.round(g), 0, 255);
    this.rgba[o + 2] = clamp(Math.round(b), 0, 255);
    this.rgba[o + 3] = 255;
  }

  shadeAndPut(px: number, py: number, depth: number, mat: number, normal: Vec3, brightnessBias = 0): void {
    const ix = Math.round(px);
    const iy = Math.round(py);
    if (ix < 0 || ix >= this.width || iy < 0 || iy >= this.height) return;
    const idx = iy * this.width + ix;
    if (depth < this.z[idx]) return;

    if (mat === MAT_EYE) {
      this.putRaw(ix, iy, depth, mat, 255, 58, 72, 255);
      return;
    }
    if (mat === MAT_GOLD_SLIT) {
      this.putRaw(ix, iy, depth, mat, 10, 4, 8, 255);
      return;
    }

    const ramp = RAMPS[mat] ?? RAMPS[MAT_ARMOR];
    const n = vNorm(normal);
    const diff = n.x * LX + n.y * LY + n.z * LZ;
    const rim = Math.max(0, n.x * RLX + n.y * RLY + n.z * RLZ);
    // Specular glint for crisp metallic pixel highlights
    const spec = mat === MAT_SILVER || mat === MAT_BLADE_EDGE || mat === MAT_ARMOR
      ? Math.pow(Math.max(0, n.z * 0.68 + n.y * 0.62 - n.x * 0.38), 10)
      : 0;

    let shade = 0.42 + diff * 0.50 + spec * 0.42 + brightnessBias;
    // Slight Bayer-style pixel dithering on cloth transitions
    if (mat === MAT_CLOAK_OUT || mat === MAT_CLOAK_IN) {
      const bayer = ((ix & 1) ^ (iy & 1)) * 0.08 - 0.04;
      shade += bayer;
    }
    const ri = clamp(Math.floor(shade * ramp.length), 0, ramp.length - 1);
    let [r, g, b] = ramp[ri];

    // Subtle crimson moonlight bounce on right-lower armor edges
    if (rim > 0.58 && (mat === MAT_ARMOR || mat === MAT_SILVER || mat === MAT_BLADE)) {
      const amt = (rim - 0.58) * 0.32;
      r = lerp(r, 155, amt);
      g = lerp(g, 28, amt);
      b = lerp(b, 44, amt);
    }

    this.putRaw(ix, iy, depth, mat, r, g, b, 255);
  }

  /** Add crisp 1px dark-ink pixel outline around armor, cloak, and weapon silhouettes */
  applyOutline(): void {
    const out = new Uint8ClampedArray(this.rgba);
    const w = this.width;
    const h = this.height;
    for (let y = 1; y < h - 1; y++) {
      for (let x = 1; x < w - 1; x++) {
        const idx = y * w + x;
        if (this.rgba[idx * 4 + 3] > 20) continue;
        // Check 4-neighbors for outlined character materials
        const n1 = this.mat[idx - 1];
        const n2 = this.mat[idx + 1];
        const n3 = this.mat[idx - w];
        const n4 = this.mat[idx + w];
        if (
          OUTLINED_MATS.has(n1) ||
          OUTLINED_MATS.has(n2) ||
          OUTLINED_MATS.has(n3) ||
          OUTLINED_MATS.has(n4)
        ) {
          const o = idx * 4;
          out[o] = 6;
          out[o + 1] = 6;
          out[o + 2] = 10;
          out[o + 3] = 255;
        }
      }
    }
    this.rgba.set(out);
  }
}

function project(w: Vec3): { sx: number; sy: number; depth: number } {
  return {
    sx: CHARACTER_PIVOT_X + w.x,
    sy: CHARACTER_PIVOT_Y - w.y * COS_P + w.z * SIN_P,
    depth: w.z * COS_P + w.y * SIN_P,
  };
}

/** Rasterize a solid 3D ellipsoid in world space with analytic surface normals */
function drawEllipsoid(
  buf: PixelBuffer,
  center: Vec3,
  rx: number,
  ry: number,
  rz: number,
  mat: number,
  rotYaw = 0,
  rotPitch = 0,
  rotRoll = 0,
  bias = 0
): void {
  const maxR = Math.max(rx, ry, rz);
  const cProj = project(center);
  const minX = Math.max(0, Math.floor(cProj.sx - maxR - 2));
  const maxX = Math.min(FRAME_SIZE - 1, Math.ceil(cProj.sx + maxR + 2));
  const minY = Math.max(0, Math.floor(cProj.sy - maxR - 2));
  const maxY = Math.min(FRAME_SIZE - 1, Math.ceil(cProj.sy + maxR + 2));

  // Sample volumetric surface grid cleanly (fast, zero cracks!)
  const steps = Math.max(10, Math.ceil(maxR * 2.8));
  for (let iy = minY; iy <= maxY; iy++) {
    for (let ix = minX; ix <= maxX; ix++) {
      // Cast ray along view direction (-depth) against ellipsoid using coarse-to-fine check
      let hitDepth = -1e9;
      let hitN: Vec3 | null = null;
      const sx = ix - CHARACTER_PIVOT_X;
      const sy = CHARACTER_PIVOT_Y - iy;
      const sOff = steps * 0.5;
      for (let k = Math.ceil(maxR * 1.4); k >= -Math.ceil(maxR * 1.4); k -= 0.45) {
        // Reconstruct world point from (sx, sy, depth)
        const depth = cProj.depth + k;
        const wy = sy * COS_P + depth * SIN_P;
        const wz = depth * COS_P - sy * SIN_P;
        const wx = sx;
        let p = { x: wx - center.x, y: wy - center.y, z: wz - center.z };
        if (rotYaw !== 0) p = rotY(p, -rotYaw);
        if (rotPitch !== 0) p = rotX(p, -rotPitch);
        if (rotRoll !== 0) p = rotZ(p, -rotRoll);
        const q = (p.x * p.x) / (rx * rx) + (p.y * p.y) / (ry * ry) + (p.z * p.z) / (rz * rz);
        if (q <= 1.0 && sOff >= 0) {
          hitDepth = depth;
          let ln = vNorm({ x: p.x / (rx * rx), y: p.y / (ry * ry), z: p.z / (rz * rz) });
          if (rotRoll !== 0) ln = rotZ(ln, rotRoll);
          if (rotPitch !== 0) ln = rotX(ln, rotPitch);
          if (rotYaw !== 0) ln = rotY(ln, rotYaw);
          hitN = ln;
          break;
        }
      }
      if (hitN) {
        buf.shadeAndPut(ix, iy, hitDepth, mat, hitN, bias);
      }
    }
  }
}

/** Rasterize a 3D capsule segment (ideal for limbs, greaves, pauldrons, belts) */
function drawCapsule(
  buf: PixelBuffer,
  a: Vec3,
  b: Vec3,
  ra: number,
  rb: number,
  mat: number,
  bias = 0,
  silverCap = false
): void {
  const seg = vSub(b, a);
  const segLen = vLen(seg);
  const steps = Math.max(4, Math.ceil(segLen * 2.1));
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const p = vAdd(a, vScale(seg, t));
    const r = lerp(ra, rb, t);
    const pr = project(p);
    const rad = Math.ceil(r + 0.5);
    const m = silverCap && (t > 0.86 || t < 0.14) ? MAT_SILVER : mat;
    for (let dy = -rad; dy <= rad; dy++) {
      for (let dx = -rad; dx <= rad; dx++) {
        const d2 = dx * dx + dy * dy;
        if (d2 > r * r + 0.35) continue;
        const nz = Math.sqrt(Math.max(0.01, r * r - d2)) / Math.max(0.5, r);
        const nx = dx / Math.max(0.5, r);
        const ny = -dy / Math.max(0.5, r);
        const depth = pr.depth + nz * r;
        buf.shadeAndPut(pr.sx + dx, pr.sy + dy, depth, m, { x: nx, y: ny, z: nz }, bias);
      }
    }
  }
}

/** Rasterize a thick 3D oriented flat triangle/quad (cloak segments, greatsword blade) */
function drawQuad(
  buf: PixelBuffer,
  p0: Vec3,
  p1: Vec3,
  p2: Vec3,
  p3: Vec3,
  matFront: number,
  matBack: number,
  bias = 0
): void {
  const e1 = vSub(p1, p0);
  const e2 = vSub(p3, p0);
  let n = vNorm(vCross(e1, e2));
  const useFront = n.z * COS_P + n.y * SIN_P >= 0;
  if (!useFront) n = vScale(n, -1);
  const mat = useFront ? matFront : matBack;

  const s0 = project(p0);
  const s1 = project(p1);
  const s2 = project(p2);
  const s3 = project(p3);
  const stepsU = Math.max(6, Math.ceil(Math.max(Math.hypot(s1.sx - s0.sx, s1.sy - s0.sy), Math.hypot(s2.sx - s3.sx, s2.sy - s3.sy)) * 1.9));
  const stepsV = Math.max(6, Math.ceil(Math.max(Math.hypot(s3.sx - s0.sx, s3.sy - s0.sy), Math.hypot(s2.sx - s1.sx, s2.sy - s1.sy)) * 1.9));

  for (let iv = 0; iv <= stepsV; iv++) {
    const v = iv / stepsV;
    const lx = lerp(s0.sx, s3.sx, v);
    const ly = lerp(s0.sy, s3.sy, v);
    const ld = lerp(s0.depth, s3.depth, v);
    const rx = lerp(s1.sx, s2.sx, v);
    const ry = lerp(s1.sy, s2.sy, v);
    const rd = lerp(s1.depth, s2.depth, v);
    for (let iu = 0; iu <= stepsU; iu++) {
      const u = iu / stepsU;
      const sx = lerp(lx, rx, u);
      const sy = lerp(ly, ry, u);
      const depth = lerp(ld, rd, u);
      // Slight fabric curve bias
      const fold = Math.sin(u * Math.PI) * 0.14;
      buf.shadeAndPut(sx, sy, depth, mat, n, bias + fold);
    }
  }
}

/** Rasterize THE NAMELESS's oversized black-iron greatsword */
function drawGreatsword(
  buf: PixelBuffer,
  hilt: Vec3,
  dir: Vec3,
  flatHint: Vec3,
  lengthScale: number,
  glow: number,
  seed: number
): void {
  const fwd = vNorm(dir);
  let right = vCross(fwd, flatHint);
  if (vLen(right) < 0.01) right = vCross(fwd, { x: 0, y: 1, z: 0 });
  right = vNorm(right);
  const normal = vNorm(vCross(right, fwd));

  const bladeLen = 40 * lengthScale;
  const pommelEnd = vAdd(hilt, vScale(fwd, -9.0 * lengthScale));
  const guardPos = vAdd(hilt, vScale(fwd, 2.5 * lengthScale));

  // Leather grip
  drawCapsule(buf, pommelEnd, guardPos, 1.45, 1.6, MAT_LEATHER, -0.05);
  // Silver gothic pommel cap
  drawEllipsoid(buf, pommelEnd, 2.3, 2.3, 2.3, MAT_SILVER, 0, 0, 0, 0.15);

  // Flared silver crossguard
  const gLeft = vAdd(guardPos, vScale(right, -6.8));
  const gRight = vAdd(guardPos, vScale(right, 6.8));
  drawCapsule(buf, gLeft, gRight, 1.55, 1.55, MAT_SILVER, 0.1);
  // Slight curved quillon horns
  drawCapsule(buf, gLeft, vAdd(vAdd(gLeft, vScale(fwd, 2.6)), vScale(right, -1.8)), 1.05, 0.65, MAT_SILVER, 0.15);
  drawCapsule(buf, gRight, vAdd(vAdd(gRight, vScale(fwd, 2.6)), vScale(right, 1.8)), 1.05, 0.65, MAT_SILVER, 0.15);

  // Crimson eclipse core gem inside crossguard
  const gemProj = project(vAdd(guardPos, vScale(normal, 1.1)));
  buf.putRaw(gemProj.sx, gemProj.sy, gemProj.depth + 1.4, MAT_EYE, 255, 42, 62, 255);

  // Broad tapering black-iron blade with razor silver edges & dark fuller
  const steps = 46;
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const p = vAdd(guardPos, vScale(fwd, t * bladeLen));
    const width = t < 0.78 ? lerp(4.0, 3.0, t / 0.78) : lerp(3.0, 0.18, (t - 0.78) / 0.22);
    const wSteps = Math.max(2, Math.ceil(width * 2.5));
    for (let j = -wSteps; j <= wSteps; j++) {
      const u = j / wSteps; // -1..1 across blade width
      const wp = vAdd(p, vScale(right, u * width));
      const pr = project(wp);
      const isEdge = Math.abs(u) > 0.68 || t > 0.85;
      const isFuller = Math.abs(u) < 0.24 && t > 0.08 && t < 0.68;
      // Add subtle angular bevel normal
      const bevelN = vNorm(vAdd(vScale(normal, u >= 0 ? 0.65 : 0.92), vScale(right, u * 0.6)));
      const mat = isEdge ? MAT_BLADE_EDGE : MAT_BLADE;
      const bias = isFuller ? -0.22 : isEdge ? 0.18 : 0.0;
      const depth = pr.depth + (1 - Math.abs(u)) * 0.5;
      buf.shadeAndPut(pr.sx, pr.sy, depth, mat, bevelN, bias);

      // Leaking crimson eclipse magic along blade fuller when swinging/charged
      if (isFuller && glow > 0.35 && hash2(i, j + 10, seed) < glow * 0.48) {
        buf.putRaw(pr.sx, pr.sy, depth + 0.6, MAT_CRIMSON_VFX, 235, 36, 58, Math.round(clamp(glow * 180, 80, 240)));
      }
    }
  }
}

/** Draw tattered multi-segment cloak billowing behind the knight */
function drawCloak(
  buf: PixelBuffer,
  shoulderCenter: Vec3,
  shoulderRight: Vec3,
  backDir: Vec3,
  pose: Pose,
  yaw: number,
  seed: number
): void {
  const cols = 6;
  const rows = 7;
  const grid: Vec3[][] = [];

  for (let r = 0; r <= rows; r++) {
    const v = r / rows;
    const rowPts: Vec3[] = [];
    const halfWidth = lerp(8.5, 13.5 * pose.cloakFlare, v);
    const waveX = Math.sin(pose.cloakWavePhase + v * 3.1) * (1.2 + v * 2.8);
    const waveZ = Math.cos(pose.cloakWavePhase * 1.15 + v * 2.6) * (0.9 + v * 2.2);

    const wind = rotY({ x: pose.cloakWindX + waveX, y: pose.cloakWindY, z: pose.cloakWindZ + waveZ }, yaw);
    for (let c = 0; c <= cols; c++) {
      const u = c / cols; // 0..1
      const across = (u - 0.5) * 2;
      // Ragged gothic notched hem at bottom row
      let hemDrop = 34.0;
      if (r === rows) {
        hemDrop += (Math.sin(c * 2.3 + 0.7) * 3.5 + (c === 2 || c === 4 ? -3.0 : 1.5));
      }
      const p = vAdd(
        shoulderCenter,
        vAdd(
          vScale(shoulderRight, across * halfWidth),
          vAdd(
            vScale(backDir, 1.8 + v * 5.8 * pose.cloakFlare),
            { x: wind.x * v * v, y: -v * hemDrop + wind.y * v * v, z: wind.z * v * v }
          )
        )
      );
      // Never clip underground
      if (p.y < 1.2) p.y = 1.2;
      // Subtle drape fold ripple
      const ripple = Math.sin(u * Math.PI * 3 + pose.cloakWavePhase + v * 2) * v * 1.4;
      rowPts.push(vAdd(p, vScale(backDir, ripple)));
    }
    grid.push(rowPts);
  }

  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      // Tiny moth-eaten notch skip near bottom hem
      if (r === rows - 1 && (c === 1 || c === 4) && hash2(c, r, seed) > 0.72) continue;
      drawQuad(
        buf,
        grid[r][c],
        grid[r][c + 1],
        grid[r + 1][c + 1],
        grid[r + 1][c],
        MAT_CLOAK_OUT,
        MAT_CLOAK_IN,
        -0.05
      );
    }
  }
}

/** Draw crescent pixel-art sword slash smear arc directly into frame buffer */
function drawSlashArc(buf: PixelBuffer, slash: SlashSpec, yaw: number): void {
  const steps = slash.fullCircle ? 220 : 112;
  const rSteps = 34;
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const ang = lerp(slash.a0, slash.a1, t);
    const fade = slash.fullCircle ? 0.85 : Math.sin(Math.pow(t, 0.72) * Math.PI);
    if (fade < 0.08) continue;

    for (let j = 0; j <= rSteps; j++) {
      const rv = j / rSteps;
      const r = lerp(slash.innerR, slash.outerR, rv);
      // Local point on tilted ring
      let lp: Vec3 = { x: Math.sin(ang) * r, y: 0, z: Math.cos(ang) * r };
      lp = rotZ(lp, slash.tiltZ);
      lp = rotX(lp, slash.tiltX);
      lp = rotY(lp, yaw);
      const wp: Vec3 = {
        x: lp.x,
        y: slash.centerY + lp.y,
        z: lp.z + slash.centerZ * Math.cos(yaw),
      };
      const pr = project(wp);
      const alpha = clamp(fade * slash.intensity * (rv > 0.72 ? 1.0 : rv * 1.15), 0, 1);

      let colR = 240;
      let colG = 244;
      let colB = 255;
      let mat = MAT_SILVER_VFX;
      if (slash.crimson) {
        if (rv > 0.84) {
          colR = 255; colG = 242; colB = 244; mat = MAT_SILVER_VFX;
        } else if (rv > 0.50) {
          colR = 232; colG = 26; colB = 52; mat = MAT_CRIMSON_VFX;
        } else if (rv > 0.20) {
          colR = 110; colG = 12; colB = 28; mat = MAT_CRIMSON_VFX;
        } else {
          colR = 20; colG = 8; colB = 18; mat = MAT_SMOKE;
        }
      }
      buf.putRaw(pr.sx, pr.sy, pr.depth + 8, mat, colR, colG, colB, Math.round(alpha * 242));
    }
  }
}

/** Draw silver-white diamond parry flare */
function drawParryFlare(buf: PixelBuffer, pos: Vec3, strength: number): void {
  const pr = project(pos);
  const len = Math.round(14 * strength);
  for (let d = -len; d <= len; d++) {
    const a = Math.round((1 - Math.abs(d) / (len + 1)) * 255 * strength);
    buf.putRaw(pr.sx + d, pr.sy, pr.depth + 20, MAT_SILVER_VFX, 255, 252, 245, a);
    buf.putRaw(pr.sx, pr.sy + d, pr.depth + 20, MAT_SILVER_VFX, 255, 252, 245, a);
    if (Math.abs(d) < len * 0.65) {
      buf.putRaw(pr.sx + d, pr.sy + d, pr.depth + 20, MAT_CRIMSON_VFX, 255, 92, 110, Math.round(a * 0.85));
      buf.putRaw(pr.sx + d, pr.sy - d, pr.depth + 20, MAT_CRIMSON_VFX, 255, 92, 110, Math.round(a * 0.85));
    }
  }
}

/** Draw dark leaking smoke aura & tiny crimson ember flecks from armor seams */
function drawDarkAura(buf: PixelBuffer, intensity: number, frame: number, seed: number): void {
  if (intensity <= 0.1) return;
  const count = Math.round(10 * intensity);
  for (let i = 0; i < count; i++) {
    const h1 = hash2(i, frame, seed);
    const h2 = hash2(i + 17, frame * 3, seed);
    const px = CHARACTER_PIVOT_X + (h1 - 0.5) * 26;
    const py = CHARACTER_PIVOT_Y - 12 - h2 * 44;
    const isEmber = h1 > 0.72;
    if (isEmber) {
      buf.putRaw(px, py, -15, MAT_CRIMSON_VFX, 235, 38, 62, Math.round(150 * intensity));
    } else {
      buf.putRaw(px, py, -18, MAT_SMOKE, 14, 10, 20, Math.round(115 * intensity));
      buf.putRaw(px + 1, py, -18, MAT_SMOKE, 14, 10, 20, Math.round(75 * intensity));
      buf.putRaw(px, py - 1, -18, MAT_SMOKE, 18, 12, 26, Math.round(65 * intensity));
    }
  }
}

/** Master frame render function returning a 96×96 RGBA Uint8ClampedArray */
export function renderNamelessFrame(
  state: AnimState,
  direction: Direction8,
  frame: number
): Uint8ClampedArray {
  const def = ANIMATION_DEFS[state];
  const yaw = DIRECTION_META[direction].yaw;
  const pose = getPose(state, frame, def.frames);
  const seed = state.length * 97 + direction * 31 + frame * 13;

  const buf = new PixelBuffer();

  // Transform helper from character space to world space
  const totalYaw = yaw + pose.rootYaw;
  const collapse = pose.collapseAmount ?? 0;

  const toWorldRoot = (local: Vec3): Vec3 => {
    let v = local;
    if (collapse > 0) {
      // Pivot body smoothly forward/sideways onto flagstones for DEATH
      v = rotX(v, collapse * 1.48);
    }
    v = rotEuler(v, pose.rootPitch, totalYaw, pose.rootRoll);
    return {
      x: v.x + pose.rootX,
      y: Math.max(0.5, v.y + pose.rootY + 23.0),
      z: v.z + pose.rootZ,
    };
  };

  const toWorldTorso = (local: Vec3): Vec3 => {
    let v = rotEuler(local, pose.torsoPitch, pose.torsoYaw, pose.torsoRoll);
    v = vAdd(v, { x: 0, y: 4.5, z: 0 });
    return toWorldRoot(v);
  };

  const toWorldHead = (local: Vec3): Vec3 => {
    let v = rotEuler(local, pose.headPitch, pose.headYaw, pose.headRoll);
    v = vAdd(v, { x: 0, y: 20.5, z: 0.4 });
    return toWorldTorso(v);
  };

  // --- Pelvis, Legs & Sabaton Boots ---
  const pelvisCenter = toWorldRoot({ x: 0, y: 2.0, z: 0 });
  const rHip = toWorldRoot({ x: -5.2, y: 0.0, z: 0 });
  const lHip = toWorldRoot({ x: 5.2, y: 0.0, z: 0 });

  const rFootW = vAdd(rotY(pose.rFoot, totalYaw), { x: pose.rootX, y: Math.max(0, pose.rootY * 0.25), z: pose.rootZ });
  const lFootW = vAdd(rotY(pose.lFoot, totalYaw), { x: pose.rootX, y: Math.max(0, pose.rootY * 0.25), z: pose.rootZ });
  // Ensure airborne legs lift with body
  if (state === AnimState.JUMP || state === AnimState.FALL) {
    rFootW.y = Math.max(0, pose.rFoot.y + pose.rootY);
    lFootW.y = Math.max(0, pose.lFoot.y + pose.rootY);
  }
  if (collapse > 0) {
    rFootW.y = 2.0;
    lFootW.y = 2.0;
  }

  const rKnee = solveIK(rHip, rFootW, 12.2, 12.4, rotY(pose.rKneeBias, totalYaw));
  const lKnee = solveIK(lHip, lFootW, 12.2, 12.4, rotY(pose.lKneeBias, totalYaw));

  // Thigh cuisses
  drawCapsule(buf, rHip, rKnee, 4.1, 3.3, MAT_ARMOR, -0.04);
  drawCapsule(buf, lHip, lKnee, 4.1, 3.3, MAT_ARMOR, -0.04);
  // Silver knee poleyns
  drawEllipsoid(buf, vAdd(rKnee, rotY({ x: 0, y: 0, z: 1.5 }, totalYaw)), 3.1, 3.0, 2.8, MAT_SILVER, totalYaw, 0, 0, 0.12);
  drawEllipsoid(buf, vAdd(lKnee, rotY({ x: 0, y: 0, z: 1.5 }, totalYaw)), 3.1, 3.0, 2.8, MAT_SILVER, totalYaw, 0, 0, 0.12);
  // Armored greaves
  drawCapsule(buf, rKnee, vAdd(rFootW, { x: 0, y: 2.2, z: 0 }), 3.2, 2.5, MAT_ARMOR, 0.04, true);
  drawCapsule(buf, lKnee, vAdd(lFootW, { x: 0, y: 2.2, z: 0 }), 3.2, 2.5, MAT_ARMOR, 0.04, true);
  // Pointed sabaton steel boots
  const fwdVec = rotY({ x: 0, y: 0, z: 1 }, totalYaw);
  drawCapsule(buf, vAdd(rFootW, { x: 0, y: 1.8, z: -0.5 }), vAdd(rFootW, vAdd({ x: 0, y: 1.2, z: 0 }, vScale(fwdVec, 4.2))), 2.7, 1.9, MAT_ARMOR, 0.08, true);
  drawCapsule(buf, vAdd(lFootW, { x: 0, y: 1.8, z: -0.5 }), vAdd(lFootW, vAdd({ x: 0, y: 1.2, z: 0 }, vScale(fwdVec, 4.2))), 2.7, 1.9, MAT_ARMOR, 0.08, true);

  // Armored pelvis & split tassets
  drawEllipsoid(buf, pelvisCenter, 8.2, 4.8, 5.8, MAT_ARMOR, totalYaw + pose.torsoYaw * 0.3, pose.rootPitch, 0, -0.05);
  // Leather belt with silver cross buckle
  drawCapsule(buf, toWorldRoot({ x: -7.5, y: 4.5, z: 1.8 }), toWorldRoot({ x: 7.5, y: 4.5, z: 1.8 }), 1.8, 1.8, MAT_LEATHER, 0.05);
  drawCapsule(buf, toWorldRoot({ x: -7.5, y: 4.5, z: -2.0 }), toWorldRoot({ x: 7.5, y: 4.5, z: -2.0 }), 1.6, 1.6, MAT_LEATHER, -0.08);
  drawEllipsoid(buf, toWorldRoot({ x: 0, y: 4.6, z: 5.2 }), 2.3, 2.2, 1.4, MAT_SILVER, totalYaw, 0, 0, 0.25);

  // Waist armor tassets (front/side skirt plates)
  drawEllipsoid(buf, toWorldRoot({ x: -6.8, y: 0.2, z: 2.2 }), 3.2, 4.8, 2.8, MAT_ARMOR, totalYaw, 0, 0.25, 0.04);
  drawEllipsoid(buf, toWorldRoot({ x: 6.8, y: 0.2, z: 2.2 }), 3.2, 4.8, 2.8, MAT_ARMOR, totalYaw, 0, -0.25, 0.04);
  // Waist leather pouch (right hip)
  drawEllipsoid(buf, toWorldRoot({ x: -8.6, y: 2.4, z: 0.8 }), 2.4, 2.8, 2.2, MAT_LEATHER, totalYaw, 0, 0, 0.08);
  // Glowing crimson potion vial hanging from left hip belt!
  if (!(pose.showPotion && pose.showPotion > 0.2)) {
    const vialPos = toWorldRoot({ x: 8.6, y: 2.0, z: 1.8 });
    drawEllipsoid(buf, vialPos, 1.8, 2.3, 1.8, MAT_SILVER, totalYaw, 0, 0, 0.15);
    const vp = project(vialPos);
    buf.putRaw(vp.sx, vp.sy + 1, vp.depth + 2.2, MAT_EYE, 232, 34, 52, 255);
    buf.putRaw(vp.sx - 1, vp.sy + 1, vp.depth + 2.1, MAT_EYE, 185, 18, 36, 255);
  }

  // --- Sculpted Obsidian Breastplate & Silver Gorget ---
  const chestCenter = toWorldTorso({ x: 0, y: 10.5, z: 0.4 });
  drawEllipsoid(buf, chestCenter, 9.2, 8.6, 6.2, MAT_ARMOR, totalYaw + pose.torsoYaw, pose.rootPitch + pose.torsoPitch, 0, 0.06);
  // Central silver keel ridge on chestplate (thinner, crisper gothic engraving)
  drawCapsule(buf, toWorldTorso({ x: 0, y: 16.5, z: 5.7 }), toWorldTorso({ x: 0, y: 6.2, z: 5.4 }), 0.9, 0.7, MAT_SILVER, 0.20);
  // Subtle silver chest filigree V-trim
  drawCapsule(buf, toWorldTorso({ x: -5.8, y: 15.8, z: 4.5 }), toWorldTorso({ x: 0, y: 11.4, z: 6.3 }), 0.65, 0.65, MAT_SILVER, 0.20);
  drawCapsule(buf, toWorldTorso({ x: 5.8, y: 15.8, z: 4.5 }), toWorldTorso({ x: 0, y: 11.4, z: 6.3 }), 0.65, 0.65, MAT_SILVER, 0.20);
  // Silver gorget collar
  drawEllipsoid(buf, toWorldTorso({ x: 0, y: 18.2, z: 0.6 }), 6.2, 2.2, 5.0, MAT_ARMOR, totalYaw + pose.torsoYaw, 0, 0, 0.20);
  drawCapsule(buf, toWorldTorso({ x: -4.2, y: 17.6, z: 4.4 }), toWorldTorso({ x: 4.2, y: 17.6, z: 4.4 }), 0.75, 0.75, MAT_SILVER, 0.22);

  // --- Massive Fluted Gothic Shoulder Pauldrons ---
  const rShoulder = toWorldTorso({ x: -10.8, y: 15.8, z: 0 });
  const lShoulder = toWorldTorso({ x: 10.8, y: 15.8, z: 0 });
  drawEllipsoid(buf, rShoulder, 5.9, 5.6, 5.6, MAT_ARMOR, totalYaw + pose.torsoYaw, 0, 0.35, 0.10);
  drawEllipsoid(buf, lShoulder, 5.9, 5.6, 5.6, MAT_ARMOR, totalYaw + pose.torsoYaw, 0, -0.35, 0.10);
  // Silver rim caps & subtle gothic horn ridge on pauldrons
  drawCapsule(buf, toWorldTorso({ x: -12.6, y: 19.6, z: -2.0 }), toWorldTorso({ x: -12.6, y: 19.6, z: 2.2 }), 1.2, 1.2, MAT_SILVER, 0.2);
  drawCapsule(buf, toWorldTorso({ x: 12.6, y: 19.6, z: -2.0 }), toWorldTorso({ x: 12.6, y: 19.6, z: 2.2 }), 1.2, 1.2, MAT_SILVER, 0.2);
  drawCapsule(buf, toWorldTorso({ x: -13.0, y: 18.5, z: 0 }), toWorldTorso({ x: -15.8, y: 21.8, z: -0.6 }), 1.4, 0.5, MAT_SILVER, 0.22);
  drawCapsule(buf, toWorldTorso({ x: 13.0, y: 18.5, z: 0 }), toWorldTorso({ x: 15.8, y: 21.8, z: -0.6 }), 1.4, 0.5, MAT_SILVER, 0.22);

  // --- Full-Face Closed Gothic Helmet + Glowing Red Eyes ---
  const headCenter = toWorldHead({ x: 0, y: 4.5, z: 0 });
  drawEllipsoid(buf, headCenter, 5.8, 6.9, 6.5, MAT_ARMOR, totalYaw + pose.torsoYaw + pose.headYaw, pose.rootPitch + pose.torsoPitch + pose.headPitch, 0, 0.10);
  // Pointed helmet crown crest (silver-edged spine)
  drawCapsule(buf, toWorldHead({ x: 0, y: 10.6, z: -3.2 }), toWorldHead({ x: 0, y: 12.8, z: 1.5 }), 1.2, 1.0, MAT_SILVER, 0.24);
  drawCapsule(buf, toWorldHead({ x: 0, y: 12.4, z: 1.5 }), toWorldHead({ x: 0, y: 6.2, z: 6.2 }), 1.0, 0.9, MAT_SILVER, 0.24);
  // Sallet flared rear neck guard
  drawCapsule(buf, toWorldHead({ x: -4.2, y: 0.4, z: -3.5 }), toWorldHead({ x: 4.2, y: 0.4, z: -3.5 }), 2.2, 2.2, MAT_ARMOR, -0.05);
  // Dark recessed visor slit (only drawn clearly when facing camera hemisphere)
  const visorL = toWorldHead({ x: -3.0, y: 4.6, z: 5.8 });
  const visorR = toWorldHead({ x: 3.0, y: 4.6, z: 5.8 });
  drawCapsule(buf, visorL, visorR, 1.05, 1.05, MAT_GOLD_SLIT, 0);
  // Silver brow rim above visor
  drawCapsule(buf, toWorldHead({ x: -3.6, y: 5.8, z: 5.8 }), toWorldHead({ x: 3.6, y: 5.8, z: 5.8 }), 0.72, 0.72, MAT_SILVER, 0.25);

  // Glowing crimson eyes inside visor slit!
  const faceFwd = rotEuler({ x: 0, y: 0, z: 1 }, pose.rootPitch + pose.torsoPitch + pose.headPitch, totalYaw + pose.torsoYaw + pose.headYaw, 0);
  if (pose.eyeGlow > 0.05 && faceFwd.z > -0.25) {
    const rEye = project(toWorldHead({ x: -1.8, y: 4.6, z: 6.6 }));
    const lEye = project(toWorldHead({ x: 1.8, y: 4.6, z: 6.6 }));
    const eA = Math.round(clamp(pose.eyeGlow * 245, 95, 255));
    const coreG = Math.round(clamp(pose.eyeGlow * 48, 22, 95));
    // Crisp glowing crimson embers + subtle horizontal visor streak
    buf.putRaw(rEye.sx, rEye.sy, rEye.depth + 2.8, MAT_EYE, 255, coreG, coreG + 18, eA);
    buf.putRaw(rEye.sx - 1, rEye.sy, rEye.depth + 2.6, MAT_CRIMSON_VFX, 215, 18, 38, Math.round(eA * 0.72));
    buf.putRaw(rEye.sx, rEye.sy - 1, rEye.depth + 2.4, MAT_CRIMSON_VFX, 165, 14, 30, Math.round(eA * 0.35));
    buf.putRaw(lEye.sx, lEye.sy, lEye.depth + 2.8, MAT_EYE, 255, coreG, coreG + 18, eA);
    buf.putRaw(lEye.sx + 1, lEye.sy, lEye.depth + 2.6, MAT_CRIMSON_VFX, 215, 18, 38, Math.round(eA * 0.72));
    buf.putRaw(lEye.sx, lEye.sy - 1, lEye.depth + 2.4, MAT_CRIMSON_VFX, 165, 14, 30, Math.round(eA * 0.35));
  }

  // --- Arms & Articulated Gauntlets ---
  const rHandW = toWorldRoot(pose.rHand);
  const lHandW = toWorldRoot(pose.lHand);
  const rElbow = solveIK(rShoulder, rHandW, 10.2, 10.2, rotY({ x: -8, y: -2, z: -8 }, totalYaw));
  const lElbow = solveIK(lShoulder, lHandW, 10.2, 10.2, rotY({ x: 8, y: -2, z: -8 }, totalYaw));

  drawCapsule(buf, rShoulder, rElbow, 3.0, 2.5, MAT_ARMOR, 0.02);
  drawCapsule(buf, rElbow, rHandW, 2.6, 2.2, MAT_ARMOR, 0.08, true);
  drawEllipsoid(buf, rHandW, 2.7, 2.5, 2.7, MAT_SILVER, totalYaw, 0, 0, 0.10);

  drawCapsule(buf, lShoulder, lElbow, 3.0, 2.5, MAT_ARMOR, 0.02);
  drawCapsule(buf, lElbow, lHandW, 2.6, 2.2, MAT_ARMOR, 0.08, true);
  drawEllipsoid(buf, lHandW, 2.7, 2.5, 2.7, MAT_SILVER, totalYaw, 0, 0, 0.10);

  // --- Tattered Flowing Cloak ---
  const backDir = rotY({ x: 0, y: 0, z: -1 }, totalYaw + pose.torsoYaw);
  const shoulderRight = rotY({ x: 1, y: 0, z: 0 }, totalYaw + pose.torsoYaw);
  const cloakAnchor = toWorldTorso({ x: 0, y: 17.6, z: -2.9 });
  drawCloak(buf, cloakAnchor, shoulderRight, backDir, pose, totalYaw, seed);

  // --- Black-Iron Greatsword ---
  const swordHilt = pose.swordOverridePos
    ? vAdd(rotY(pose.swordOverridePos, totalYaw), { x: pose.rootX, y: 0, z: pose.rootZ })
    : rHandW;
  const swordDirW = rotY(pose.swordDir, totalYaw + (pose.swordOverridePos ? 0 : pose.torsoYaw * 0.45));
  const swordFlatW = rotY(pose.swordFlat, totalYaw);
  drawGreatsword(buf, swordHilt, swordDirW, swordFlatW, pose.swordLengthScale ?? 1.0, pose.swordGlow, seed);

  // --- Held Crimson Potion Vial (DRINK_POTION) ---
  if (pose.showPotion && pose.showPotion > 0.15) {
    const vp = vAdd(lHandW, { x: 0, y: 2.5, z: 0 });
    drawEllipsoid(buf, vp, 2.1, 2.6, 2.1, MAT_SILVER, totalYaw, 0, 0, 0.25);
    const pp = project(vp);
    buf.putRaw(pp.sx, pp.sy, pp.depth + 3.0, MAT_EYE, 255, 65, 80, 255);
    buf.putRaw(pp.sx, pp.sy + 1, pp.depth + 3.0, MAT_EYE, 220, 24, 42, 255);
    // Tiny rising healing pixel specks
    if (pose.showPotion > 0.5) {
      buf.putRaw(pp.sx - 2, pp.sy - 5, pp.depth + 5, MAT_CRIMSON_VFX, 255, 130, 145, 220);
      buf.putRaw(pp.sx + 3, pp.sy - 7, pp.depth + 5, MAT_SILVER_VFX, 255, 220, 225, 200);
    }
  }

  // --- Charge Orb (HEAVY_ATTACK / CHARGED_ATTACK) ---
  if (pose.chargeOrb && pose.chargeOrb > 0.1) {
    const orbP = project(vAdd(swordHilt, vScale(vNorm(swordDirW), 6)));
    const rad = Math.round(4 + pose.chargeOrb * 6);
    for (let dy = -rad; dy <= rad; dy++) {
      for (let dx = -rad; dx <= rad; dx++) {
        const d = Math.hypot(dx, dy);
        if (d > rad) continue;
        const a = Math.round((1 - d / rad) * 200 * pose.chargeOrb);
        if (d < rad * 0.45) {
          buf.putRaw(orbP.sx + dx, orbP.sy + dy, orbP.depth + 12, MAT_SILVER_VFX, 255, 220, 226, a);
        } else {
          buf.putRaw(orbP.sx + dx, orbP.sy + dy, orbP.depth + 11, MAT_CRIMSON_VFX, 215, 24, 48, Math.round(a * 0.85));
        }
      }
    }
  }

  // --- Cast Skill Expanding Eclipse Rune Ring ---
  if (pose.castAura && pose.castAura > 0.08) {
    const r = 14 + pose.castAura * 22;
    for (let i = 0; i < 48; i++) {
      const a = (i / 48) * Math.PI * 2 + frame * 0.4;
      const wp: Vec3 = { x: Math.cos(a) * r, y: 2.0, z: Math.sin(a) * r };
      const pr = project(wp);
      buf.putRaw(pr.sx, pr.sy, pr.depth + 4, MAT_CRIMSON_VFX, 245, 42, 66, Math.round(pose.castAura * 225));
      if (i % 4 === 0) {
        buf.putRaw(pr.sx, pr.sy - 8 - Math.round(pose.castAura * 14), pr.depth + 6, MAT_SILVER_VFX, 255, 195, 205, Math.round(pose.castAura * 190));
      }
    }
  }

  // Apply crisp 1px dark-ink outline around armor/cloak/sword
  buf.applyOutline();

  // Add subtle non-outlined leaking dark magic smoke & embers
  drawDarkAura(buf, pose.auraIntensity, frame, seed);

  // Add baked slash smear arc over silhouette
  if (pose.slash) {
    drawSlashArc(buf, pose.slash, totalYaw);
  }

  // Add parry steel clash cross flare
  if (pose.parryFlash && pose.parryFlash > 0.05) {
    const flarePos = vAdd(swordHilt, vScale(vNorm(swordDirW), 16));
    drawParryFlare(buf, flarePos, pose.parryFlash);
  }

  return buf.rgba;
}
