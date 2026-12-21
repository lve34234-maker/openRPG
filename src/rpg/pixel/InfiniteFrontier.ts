/**
 * PROJECT ECLIPSE — Deterministic Infinite Frontier Chunk Generator
 * Populates the endless continent outside the core authored Arden villages with
 * rich biome-appropriate forests, snow pines, volcanic spires, ancient ruins,
 * bandit raider camps, frontier hamlets (with walkable enterable interiors!),
 * waygate temples, ore/herb/tree gather nodes, treasure chests, trip stones,
 * and distance-scaled monsters — all deterministically seeded by chunk (cx, cy).
 */

import { BuildingDef, ChestDef, GatherNodeDef, LandmarkDef, MonsterSpawnDef, RegionDef } from '../types.ts';
import {
  FrontierBiome,
  getContinentBiomeWeights,
  getRiverCenterY,
  getRiverHalfWidth,
  isInsideOrganicPond,
} from './SeamlessTerrainEngine.ts';

export const FRONTIER_CHUNK_SIZE = 640;

export interface FrontierTripStone {
  x: number;
  y: number;
  r: number;
}

export interface FrontierChunk {
  key: string;
  cx: number;
  cy: number;
  biome: FrontierBiome;
  villageName?: string;
  buildings: BuildingDef[];
  landmarks: LandmarkDef[];
  gatherNodes: GatherNodeDef[];
  chests: ChestDef[];
  monsters: MonsterSpawnDef[];
  tripStones: FrontierTripStone[];
}

const chunkCache = new Map<string, FrontierChunk>();

