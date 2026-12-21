/**
 * PROJECT ECLIPSE — Playable Building Interior Definitions
 * Every village facility AND resident house has its own walkable interior room
 * with solid furniture, NPCs, crafting/shop stations, rest beds, fireplaces,
 * and one-time bonus loot chests.
 */

import { FacilityType } from '../types.ts';

export type InteriorPropKind =
  | 'counter'
  | 'table'
  | 'bed'
  | 'fireplace'
  | 'forge'
  | 'anvil'
  | 'cauldron'
  | 'shelf'
  | 'weapon_rack'
  | 'armor_stand'
  | 'crate'
  | 'barrel'
  | 'chest'
  | 'quest_board'
  | 'trough'
  | 'rug'
  | 'banner'
  | 'rune_circle'
  | 'lantern'
  | 'bookshelf';

export interface InteriorProp {
  id: string;
  kind: InteriorPropKind;
  x: number;
  y: number;
  w: number;
  h: number;
  solid: boolean;
  flat?: boolean;
  color?: string;
  accent?: string;
  label?: string;
  interact?: {
    kind: 'facility' | 'rest' | 'chest' | 'lore' | 'warm';
    facility?: FacilityType;
    prompt: string;
    message?: string;
    chestIdSuffix?: string;
    gold?: number;
    itemId?: string;
  };
}

export interface InteriorLayout {
  facility: FacilityType;
  width: number;
  height: number;
  floorBase: string;
  floorAlt: string;
  wallColor: string;
  wallTrim: string;
  isStoneFloor: boolean;
  ambientGlow: string;
  npcSlot?: {
    x: number;
    y: number;
    preferredFacilityNpc?: boolean;
    fallbackName: string;
    fallbackRole: string;
    cloakColor: string;
    hairColor: string;
    accentColor: string;
  };
  props: InteriorProp[];
}

export interface ActiveInterior {
  buildingId: string;
  buildingName: string;
  facility: FacilityType;
  returnX: number;
  returnY: number;
}

