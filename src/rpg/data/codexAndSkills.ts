/**
 * PROJECT ECLIPSE — Classes, Skill Tree, Achievements & Relic Codex
 */

import { AchievementDef, PlayerClassId, SkillNodeDef } from '../types.ts';

export interface ClassMeta {
  id: PlayerClassId;
  name: string;
  nameEn: string;
  description: string;
  passiveText: string;
  bonus: { str: number; vit: number; dex: number; int: number; luk: number };
}

export const CLASSES: Record<PlayerClassId, ClassMeta> = {
  eclipse_knight: {
    id: 'eclipse_knight',
    name: '이클립스 기사',
    nameEn: 'Eclipse Knight',
    description: '흑철 대검과 중갑으로 전선을 지키는 균형형 전사.',
    passiveText: '최대 체력 +15%, 방어력 +4',
    bonus: { str: 3, vit: 4, dex: 1, int: 1, luk: 1 },
  },
  shadow_blade: {
    id: 'shadow_blade',
    name: '그림자 검사',
    nameEn: 'Shadow Blade',
    description: '신속한 회피와 치명타로 적의 빈틈을 노리는 검사.',
    passiveText: '이동 속도 +12%, 치명타율 +8%',
    bonus: { str: 2, vit: 1, dex: 5, int: 1, luk: 3 },
  },
  blood_alchemist: {
    id: 'blood_alchemist',
    name: '혈액 연금술사',
    nameEn: 'Blood Alchemist',
    description: '약초와 마력을 조합해 회복과 저주를 다루는 탐구자.',
    passiveText: '최대 마나 +25%, 회복 효율 +20%',
    bonus: { str: 1, vit: 2, dex: 1, int: 5, luk: 2 },
  },
  runic_warden: {
    id: 'runic_warden',
    name: '룬 수호자',
    nameEn: 'Runic Warden',
    description: '고대 유적의 룬을 해석하고 강력한 결계와 패링을 사용한다.',
    passiveText: '공격력 +5, 방어력 +5, 경험치 획득 +15%',
    bonus: { str: 2, vit: 3, dex: 2, int: 3, luk: 2 },
  },
};

export const SKILL_TREE: SkillNodeDef[] = [
  {
    id: 'iron_vitality',
    classId: 'common',
    name: '강철의 생명력',
    description: '고된 여정을 버티는 강인한 육체를 단련한다.',
    cost: 1,
    maxRank: 3,
    bonusText: '랭크당 최대 HP +25',
  },
  {
    id: 'keen_edge',
    classId: 'common',
    name: '예리한 일격',
    description: '흑철검의 궤적과 타격 정확도를 끌어올린다.',
    cost: 1,
    maxRank: 3,
    bonusText: '랭크당 공격력 +5',
  },
  {
    id: 'traveler_stride',
    classId: 'common',
    name: '방랑자의 보폭',
    description: '장거리 탐험 시 이동 속도와 스태미나를 늘린다.',
    cost: 1,
    maxRank: 2,
    bonusText: '랭크당 이동 속도 +6%, 스태미나 +15',
  },
  {
    id: 'artisan_hands',
    classId: 'common',
    name: '장인의 손길',
    description: '채집과 낚시, 제작의 숙련도를 높여 추가 이득을 얻는다.',
    cost: 1,
    maxRank: 2,
    bonusText: '랭크당 행운 +3, 채집 보너스',
  },
  {
    id: 'eclipse_cleave',
    classId: 'eclipse_knight',
    name: '일식의 참격',
    description: '대검 강공격의 위력과 범위가 크게 강화된다.',
    cost: 1,
    maxRank: 2,
    requiresId: 'keen_edge',
    bonusText: '랭크당 힘 +3, 공격력 +7',
  },
  {
    id: 'aegis_stance',
    classId: 'eclipse_knight',
    name: '불굴의 태세',
    description: '방패 없이도 대검으로 충격을 완벽히 흘려낸다.',
    cost: 1,
    maxRank: 2,
    requiresId: 'iron_vitality',
    bonusText: '랭크당 방어력 +5, 체력 +20',
  },
  {
    id: 'phantom_step',
    classId: 'shadow_blade',
    name: '환영 보법',
    description: '회피 후 반격 기회를 더욱 빠르게 잡는다.',
    cost: 1,
    maxRank: 2,
    requiresId: 'traveler_stride',
    bonusText: '랭크당 민첩 +3, 치명타 +4%',
  },
  {
    id: 'crimson_surge',
    classId: 'blood_alchemist',
    name: '진홍의 파동',
    description: '마법 스킬과 물약의 공명을 극대화한다.',
    cost: 1,
    maxRank: 2,
    requiresId: 'artisan_hands',
    bonusText: '랭크당 지능 +4, 최대 MP +20',
  },
  {
    id: 'rune_mastery',
    classId: 'runic_warden',
    name: '고대 룬 해석',
    description: '유적의 마력을 끌어와 모든 능력치를 고르게 상승시킨다.',
    cost: 1,
    maxRank: 2,
    requiresId: 'keen_edge',
    bonusText: '랭크당 모든 능력치 +2',
  },
];