/** Deterministic seeded PRNG (Mulberry32) per chunk */
function makeRng(cx: number, cy: number): () => number {
  let seed = (Math.imul(cx, 374761393) + Math.imul(cy, 668265263) + 1442695041) >>> 0;
  return () => {
    seed = (seed + 0x6d2b79f5) >>> 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function isInHandcraftedCore(region: RegionDef, wx: number, wy: number): boolean {
  // Keep main town, farmstead, Eldrion village, Frostheim outpost, watchtower & chapel completely clean
  if (Math.abs(wx) < 640 && wy > -600 && wy < 460) return true;
  if (Math.abs(wx - 1920) < 420 && Math.abs(wy + 40) < 340) return true;
  if (Math.abs(wx + 1920) < 420 && Math.abs(wy + 40) < 340) return true;
  if (Math.abs(wx - 1080) < 300 && Math.abs(wy + 160) < 280) return true;
  if (Math.abs(wx + 1020) < 280 && Math.abs(wy + 120) < 280) return true;
  if (Math.abs(wx - 1020) < 220 && Math.abs(wy - 470) < 220) return true;
  if (Math.abs(wx) < 240 && Math.abs(wy + 790) < 220) return true;
  if (Math.abs(wx) < 160 && Math.abs(wy - 760) < 160) return true;
  for (const b of region.buildings) {
    if (Math.abs(wx - b.x) < b.w * 0.5 + 110 && Math.abs(wy - b.y) < b.h * 0.5 + 110) {
      return true;
    }
  }
  for (const p of region.portals) {
    if (Math.hypot(wx - p.x, wy - p.y) < 180) return true;
  }
  return false;
}

function isWetOrOnRoad(region: RegionDef, wx: number, wy: number, pad = 26): boolean {
  // Winding southern river
  const ry = getRiverCenterY(wx);
  const rhw = getRiverHalfWidth(wx);
  if (Math.abs(wy - ry) < rhw + pad) return true;

  // Main east-west & north-south imperial dirt roads
  const ewRoadY = Math.sin(wx * 0.0014) * 28;
  if (Math.abs(wy - ewRoadY) < 58) return true;
  if (wy > -1380 && wy < 1380 && Math.abs(wx - Math.sin(wy * 0.0018) * 14) < 58) return true;

  // Authored lakes/ponds
  for (const wp of region.waterPonds) {
    if (isInsideOrganicPond(wp, wx, wy, pad)) return true;
  }
  return false;
}

function buildFrontierBuilding(
  id: string,
  biome: FrontierBiome,
  facility: BuildingDef['facility'],
  name: string,
  x: number,
  y: number
): BuildingDef {
  const palette =
    biome === 'snow'
      ? { roof: '#2d4a66', wall: '#374151', trim: '#bae6fd' }
      : biome === 'forest'
      ? { roof: '#1e4232', wall: '#3a342c', trim: '#86efac' }
      : biome === 'ash'
      ? { roof: '#3d2424', wall: '#2c2729', trim: '#f97316' }
      : biome === 'golden'
      ? { roof: '#5a3a22', wall: '#46382c', trim: '#fde047' }
      : { roof: '#473026', wall: '#3a312c', trim: '#d6a45b' };

  return {
    id,
    regionId: 'arden',
    name,
    facility,
    x: Math.round(x),
    y: Math.round(y),
    w: facility === 'inn' ? 136 : facility === 'blacksmith' ? 128 : 118,
    h: facility === 'inn' ? 84 : 76,
    roofColor: palette.roof,
    wallColor: palette.wall,
    trimColor: palette.trim,
  };
}

function pickMonsterSpec(
  biome: FrontierBiome,
  rng: () => number,
  tier: 'normal' | 'elite' | 'boss',
  distMult: number
): Omit<MonsterSpawnDef, 'id' | 'x' | 'y'> {
  const pool: Record<FrontierBiome, Array<{ monsterId: string; name: string; hp: number; atk: number; xp: number; gold: number; body: string; accent: string; drop: string }>> = {
    meadow: [
      { monsterId: 'slime', name: '들판 슬라임', hp: 58, atk: 8, xp: 24, gold: 14, body: '#22c55e', accent: '#bbf7d0', drop: 'blood_herb' },
      { monsterId: 'goblin', name: '변경 고블린', hp: 72, atk: 11, xp: 34, gold: 22, body: '#3f6212', accent: '#fde047', drop: 'iron_ore' },
      { monsterId: 'wolf', name: '회색 들개', hp: 78, atk: 13, xp: 38, gold: 18, body: '#475569', accent: '#cbd5e1', drop: 'monster_bone' },
    ],
    golden: [
      { monsterId: 'goblin', name: '수확 약탈 고블린', hp: 76, atk: 12, xp: 36, gold: 26, body: '#65a30d', accent: '#fef08a', drop: 'oak_wood' },
      { monsterId: 'wolf', name: '황야 늑대', hp: 82, atk: 13, xp: 40, gold: 20, body: '#785a3a', accent: '#fde68a', drop: 'monster_bone' },
      { monsterId: 'bandit_raider', name: '변경 도적', hp: 92, atk: 14, xp: 46, gold: 32, body: '#5c2d1f', accent: '#f59e0b', drop: 'iron_ore' },
    ],
    forest: [
      { monsterId: 'thorn_wisp', name: '은빛 도깨비불', hp: 88, atk: 15, xp: 48, gold: 28, body: '#0f766e', accent: '#99f6e4', drop: 'moon_bloom' },
      { monsterId: 'spider', name: '숲 거미', hp: 84, atk: 14, xp: 44, gold: 24, body: '#1e293b', accent: '#a7f3d0', drop: 'soul_fern' },
      { monsterId: 'elder_stag', name: '고목 뿔사슴', hp: 110, atk: 16, xp: 58, gold: 34, body: '#3f4f3e', accent: '#bef264', drop: 'oak_wood' },
    ],
    snow: [
      { monsterId: 'frost_wolf', name: '서리 늑대', hp: 98, atk: 16, xp: 52, gold: 28, body: '#64748b', accent: '#bae6fd', drop: 'monster_bone' },
      { monsterId: 'yeti', name: '설산 예티', hp: 132, atk: 19, xp: 68, gold: 40, body: '#cbd5e1', accent: '#38bdf8', drop: 'frost_pine' },
      { monsterId: 'frost_golem', name: '얼음 골렘', hp: 148, atk: 20, xp: 76, gold: 46, body: '#475569', accent: '#7dd3fc', drop: 'silver_ore' },
    ],
    ash: [
      { monsterId: 'ember_drake', name: '잿빛 비룡', hp: 152, atk: 23, xp: 88, gold: 56, body: '#7c2d12', accent: '#fb923c', drop: 'ember_core' },
      { monsterId: 'gargoyle', name: '화산 가고일', hp: 136, atk: 21, xp: 76, gold: 48, body: '#334155', accent: '#f97316', drop: 'eclipse_shard' },
      { monsterId: 'bone_sentinel', name: '재의 해골 기사', hp: 144, atk: 22, xp: 82, gold: 52, body: '#27272a', accent: '#f87171', drop: 'monster_bone' },
    ],
  };

  const list = pool[biome];
  const pick = list[Math.floor(rng() * list.length)];
  const tierMult = tier === 'boss' ? 2.1 : tier === 'elite' ? 1.45 : 1.0;

  return {
    monsterId: tier === 'boss' ? 'raider_captain' : pick.monsterId,
    name: tier === 'boss' ? `${pick.name} 우두머리` : tier === 'elite' ? `정예 ${pick.name}` : pick.name,
    maxHp: Math.round(pick.hp * distMult * tierMult),
    atk: Math.round(pick.atk * (1 + (distMult - 1) * 0.6) * (tier === 'boss' ? 1.35 : tier === 'elite' ? 1.18 : 1)),
    xp: Math.round(pick.xp * distMult * tierMult),
    gold: Math.round(pick.gold * distMult * tierMult),
    tier,
    bodyColor: pick.body,
    accentColor: pick.accent,
    drops: [
      { itemId: pick.drop, chance: 0.85, qty: tier === 'boss' ? 3 : 1 },
      { itemId: biome === 'ash' ? 'eclipse_shard' : 'silver_ore', chance: tier === 'normal' ? 0.25 : 0.75, qty: 1 },
    ],
  };
}

function makeVillageName(biome: FrontierBiome, rng: () => number): string {
  const names: Record<FrontierBiome, string[]> = {
    meadow: ['바람결 쉼터', '초원 변경 마을', '이슬 언덕 마을', '들꽃 나그네촌'],
    golden: ['황금 이삭 마을', '밀밭 풍차촌', '노을 농장 쉼터'],
    forest: ['은잎 숲 야영촌', '이끼 정령 마을', '달빛 사냥꾼촌'],
    snow: ['서리바람 전초기지', '빙하 끝 쉼터', '하얀 소나무 마을'],
    ash: ['잿빛 감시 요새', '흑요석 야영지', '불씨 수비대 터'],
  };
  const arr = names[biome];
  return arr[Math.floor(rng() * arr.length)];
}

/** Lazily generate and cache a single deterministic 640x640 frontier chunk */
export function getFrontierChunk(region: RegionDef, cx: number, cy: number): FrontierChunk {
  const key = `${cx}_${cy}`;
  const cached = chunkCache.get(key);
  if (cached) return cached;

  const rng = makeRng(cx, cy);
  const startX = cx * FRONTIER_CHUNK_SIZE;
  const startY = cy * FRONTIER_CHUNK_SIZE;
  const centerX = startX + FRONTIER_CHUNK_SIZE * 0.5;
  const centerY = startY + FRONTIER_CHUNK_SIZE * 0.5;

  const { biome } = getContinentBiomeWeights(centerX, centerY);
  const distFromOrigin = Math.hypot(centerX, centerY);
  // Subtle scaling with distance from Arden so far exploration stays thrilling!
  const distMult = Math.min(2.6, 1 + Math.max(0, distFromOrigin - 1400) / 3600);

  const buildings: BuildingDef[] = [];
  const landmarks: LandmarkDef[] = [];
  const gatherNodes: GatherNodeDef[] = [];
  const chests: ChestDef[] = [];
  const monsters: MonsterSpawnDef[] = [];
  const tripStones: FrontierTripStone[] = [];
  let villageName: string | undefined;

  const occupied: Array<{ x: number; y: number; r: number }> = [];
  const canPlace = (x: number, y: number, r: number): boolean => {
    if (isInHandcraftedCore(region, x, y)) return false;
    if (isWetOrOnRoad(region, x, y, r + 8)) return false;
    for (const o of occupied) {
      if (Math.hypot(x - o.x, y - o.y) < r + o.r) return false;
    }
    return true;
  };

  // Skip POI center right next to Arden village center
  const isOuter = distFromOrigin > 950;
  const poiRoll = rng();

  // 1. Major Chunk Point of Interest (Hamlet / Bandit Camp / Ancient Ruin / Watchtower / Waygate!)
  if (isOuter && canPlace(centerX, centerY, 150)) {
    if (poiRoll < 0.16) {
      // Frontier Hamlet with 1-2 enterable buildings + campfire + fence!
      villageName = makeVillageName(biome, rng);
      const b1 = buildFrontierBuilding(
        `fb_${key}_1`,
        biome,
        rng() < 0.45 ? 'inn' : rng() < 0.7 ? 'blacksmith' : 'house',
        rng() < 0.45 ? `${villageName} 여관` : `${villageName} 쉼터`,
        centerX - 65,
        centerY - 40
      );
      buildings.push(b1);
      occupied.push({ x: b1.x, y: b1.y, r: 95 });
      if (rng() < 0.65 && canPlace(centerX + 105, centerY - 35, 85)) {
        const b2 = buildFrontierBuilding(
          `fb_${key}_2`,
          biome,
          rng() < 0.5 ? 'item_shop' : 'house',
          rng() < 0.5 ? '변경 잡화점' : '주민 오두막',
          centerX + 105,
          centerY - 35
        );
        buildings.push(b2);
        occupied.push({ x: b2.x, y: b2.y, r: 85 });
      }
      landmarks.push({ id: `flm_${key}_cf`, kind: 'campfire', x: centerX + 15, y: centerY + 65 });
      landmarks.push({ id: `flm_${key}_sp`, kind: 'signpost', x: centerX - 140, y: centerY + 75 });
      landmarks.push({ id: `flm_${key}_fn`, kind: 'fence', x: centerX + 125, y: centerY + 85 });
      if (biome === 'golden' || biome === 'meadow') {
        landmarks.push({ id: `flm_${key}_hb`, kind: 'hay_bale', x: centerX - 155, y: centerY + 18 });
      }
      if (rng() < 0.35) {
        chests.push({
          id: `fch_${key}_v`,
          x: centerX + 20,
          y: centerY - 95,
          name: '변경 보급 상자',
          gold: Math.round((45 + rng() * 60) * distMult),
          items: [{ itemId: 'crimson_flask', qty: 2 }],
        });
      }
      occupied.push({ x: centerX, y: centerY + 55, r: 65 });
    } else if (poiRoll < 0.34) {
      // Bandit Raider Camp with tents, campfire, barricade, loot chest & live raiders!
      landmarks.push({ id: `flm_${key}_bt1`, kind: 'bandit_tent', x: centerX - 72, y: centerY - 38, variant: 0 });
      landmarks.push({ id: `flm_${key}_bt2`, kind: 'bandit_tent', x: centerX + 78, y: centerY - 26, variant: 1 });
      landmarks.push({ id: `flm_${key}_cf`, kind: 'campfire', x: centerX + 4, y: centerY + 26 });
      landmarks.push({ id: `flm_${key}_br`, kind: 'barricade', x: centerX - 24, y: centerY + 88 });
      occupied.push({ x: centerX - 72, y: centerY - 38, r: 46 });
      occupied.push({ x: centerX + 78, y: centerY - 26, r: 46 });
      occupied.push({ x: centerX + 4, y: centerY + 26, r: 30 });
      chests.push({
        id: `fch_${key}_camp`,
        x: centerX + 12,
        y: centerY - 58,
        name: '약탈자의 전리품 상자',
        gold: Math.round((75 + rng() * 90) * distMult),
        items: [
          { itemId: biome === 'ash' ? 'eclipse_shard' : 'silver_ore', qty: 2 },
          { itemId: 'crimson_flask', qty: 1 },
        ],
      });
      const raiderCount = 2 + (rng() < 0.45 ? 1 : 0);
      for (let i = 0; i < raiderCount; i++) {
        const ang = (i / raiderCount) * Math.PI * 2 + rng() * 0.5;
        const mx = centerX + Math.cos(ang) * 95;
        const my = centerY + Math.sin(ang) * 68;
        const isCap = i === 0 && rng() < 0.45;
        monsters.push({
          id: `fm_${key}_r${i}`,
          monsterId: isCap ? 'raider_captain' : i % 2 === 0 ? 'bandit_raider' : 'bandit_archer',
          name: isCap ? '변경 약탈자 대장' : i % 2 === 0 ? '변경 약탈자' : '약탈자 궁수',
          x: mx,
          y: my,
          maxHp: Math.round((isCap ? 175 : 95) * distMult),
          atk: Math.round((isCap ? 21 : 14) * (1 + (distMult - 1) * 0.55)),
          xp: Math.round((isCap ? 95 : 48) * distMult),
          gold: Math.round((isCap ? 70 : 32) * distMult),
          tier: isCap ? 'elite' : 'normal',
          bodyColor: '#5c2d1f',
          accentColor: isCap ? '#f97316' : '#f59e0b',
          drops: [
            { itemId: 'iron_ore', chance: 0.7, qty: 2 },
            { itemId: 'crimson_flask', chance: 0.45, qty: 1 },
          ],
        });
      }
    } else if (poiRoll < 0.48) {
      // Ancient Ruin / Forgotten Shrine with pillars, glowing shrine & relic chest!
      if (rng() < 0.55) {
        landmarks.push({ id: `flm_${key}_ch`, kind: 'ruined_chapel', x: centerX, y: centerY - 30 });
        occupied.push({ x: centerX, y: centerY - 30, r: 85 });
      } else {
        const shrineColor = biome === 'forest' ? '#4ade80' : biome === 'snow' ? '#60a5fa' : biome === 'ash' ? '#c084fc' : '#60a5fa';
        landmarks.push({ id: `flm_${key}_sh`, kind: 'shrine', x: centerX, y: centerY - 12, color: shrineColor });
        landmarks.push({ id: `flm_${key}_pl1`, kind: 'pillar', x: centerX - 78, y: centerY - 36, variant: 0 });
        landmarks.push({ id: `flm_${key}_pl2`, kind: 'pillar', x: centerX + 78, y: centerY - 36, variant: 1 });
        landmarks.push({ id: `flm_${key}_pl3`, kind: 'pillar', x: centerX - 66, y: centerY + 52, variant: 1 });
        landmarks.push({ id: `flm_${key}_pl4`, kind: 'pillar', x: centerX + 66, y: centerY + 52, variant: 0 });
        occupied.push({ x: centerX, y: centerY - 12, r: 34 });
      }
      chests.push({
        id: `fch_${key}_ruin`,
        x: centerX,
        y: centerY + 38,
        name: '고대 유적 상자',
        hidden: true,
        gold: Math.round((110 + rng() * 110) * distMult),
        items: [
          { itemId: biome === 'forest' ? 'moon_bloom' : biome === 'snow' ? 'silver_ore' : 'eclipse_shard', qty: 2 },
        ],
      });
      const spec = pickMonsterSpec(biome, rng, rng() < 0.3 ? 'boss' : 'elite', distMult);
      monsters.push({
        id: `fm_${key}_g0`,
        x: centerX + 70,
        y: centerY + 28,
        ...spec,
      });
    } else if (poiRoll < 0.56) {
      // Frontier Watchtower outpost
      landmarks.push({ id: `flm_${key}_wt`, kind: 'watchtower', x: centerX, y: centerY - 22 });
      landmarks.push({ id: `flm_${key}_cf`, kind: 'campfire', x: centerX + 64, y: centerY + 34 });
      landmarks.push({ id: `flm_${key}_br`, kind: 'barricade', x: centerX - 58, y: centerY + 46 });
      occupied.push({ x: centerX, y: centerY - 22, r: 58 });
      occupied.push({ x: centerX + 64, y: centerY + 34, r: 28 });
    } else if (poiRoll < 0.60 && distFromOrigin > 1800) {
      // Rare Ancient Waygate Temple so far travelers can always return to Arden!
      landmarks.push({ id: `flm_${key}_wg`, kind: 'waygate_temple', x: centerX, y: centerY });
      occupied.push({ x: centerX, y: centerY, r: 78 });
    }
  }

  // 2. Lush Biome Trees, Boulders & Scatter Landmarks (15–22 per chunk!)
  const treeKind: LandmarkDef['kind'] =
    biome === 'snow'
      ? 'snow_pine'
      : biome === 'forest'
      ? 'elven_tree'
      : biome === 'ash'
      ? 'obsidian_spire'
      : 'tree';

  const propTarget = 16 + Math.floor(rng() * 7);
  for (let i = 0; i < propTarget; i++) {
    const px = startX + 36 + rng() * (FRONTIER_CHUNK_SIZE - 72);
    const py = startY + 36 + rng() * (FRONTIER_CHUNK_SIZE - 72);
    if (!canPlace(px, py, 34)) continue;

    const r = rng();
    if (r < 0.72) {
      landmarks.push({
        id: `flm_${key}_t${i}`,
        kind: treeKind,
        x: Math.round(px),
        y: Math.round(py),
        color: biome === 'golden' ? '#4f6d31' : biome === 'forest' ? '#1e4a38' : '#275734',
      });
      occupied.push({ x: px, y: py, r: 30 });
    } else if (r < 0.90) {
      landmarks.push({
        id: `flm_${key}_b${i}`,
        kind: 'boulder',
        x: Math.round(px),
        y: Math.round(py),
        variant: Math.floor(rng() * 2),
      });
      occupied.push({ x: px, y: py, r: 28 });
    } else {
      landmarks.push({
        id: `flm_${key}_p${i}`,
        kind: 'pillar',
        x: Math.round(px),
        y: Math.round(py),
        variant: Math.floor(rng() * 2),
      });
      occupied.push({ x: px, y: py, r: 24 });
    }
  }

  // 3. Interactive Gather Nodes (trees / ores / herbs — ALWAYS on dry land!)
  const nodeCount = 3 + Math.floor(rng() * 3);
  for (let i = 0; i < nodeCount; i++) {
    const gx = startX + 48 + rng() * (FRONTIER_CHUNK_SIZE - 96);
    const gy = startY + 48 + rng() * (FRONTIER_CHUNK_SIZE - 96);
    if (!canPlace(gx, gy, 32)) continue;
    const kr = rng();
    if (kr < 0.36) {
      gatherNodes.push({
        id: `fgn_${key}_t${i}`,
        kind: 'tree',
        name: biome === 'snow' ? '서리 소나무' : biome === 'forest' ? '은빛 고목' : '변경 참나무',
        x: Math.round(gx),
        y: Math.round(gy),
        itemId: biome === 'snow' ? 'frost_pine' : 'oak_wood',
        qtyMin: 2,
        qtyMax: 3,
        respawnSec: 18,
        xpReward: Math.round(18 * distMult),
      });
    } else if (kr < 0.68) {
      const rareOre = biome === 'ash' ? 'eclipse_shard' : biome === 'snow' || rng() < 0.45 ? 'silver_ore' : 'iron_ore';
      gatherNodes.push({
        id: `fgn_${key}_o${i}`,
        kind: 'ore',
        name: rareOre === 'eclipse_shard' ? '흑요석 파편 맥' : rareOre === 'silver_ore' ? '은광석 맥' : '철광석 맥',
        x: Math.round(gx),
        y: Math.round(gy),
        itemId: rareOre,
        qtyMin: 1,
        qtyMax: 3,
        respawnSec: 22,
        xpReward: Math.round((rareOre === 'eclipse_shard' ? 36 : 24) * distMult),
      });
    } else {
      const herb = biome === 'forest' ? 'moon_bloom' : biome === 'ash' ? 'soul_fern' : 'blood_herb';
      gatherNodes.push({
        id: `fgn_${key}_h${i}`,
        kind: 'herb',
        name: herb === 'moon_bloom' ? '달빛 꽃' : herb === 'soul_fern' ? '영혼 고사리' : '붉은 약초',
        x: Math.round(gx),
        y: Math.round(gy),
        itemId: herb,
        qtyMin: 1,
        qtyMax: 3,
        respawnSec: 14,
        xpReward: Math.round(16 * distMult),
      });
    }
    occupied.push({ x: gx, y: gy, r: 30 });
  }

  // 4. Loose tripping stones (1-2 per chunk)
  const stoneCount = 1 + (rng() < 0.5 ? 1 : 0);
  for (let i = 0; i < stoneCount; i++) {
    const sx = startX + 60 + rng() * (FRONTIER_CHUNK_SIZE - 120);
    const sy = startY + 60 + rng() * (FRONTIER_CHUNK_SIZE - 120);
    if (!isInHandcraftedCore(region, sx, sy) && !isWetOrOnRoad(region, sx, sy, 12)) {
      tripStones.push({ x: Math.round(sx), y: Math.round(sy), r: 9 + Math.round(rng()) });
    }
  }

  // 5. Wild Roaming Monsters (2-4 per chunk in addition to POI camp/ruin guards!)
  const wildCount = 2 + Math.floor(rng() * 3);
  for (let i = 0; i < wildCount; i++) {
    const mx = startX + 70 + rng() * (FRONTIER_CHUNK_SIZE - 140);
    const my = startY + 70 + rng() * (FRONTIER_CHUNK_SIZE - 140);
    if (!canPlace(mx, my, 24)) continue;
    // Keep monsters out of friendly frontier hamlets
    if (villageName && Math.hypot(mx - centerX, my - centerY) < 220) continue;
    const spec = pickMonsterSpec(biome, rng, rng() < 0.14 ? 'elite' : 'normal', distMult);
    monsters.push({
      id: `fm_${key}_w${i}`,
      x: Math.round(mx),
      y: Math.round(my),
      ...spec,
    });
  }

  // Bound cache size gently so wandering millions of pixels stays light in RAM
  if (chunkCache.size > 160) {
    const oldest = chunkCache.keys().next().value;
    if (oldest) chunkCache.delete(oldest);
  }

  const chunk: FrontierChunk = {
    key,
    cx,
    cy,
    biome,
    villageName,
    buildings,
    landmarks,
    gatherNodes,
    chests,
    monsters,
    tripStones,
  };
  chunkCache.set(key, chunk);
  return chunk;
}

/** Return all frontier chunks intersecting a world-space rectangle */
export function getFrontierChunksInRect(
  region: RegionDef,
  minX: number,
  minY: number,
  maxX: number,
  maxY: number
): FrontierChunk[] {
  if (region.id !== 'arden') return [];
  const minCX = Math.floor(minX / FRONTIER_CHUNK_SIZE);
  const maxCX = Math.floor(maxX / FRONTIER_CHUNK_SIZE);
  const minCY = Math.floor(minY / FRONTIER_CHUNK_SIZE);
  const maxCY = Math.floor(maxY / FRONTIER_CHUNK_SIZE);
  const out: FrontierChunk[] = [];
  for (let cy = minCY; cy <= maxCY; cy++) {
    for (let cx = minCX; cx <= maxCX; cx++) {
      out.push(getFrontierChunk(region, cx, cy));
    }
  }
  return out;
}

/** Friendly Korean zone label for far frontier coordinates */
export function getFrontierZoneLabel(region: RegionDef, wx: number, wy: number): string {
  const cx = Math.floor(wx / FRONTIER_CHUNK_SIZE);
  const cy = Math.floor(wy / FRONTIER_CHUNK_SIZE);
  const chunk = getFrontierChunk(region, cx, cy);
  if (chunk.villageName) return chunk.villageName;

  const { biome } = getContinentBiomeWeights(wx, wy);
  const dirY = wy < -900 ? '북부 ' : wy > 900 ? '남부 ' : '';
  const dirX = wx < -900 ? '서부 ' : wx > 900 ? '동부 ' : '';
  const compass = dirY || dirX ? `${dirY}${dirX}` : '변경 ';
  const bLabel =
    biome === 'snow'
      ? '미개척 설원'
      : biome === 'forest'
      ? '끝없는 은빛 숲'
      : biome === 'ash'
      ? '잿빛 화산 황무지'
      : biome === 'golden'
      ? '황금빛 들녘'
      : '광활한 변경 초원';
  return `${compass}${bLabel}`;
}