export const INTERIOR_LAYOUTS: Record<FacilityType, InteriorLayout> = {
  weapon_shop: {
    facility: 'weapon_shop',
    width: 460,
    height: 310,
    floorBase: '#3a2b20',
    floorAlt: '#2e2219',
    wallColor: '#252936',
    wallTrim: '#5c4632',
    isStoneFloor: false,
    ambientGlow: 'rgba(251, 191, 36, 0.14)',
    npcSlot: {
      x: 0,
      y: -76,
      preferredFacilityNpc: true,
      fallbackName: '무기 상인',
      fallbackRole: '무기 판매',
      cloakColor: '#5c2020',
      hairColor: '#2c221e',
      accentColor: '#cbd5e1',
    },
    props: [
      { id: 'rug', kind: 'rug', x: 0, y: 38, w: 112, h: 120, solid: false, flat: true, color: '#6b1e26', accent: '#c9a96e' },
      { id: 'wr1', kind: 'weapon_rack', x: -135, y: -102, w: 68, h: 28, solid: true, label: '대검 거치대' },
      { id: 'wr2', kind: 'weapon_rack', x: 135, y: -102, w: 68, h: 28, solid: true, label: '도끼·창 거치대' },
      {
        id: 'ctr',
        kind: 'counter',
        x: 0,
        y: -44,
        w: 156,
        h: 28,
        solid: true,
        label: '무기 진열대',
        interact: { kind: 'facility', facility: 'weapon_shop', prompt: '[E] 무기 거래하기' },
      },
      { id: 'cr1', kind: 'crate', x: -165, y: 40, w: 34, h: 30, solid: true },
      { id: 'cr2', kind: 'barrel', x: 165, y: 20, w: 30, h: 30, solid: true },
      {
        id: 'ch1',
        kind: 'chest',
        x: 160,
        y: -24,
        w: 32,
        h: 24,
        solid: true,
        label: '진열 상자',
        interact: { kind: 'chest', prompt: '[E] 진열 상자 조사', chestIdSuffix: 'wep', gold: 28, itemId: 'iron_ore' },
      },
      { id: 'l1', kind: 'lantern', x: -92, y: -106, w: 16, h: 16, solid: false },
      { id: 'l2', kind: 'lantern', x: 92, y: -106, w: 16, h: 16, solid: false },
    ],
  },

  armor_shop: {
    facility: 'armor_shop',
    width: 460,
    height: 310,
    floorBase: '#2d323e',
    floorAlt: '#242934',
    wallColor: '#232833',
    wallTrim: '#4f5d75',
    isStoneFloor: true,
    ambientGlow: 'rgba(147, 197, 253, 0.14)',
    npcSlot: {
      x: 0,
      y: -76,
      preferredFacilityNpc: true,
      fallbackName: '방어구 상인',
      fallbackRole: '갑옷 판매',
      cloakColor: '#263a5c',
      hairColor: '#4a3d34',
      accentColor: '#e2e8f0',
    },
    props: [
      { id: 'rug', kind: 'rug', x: 0, y: 36, w: 118, h: 120, solid: false, flat: true, color: '#243c66', accent: '#94a3b8' },
      { id: 'as1', kind: 'armor_stand', x: -135, y: -88, w: 30, h: 30, solid: true, label: '철판 갑옷' },
      { id: 'as2', kind: 'armor_stand', x: 135, y: -88, w: 30, h: 30, solid: true, label: '수호자 판금' },
      {
        id: 'ctr',
        kind: 'counter',
        x: 0,
        y: -44,
        w: 156,
        h: 28,
        solid: true,
        interact: { kind: 'facility', facility: 'armor_shop', prompt: '[E] 방어구 거래하기' },
      },
      { id: 's1', kind: 'shelf', x: -170, y: 12, w: 46, h: 28, solid: true },
      { id: 'b1', kind: 'barrel', x: 165, y: 30, w: 30, h: 30, solid: true },
      { id: 'l1', kind: 'lantern', x: -90, y: -106, w: 16, h: 16, solid: false },
      { id: 'l2', kind: 'lantern', x: 90, y: -106, w: 16, h: 16, solid: false },
    ],
  },

  item_shop: {
    facility: 'item_shop',
    width: 440,
    height: 300,
    floorBase: '#423123',
    floorAlt: '#36271c',
    wallColor: '#302925',
    wallTrim: '#785a3a',
    isStoneFloor: false,
    ambientGlow: 'rgba(253, 224, 71, 0.14)',
    npcSlot: {
      x: 0,
      y: -74,
      preferredFacilityNpc: true,
      fallbackName: '잡화 상인',
      fallbackRole: '도구 · 물약',
      cloakColor: '#2d5239',
      hairColor: '#5c3c24',
      accentColor: '#fbbf24',
    },
    props: [
      { id: 'rug', kind: 'rug', x: 0, y: 32, w: 100, h: 112, solid: false, flat: true, color: '#274f38', accent: '#d9a441' },
      { id: 'sh1', kind: 'shelf', x: -125, y: -96, w: 72, h: 26, solid: true },
      { id: 'sh2', kind: 'shelf', x: 125, y: -96, w: 72, h: 26, solid: true },
      {
        id: 'ctr',
        kind: 'counter',
        x: 0,
        y: -42,
        w: 152,
        h: 28,
        solid: true,
        interact: { kind: 'facility', facility: 'item_shop', prompt: '[E] 잡화·도구 상점 열기' },
      },
      { id: 'cr1', kind: 'crate', x: -158, y: 18, w: 34, h: 30, solid: true },
      { id: 'br1', kind: 'barrel', x: 158, y: 14, w: 30, h: 30, solid: true },
      { id: 'br2', kind: 'barrel', x: 158, y: 52, w: 30, h: 30, solid: true },
      { id: 'l1', kind: 'lantern', x: -80, y: -102, w: 16, h: 16, solid: false },
      { id: 'l2', kind: 'lantern', x: 80, y: -102, w: 16, h: 16, solid: false },
    ],
  },

  inn: {
    facility: 'inn',
    width: 520,
    height: 340,
    floorBase: '#453020',
    floorAlt: '#382619',
    wallColor: '#2c221d',
    wallTrim: '#785032',
    isStoneFloor: false,
    ambientGlow: 'rgba(249, 115, 22, 0.2)',
    npcSlot: {
      x: -110,
      y: -78,
      preferredFacilityNpc: true,
      fallbackName: '여관 주인',
      fallbackRole: '휴식 · 요리',
      cloakColor: '#6b3e26',
      hairColor: '#9c8e84',
      accentColor: '#fde68a',
    },
    props: [
      { id: 'rug', kind: 'rug', x: 0, y: 40, w: 130, h: 120, solid: false, flat: true, color: '#78350f', accent: '#f59e0b' },
      {
        id: 'fp',
        kind: 'fireplace',
        x: 35,
        y: -118,
        w: 64,
        h: 34,
        solid: true,
        label: '벽난로',
        interact: { kind: 'warm', prompt: '[E] 벽난로 불 쬐기', message: '따뜻한 모닥불이 여정의 피로를 녹여 줍니다.' },
      },
      {
        id: 'bar',
        kind: 'counter',
        x: -110,
        y: -46,
        w: 128,
        h: 28,
        solid: true,
        interact: { kind: 'facility', facility: 'inn', prompt: '[E] 여관 이용하기' },
      },
      { id: 'tb1', kind: 'table', x: -120, y: 52, w: 72, h: 42, solid: true },
      {
        id: 'bed1',
        kind: 'bed',
        x: 175,
        y: -74,
        w: 58,
        h: 72,
        solid: true,
        label: '침대',
        interact: { kind: 'rest', prompt: '[E] 침대에서 쉬기 (완전 회복)' },
      },
      { id: 'bed2', kind: 'bed', x: 175, y: 38, w: 58, h: 72, solid: true },
      { id: 'br1', kind: 'barrel', x: -206, y: -96, w: 30, h: 30, solid: true },
      { id: 'l1', kind: 'lantern', x: -45, y: -116, w: 16, h: 16, solid: false },
      { id: 'l2', kind: 'lantern', x: 112, y: -116, w: 16, h: 16, solid: false },
    ],
  },

  blacksmith: {
    facility: 'blacksmith',
    width: 480,
    height: 320,
    floorBase: '#27262a',
    floorAlt: '#1e1d22',
    wallColor: '#1f1d22',
    wallTrim: '#5a3a2a',
    isStoneFloor: true,
    ambientGlow: 'rgba(249, 115, 22, 0.28)',
    npcSlot: {
      x: 52,
      y: -60,
      preferredFacilityNpc: true,
      fallbackName: '대장장이',
      fallbackRole: '제작 · 강화',
      cloakColor: '#3b241c',
      hairColor: '#1e1918',
      accentColor: '#f97316',
    },
    props: [
      {
        id: 'fg',
        kind: 'forge',
        x: -110,
        y: -102,
        w: 84,
        h: 44,
        solid: true,
        label: '용광로',
        interact: { kind: 'warm', prompt: '[E] 용광로 살피기', message: '불길이 뜨겁게 타오릅니다. 철이 달궈지기 딱 좋습니다.' },
      },
      {
        id: 'anv',
        kind: 'anvil',
        x: -48,
        y: -24,
        w: 42,
        h: 28,
        solid: true,
        label: '모루',
        interact: { kind: 'facility', facility: 'blacksmith', prompt: '[E] 대장간 제작·강화' },
      },
      { id: 'tr', kind: 'trough', x: -162, y: -18, w: 50, h: 28, solid: true },
      { id: 'wr', kind: 'weapon_rack', x: 138, y: -102, w: 68, h: 28, solid: true },
      { id: 'cr1', kind: 'crate', x: 165, y: 28, w: 36, h: 32, solid: true },
      { id: 'cr2', kind: 'crate', x: -170, y: 52, w: 36, h: 32, solid: true },
      {
        id: 'ch1',
        kind: 'chest',
        x: 168,
        y: -44,
        w: 32,
        h: 24,
        solid: true,
        interact: { kind: 'chest', prompt: '[E] 광석 상자 열기', chestIdSuffix: 'smith', gold: 18, itemId: 'iron_ore' },
      },
    ],
  },

  alchemy_shop: {
    facility: 'alchemy_shop',
    width: 470,
    height: 320,
    floorBase: '#21202c',
    floorAlt: '#1a1924',
    wallColor: '#1d1a29',
    wallTrim: '#6b3fa0',
    isStoneFloor: true,
    ambientGlow: 'rgba(192, 132, 252, 0.24)',
    npcSlot: {
      x: 92,
      y: -66,
      preferredFacilityNpc: true,
      fallbackName: '연금술사',
      fallbackRole: '포션 · 연금',
      cloakColor: '#581c87',
      hairColor: '#e2e8f0',
      accentColor: '#c084fc',
    },
    props: [
      { id: 'rc', kind: 'rune_circle', x: 0, y: 18, w: 120, h: 80, solid: false, flat: true, color: '#a855f7' },
      {
        id: 'caul',
        kind: 'cauldron',
        x: -102,
        y: -36,
        w: 48,
        h: 40,
        solid: true,
        label: '연금 가마솥',
        interact: { kind: 'facility', facility: 'alchemy_shop', prompt: '[E] 연금술 조합하기' },
      },
      { id: 'sh1', kind: 'shelf', x: -120, y: -106, w: 78, h: 28, solid: true },
      { id: 'sh2', kind: 'shelf', x: 96, y: -106, w: 78, h: 28, solid: true },
      {
        id: 'ctr',
        kind: 'counter',
        x: 96,
        y: -38,
        w: 112,
        h: 26,
        solid: true,
        interact: { kind: 'facility', facility: 'alchemy_shop', prompt: '[E] 연금술 상점 열기' },
      },
      { id: 'bs', kind: 'bookshelf', x: -178, y: 26, w: 40, h: 48, solid: true, interact: { kind: 'lore', prompt: '[E] 고서 읽기', message: '「붉은 약초와 달빛 이슬을 섞으면 잃어버린 생명력이 되살아난다.」' } },
      { id: 'l1', kind: 'lantern', x: 0, y: -112, w: 16, h: 16, solid: false },
    ],
  },

  guild: {
    facility: 'guild',
    width: 560,
    height: 360,
    floorBase: '#332822',
    floorAlt: '#281f1b',
    wallColor: '#212533',
    wallTrim: '#c9a96e',
    isStoneFloor: false,
    ambientGlow: 'rgba(251, 191, 36, 0.16)',
    npcSlot: {
      x: 0,
      y: -86,
      preferredFacilityNpc: true,
      fallbackName: '길드장',
      fallbackRole: '의뢰 관리',
      cloakColor: '#7f1d1d',
      hairColor: '#cbd5e1',
      accentColor: '#fbbf24',
    },
    props: [
      { id: 'rug', kind: 'rug', x: 0, y: 38, w: 132, h: 168, solid: false, flat: true, color: '#6b1d22', accent: '#c9a96e' },
      { id: 'bn1', kind: 'banner', x: -80, y: -130, w: 28, h: 48, solid: false, color: '#991b1b' },
      { id: 'bn2', kind: 'banner', x: 80, y: -130, w: 28, h: 48, solid: false, color: '#991b1b' },
      {
        id: 'qb',
        kind: 'quest_board',
        x: -165,
        y: -116,
        w: 84,
        h: 40,
        solid: true,
        label: '의뢰 게시판',
        interact: { kind: 'facility', facility: 'guild', prompt: '[E] 길드 의뢰 확인' },
      },
      {
        id: 'ctr',
        kind: 'counter',
        x: 0,
        y: -52,
        w: 160,
        h: 28,
        solid: true,
        interact: { kind: 'facility', facility: 'guild', prompt: '[E] 길드장 창구' },
      },
      { id: 'tb1', kind: 'table', x: -160, y: 42, w: 80, h: 44, solid: true },
      { id: 'tb2', kind: 'table', x: 160, y: 42, w: 80, h: 44, solid: true },
      { id: 'as1', kind: 'armor_stand', x: 175, y: -96, w: 30, h: 30, solid: true },
      { id: 'l1', kind: 'lantern', x: -120, y: -122, w: 16, h: 16, solid: false },
      { id: 'l2', kind: 'lantern', x: 120, y: -122, w: 16, h: 16, solid: false },
    ],
  },

  storage: {
    facility: 'storage',
    width: 440,
    height: 300,
    floorBase: '#2d2824',
    floorAlt: '#24201c',
    wallColor: '#1f2229',
    wallTrim: '#64748b',
    isStoneFloor: true,
    ambientGlow: 'rgba(148, 163, 184, 0.14)',
    props: [
      {
        id: 'vlt',
        kind: 'chest',
        x: 0,
        y: -66,
        w: 58,
        h: 34,
        solid: true,
        label: '대형 금고',
        interact: { kind: 'facility', facility: 'storage', prompt: '[E] 창고 금고 열기' },
      },
      { id: 'cr1', kind: 'crate', x: -135, y: -62, w: 42, h: 36, solid: true },
      { id: 'cr2', kind: 'crate', x: -145, y: 12, w: 42, h: 36, solid: true },
      { id: 'cr3', kind: 'crate', x: 135, y: -58, w: 42, h: 36, solid: true },
      { id: 'br1', kind: 'barrel', x: 145, y: 18, w: 32, h: 32, solid: true },
      { id: 'l1', kind: 'lantern', x: -72, y: -102, w: 16, h: 16, solid: false },
      { id: 'l2', kind: 'lantern', x: 72, y: -102, w: 16, h: 16, solid: false },
    ],
  },

  house: {
    facility: 'house',
    width: 420,
    height: 290,
    floorBase: '#402e21',
    floorAlt: '#33241a',
    wallColor: '#29231f',
    wallTrim: '#6e4e34',
    isStoneFloor: false,
    ambientGlow: 'rgba(251, 191, 36, 0.16)',
    props: [
      { id: 'rug', kind: 'rug', x: 0, y: 18, w: 112, h: 92, solid: false, flat: true, color: '#2b5241', accent: '#c9a96e' },
      {
        id: 'fp',
        kind: 'fireplace',
        x: 0,
        y: -96,
        w: 58,
        h: 32,
        solid: true,
        interact: { kind: 'warm', prompt: '[E] 벽난로 불 쬐기', message: '아늑한 집의 온기가 몸에 스며듭니다.' },
      },
      {
        id: 'bed',
        kind: 'bed',
        x: 138,
        y: -52,
        w: 56,
        h: 68,
        solid: true,
        label: '침대',
        interact: { kind: 'rest', prompt: '[E] 잠시 눈 붙이기 (완전 회복)' },
      },
      { id: 'tb', kind: 'table', x: -112, y: 20, w: 66, h: 40, solid: true },
      {
        id: 'bs',
        kind: 'bookshelf',
        x: -135,
        y: -86,
        w: 54,
        h: 30,
        solid: true,
        interact: { kind: 'lore', prompt: '[E] 책장 살펴보기', message: '오래된 마을 일지: 「북쪽 묘실의 봉인이 풀릴 때 일식의 기사가 돌아온다.」' },
      },
      {
        id: 'ch',
        kind: 'chest',
        x: 145,
        y: 52,
        w: 32,
        h: 24,
        solid: true,
        interact: { kind: 'chest', prompt: '[E] 낡은 상자 열기', chestIdSuffix: 'house', gold: 22, itemId: 'crimson_flask' },
      },
      { id: 'l1', kind: 'lantern', x: -66, y: -96, w: 16, h: 16, solid: false },
      { id: 'l2', kind: 'lantern', x: 66, y: -96, w: 16, h: 16, solid: false },
    ],
  },
};