export const ACHIEVEMENTS: AchievementDef[] = [
  {
    id: 'ach_first_step',
    title: '여명의 발걸음',
    description: '아르덴 이외의 지역을 1곳 이상 탐험한다.',
    rewardGold: 100,
    rewardXp: 80,
    checkKey: 'regions',
    target: 2,
  },
  {
    id: 'ach_world_wanderer',
    title: '여덟 왕국의 방랑자',
    description: '8개의 모든 주요 지역을 방문한다.',
    rewardGold: 1200,
    rewardXp: 800,
    checkKey: 'regions',
    target: 8,
  },
  {
    id: 'ach_angler',
    title: '고독한 낚시꾼',
    description: '낚시로 물고기를 3회 낚아 올린다.',
    rewardGold: 120,
    rewardXp: 90,
    checkKey: 'fish',
    target: 3,
  },
  {
    id: 'ach_gatherer',
    title: '대지의 수확자',
    description: '광석·목재·약초를 총 8회 채집한다.',
    rewardGold: 150,
    rewardXp: 110,
    checkKey: 'gather',
    target: 8,
  },
  {
    id: 'ach_artisan',
    title: '아르덴의 장인',
    description: '제작·요리·연금술을 3회 수행한다.',
    rewardGold: 180,
    rewardXp: 120,
    checkKey: 'craft',
    target: 3,
  },
  {
    id: 'ach_blacksmith',
    title: '불꽃과 망치',
    description: '장비 강화를 2회 이상 성공시킨다.',
    rewardGold: 220,
    rewardXp: 140,
    checkKey: 'enhance',
    target: 2,
  },
  {
    id: 'ach_quest_hero',
    title: '길드의 신뢰',
    description: '퀘스트를 5개 완료한다.',
    rewardGold: 350,
    rewardXp: 260,
    checkKey: 'quests',
    target: 5,
  },
  {
    id: 'ach_slayer',
    title: '어둠을 베는 자',
    description: '몬스터를 10체 처치한다.',
    rewardGold: 260,
    rewardXp: 200,
    checkKey: 'kills',
    target: 10,
  },
  {
    id: 'ach_delver',
    title: '유적 탐사대',
    description: '던전을 2곳 이상 공략한다.',
    rewardGold: 450,
    rewardXp: 320,
    checkKey: 'dungeons',
    target: 2,
  },
  {
    id: 'ach_relic_hunter',
    title: '잃어버린 기억의 수집가',
    description: '유물을 3점 이상 발견한다.',
    rewardGold: 500,
    rewardXp: 350,
    checkKey: 'relics',
    target: 3,
  },
  {
    id: 'ach_beloved',
    title: '마을의 벗',
    description: 'NPC 한 명의 호감도를 60 이상으로 올린다.',
    rewardGold: 300,
    rewardXp: 220,
    checkKey: 'affinity',
    target: 60,
  },
  {
    id: 'ach_merchant',
    title: '황금빛 주머니',
    description: '골드를 1,000 이상 보유한다.',
    rewardGold: 250,
    rewardXp: 160,
    checkKey: 'gold',
    target: 1000,
  },
];

export const RELIC_CODEX: Array<{ id: string; name: string; region: string; lore: string }> = [
  {
    id: 'relic_arden_seal',
    name: '아르덴의 깨진 인장',
    region: '아르덴 지하 묘실',
    lore: '일식이 찾아오기 전, 왕국 수호기사단이 맹세의 증표로 지니던 황금 인장.',
  },
  {
    id: 'relic_moon_prism',
    name: '엘드리온 달의 프리즘',
    region: '엘드리온 가라앉은 숲 미궁',
    lore: '숲의 정령들이 기억의 조각을 보관하기 위해 빚어낸 수정 유물.',
  },
  {
    id: 'relic_frost_crown',
    name: '빙결의 왕관 파편',
    region: '프로스트하임 빙하 금고',
    lore: '만년설 아래 잠든 초대 영주가 남긴 왕관의 한 조각.',
  },
  {
    id: 'relic_eclipse_eye',
    name: '개기일식의 눈',
    region: '에클립스 무명의 성채',
    lore: '이름 없는 기사의 정체와 세계가 어둠에 잠긴 밤의 진실을 비추는 성유물.',
  },
];
