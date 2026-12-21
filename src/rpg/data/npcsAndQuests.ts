/**
 * PROJECT ECLIPSE — Living NPCs (Schedules, Affinity, Branching Dialogue,
 * Personal Stories) & All 8 Quest Categories.
 */

import { NpcDef, QuestDef } from '../types.ts';

export const NPCS: Record<string, NpcDef> = {
  elena_guild: {
    id: 'elena_guild',
    regionId: 'arden',
    name: '엘레나',
    role: '모험가 길드장',
    facility: 'guild',
    cloakColor: '#3b1d2a',
    hairColor: '#cbd5e1',
    accentColor: '#fbbf24',
    schedule: {
      dawn: { x: 0, y: -215, activity: '길드 의뢰 게시판 정리' },
      day: { x: 0, y: -210, activity: '모험가 등록 및 의뢰 배정' },
      dusk: { x: 25, y: -205, activity: '마을 순찰 보고서 확인' },
      night: { x: 340, y: -65, activity: '여명의 여관에서 휴식' },
    },
    dialogueRootId: 'root',
    dialogueNodes: {
      root: {
        id: 'root',
        text: '어서 오게, 이름 없는 기사여. 이곳 아르덴은 기억을 잃은 이들도 숨을 고를 수 있는 마지막 성곽이라네. 오늘은 어떤 모험을 원하나?',
        choices: [
          { label: '모험가 길드 의뢰 게시판 보기', action: { type: 'open_facility', facility: 'guild' } },
          { label: '아르덴의 잃어버린 기억에 대해 묻기', nextNodeId: 'lore', affinityDelta: 8 },
          { label: '비밀 통로에서 찾은 목걸이를 건넨다', nextNodeId: 'locket', affinityDelta: 25, requireQuestState: { questId: 'q_secret_locket', status: 'ready' } },
          { label: '인사를 나누고 떠난다', action: { type: 'close' } },
        ],
      },
      lore: {
        id: 'lore',
        text: '개기일식이 시작된 밤 이후로 북쪽 지하 묘실의 봉인이 약해졌다네. 강제로 싸우기만 할 필요는 없네. 낚시를 하고 약초를 캐며 마을 사람들과 인연을 쌓아 보게.',
        choices: [
          { label: '지하 묘실 조사 퀘스트 수락 (메인)', action: { type: 'accept_quest', questId: 'q_main_crypt' }, affinityDelta: 5, requireQuestState: { questId: 'q_main_crypt', status: 'available' } },
          { label: '돌아가기', nextNodeId: 'root' },
        ],
      },
      locket: {
        id: 'locket',
        text: '이, 이건... 실종된 내 동생의 은 목걸이로군. 덕분에 마음의 짐을 조금 내려놓겠네. 이 보답을 받아주게.',
        choices: [
          { label: '퀘스트 완료 보상 받기', action: { type: 'turnin_quest', questId: 'q_secret_locket' } },
        ],
      },
    },
    personalStory: [
      { affinity: 20, title: '부서진 방패의 기억', text: '엘레나는 한때 아르덴 기사단의 부단장이었으나, 일식의 밤에 동생을 잃은 뒤 길드를 지키고 있다.' },
      { affinity: 50, title: '이름 없는 맹세', text: '당신이 지닌 흑철검의 문양이 과거 사라진 제1기사단의 표식과 닮았다는 사실을 털어놓았다.' },
    ],
    questIds: ['q_main_crypt', 'q_guild_wolves', 'q_secret_locket'],
  },
  garin_smith: {
    id: 'garin_smith',
    regionId: 'arden',
    name: '가린',
    role: '수석 대장장이',
    facility: 'blacksmith',
    cloakColor: '#451a14',
    hairColor: '#475569',
    accentColor: '#f97316',
    schedule: {
      dawn: { x: 165, y: -62, activity: '화덕 불 피우기' },
      day: { x: 165, y: -58, activity: '철과 은 단조 중' },
      dusk: { x: 150, y: -60, activity: '망치 손질' },
      night: { x: 545, y: -55, activity: '장인의 집에서 휴식' },
    },
    dialogueRootId: 'root',
    dialogueNodes: {
      root: {
        id: 'root',
        text: '쇳소리 듣기 좋은 날이군! 광맥에서 캔 철광석이나 은광석이 있으면 무기를 벼리거나 강화해 주겠네.',
        choices: [
          { label: '대장간 열기 (제작 · 강화)', action: { type: 'open_facility', facility: 'blacksmith' } },
          { label: '철광석 채집 의뢰를 받는다', action: { type: 'accept_quest', questId: 'q_gather_iron' }, affinityDelta: 5, requireQuestState: { questId: 'q_gather_iron', status: 'available' } },
          { label: '모은 철광석을 전한다', action: { type: 'turnin_quest', questId: 'q_gather_iron' }, requireQuestState: { questId: 'q_gather_iron', status: 'ready' } },
          { label: '그의 옛 검술 이야기를 듣는다', nextNodeId: 'story', affinityDelta: 10 },
        ],
      },
      story: {
        id: 'story',
        text: '흑철은 불길 속에서 쉽게 꺾이지 않는다네. 자네의 검에도 깊은 상처가 있군... 시간 나면 은광석 몇 개 구해오게.',
        choices: [{ label: '돌아가기', nextNodeId: 'root' }],
      },
    },
    personalStory: [
      { affinity: 25, title: '부러진 명검', text: '가린은 일식 전날 밤 왕의 검을 수리하다가 화상을 입은 뒤로 전설의 금속을 연구하고 있다.' },
    ],
    questIds: ['q_gather_iron', 'q_sub_enhance'],
  },
  mira_alchemy: {
    id: 'mira_alchemy',
    regionId: 'arden',
    name: '미라',
    role: '연금술사',
    facility: 'alchemy_shop',
    cloakColor: '#3b1e36',
    hairColor: '#a78bfa',
    accentColor: '#f472b6',
    schedule: {
      dawn: { x: -155, y: 160, activity: '이슬 약초 분류' },
      day: { x: -155, y: 162, activity: '진홍 물약 증류 중' },
      dusk: { x: -120, y: 155, activity: '월광화 관찰' },
      night: { x: -155, y: 168, activity: '심야 비약 실험' },
    },
    dialogueRootId: 'root',
    dialogueNodes: {
      root: {
        id: 'root',
        text: '약초 냄새가 좋죠? 동쪽 언덕의 붉은 약초와 월광화만 있다면 어떤 상처도 달랠 수 있어요.',
        choices: [
          { label: '연금술 상점 이용', action: { type: 'open_facility', facility: 'alchemy_shop' } },
          { label: '붉은 약초 채집 의뢰 수락 (일일)', action: { type: 'accept_quest', questId: 'q_daily_herbs' }, affinityDelta: 6, requireQuestState: { questId: 'q_daily_herbs', status: 'available' } },
          { label: '약초를 건네고 보상 받기', action: { type: 'turnin_quest', questId: 'q_daily_herbs' }, requireQuestState: { questId: 'q_daily_herbs', status: 'ready' } },
          { label: '닫기', action: { type: 'close' } },
        ],
      },
    },
    personalStory: [
      { affinity: 30, title: '달빛의 처방', text: '미라는 안개병에 걸린 마을 주민들을 위해 밤마다 잠들지 않고 월광화 비약을 연구한다.' },
    ],
    shopInventory: ['crimson_flask', 'mana_elixir', 'greater_blood_potion', 'blood_herb', 'moon_bloom'],
    questIds: ['q_daily_herbs'],
  },
  tobias_inn: {
    id: 'tobias_inn',
    regionId: 'arden',
    name: '토비아스',
    role: '여관 주인 · 요리사',
    facility: 'inn',
    cloakColor: '#5c2d1f',
    hairColor: '#d97706',
    accentColor: '#fde68a',
    schedule: {
      dawn: { x: 365, y: -56, activity: '아침 수프 준비' },
      day: { x: 365, y: -52, activity: '여행객 맞이' },
      dusk: { x: 365, y: -50, activity: '저녁 장작불 관리' },
      night: { x: 380, y: -54, activity: '야간 손님 접대' },
    },
    dialogueRootId: 'root',
    dialogueNodes: {
      root: {
        id: 'root',
        text: '먼 길 오시느라 고단하시죠! 따끈한 스튜와 푹신한 침대가 준비되어 있습니다. 동쪽 낚시터에서 은빛 송어를 낚아 오시면 직접 요리 법도 알려드리죠!',
        choices: [
          { label: '여관 휴식 (HP/MP 회복 · 아침으로)', action: { type: 'open_facility', facility: 'inn' } },
          { label: '송어 낚시 의뢰 수락 (반복)', action: { type: 'accept_quest', questId: 'q_repeat_fish' }, affinityDelta: 5, requireQuestState: { questId: 'q_repeat_fish', status: 'available' } },
          { label: '송어 전달 및 보상 받기', action: { type: 'turnin_quest', questId: 'q_repeat_fish' }, requireQuestState: { questId: 'q_repeat_fish', status: 'ready' } },
          { label: '마을 소문을 듣는다', nextNodeId: 'rumor', affinityDelta: 6 },
        ],
      },
      rumor: {
        id: 'rumor',
        text: '동북쪽 성벽 수풀 뒤로 이상한 바람이 새어 나온다는 소문이 있어요. 아마 오래된 비밀 통로가 아닐까요?',
        choices: [{ label: '돌아가기', nextNodeId: 'root' }],
      },
    },
    personalStory: [
      { affinity: 25, title: '은빛 송어 레시피', text: '토비아스는 아르덴의 명물 허브 송어 구이를 만든 전설의 궁정 요리사의 후손이다.' },
    ],
    questIds: ['q_repeat_fish'],
  },
  rodrik_weapon: {
    id: 'rodrik_weapon',
    regionId: 'arden',
    name: '로드릭',
    role: '무기 상인',
    facility: 'weapon_shop',
    cloakColor: '#4a1d1f',
    hairColor: '#94a3b8',
    accentColor: '#e2e8f0',
    schedule: {
      dawn: { x: -330, y: -62, activity: '검날 기름칠' },
      day: { x: -330, y: -58, activity: '무기 판매' },
      dusk: { x: -330, y: -62, activity: '진열대 정리' },
      night: { x: -535, y: -62, activity: '휴식' },
    },
    dialogueRootId: 'root',
    dialogueNodes: {
      root: {
        id: 'root',
        text: '좋은 검은 기사의 두 번째 심장이지. 새로운 병기가 필요하면 언제든 들르게.',
        choices: [
          { label: '무기 상점 열기', action: { type: 'open_facility', facility: 'weapon_shop' } },
          { label: '닫기', action: { type: 'close' } },
        ],
      },
    },
    personalStory: [],
    shopInventory: ['iron_greatsword', 'silver_claymore', 'shadow_katana', 'frost_halberd'],
  },
  clara_armor: {
    id: 'clara_armor',
    regionId: 'arden',
    name: '클라라',
    role: '방어구 상인',
    facility: 'armor_shop',
    cloakColor: '#2b3446',
    hairColor: '#f8fafc',
    accentColor: '#93c5fd',
    schedule: {
      dawn: { x: -165, y: -62, activity: '갑옷 광택 작업' },
      day: { x: -165, y: -58, activity: '방어구 판매' },
      dusk: { x: -165, y: -62, activity: '장부 확인' },
      night: { x: -510, y: -62, activity: '휴식' },
    },
    dialogueRootId: 'root',
    dialogueNodes: {
      root: {
        id: 'root',
        text: '어둠 속을 거닐려면 먼저 몸을 지켜야 해요. 투구부터 사바톤까지 모두 갖추고 있어요.',
        choices: [
          { label: '방어구 상점 열기', action: { type: 'open_facility', facility: 'armor_shop' } },
          { label: '닫기', action: { type: 'close' } },
        ],
      },
    },
    personalStory: [],
    shopInventory: ['nameless_plate', 'ranger_brigandine', 'iron_sallet', 'silver_crest_helm', 'sabatons'],
  },
  finn_item: {
    id: 'finn_item',
    regionId: 'arden',
    name: '핀',
    role: '잡화 상인',
    facility: 'item_shop',
    cloakColor: '#2d3f33',
    hairColor: '#d97706',
    accentColor: '#86efac',
    schedule: {
      dawn: { x: -320, y: 162, activity: '물건 하역' },
      day: { x: -320, y: 164, activity: '잡화 및 재료 거래' },
      dusk: { x: -320, y: 162, activity: '재고 정리' },
      night: { x: -320, y: 166, activity: '등불 아래 계산' },
    },
    dialogueRootId: 'root',
    dialogueNodes: {
      root: {
        id: 'root',
        text: '낚시한 물고기나 채집한 약초, 광석까지 전부 제값에 매입합니다! 필요한 여행품이 있나요?',
        choices: [
          { label: '잡화 상점 열기 (구매 · 판매)', action: { type: 'open_facility', facility: 'item_shop' } },
          { label: '닫기', action: { type: 'close' } },
        ],
      },
    },
    personalStory: [],
    shopInventory: ['crimson_flask', 'mana_elixir', 'grilled_trout', 'shadow_stew', 'iron_ore', 'oak_wood'],
  },
  owen_storage: {
    id: 'owen_storage',
    regionId: 'arden',
    name: '오웬',
    role: '왕립 창고지기',
    facility: 'storage',
    cloakColor: '#373e48',
    hairColor: '#cbd5e1',
    accentColor: '#94a3b8',
    schedule: {
      dawn: { x: 60, y: 175, activity: '보관함 자물쇠 점검' },
      day: { x: 60, y: 176, activity: '장비 및 재료 보관' },
      dusk: { x: 60, y: 175, activity: '목록 기록' },
      night: { x: 60, y: 178, activity: '야간 보초' },
    },
    dialogueRootId: 'root',
    dialogueNodes: {
      root: {
        id: 'root',
        text: '무거운 재료나 아끼는 유물은 제게 맡기세요. 아르덴 어느 곳에 있든 안전하게 보관해 드립니다.',
        choices: [
          { label: '창고 열기 (보관 · 인출)', action: { type: 'open_facility', facility: 'storage' } },
          { label: '닫기', action: { type: 'close' } },
        ],
      },
    },
    personalStory: [],
  },
  lyra_eldrion: {
    id: 'lyra_eldrion',
    regionId: 'eldrion',
    name: '라이라',
    role: '엘드리온 숲지기',
    facility: 'guild',
    cloakColor: '#1e4232',
    hairColor: '#e0f2fe',
    accentColor: '#4ade80',
    schedule: {
      dawn: { x: 240, y: -62, activity: '숲의 바람 청취' },
      day: { x: 240, y: -60, activity: '순찰 기록' },
      dusk: { x: 220, y: -60, activity: '월광 제단 점등' },
      night: { x: 40, y: -62, activity: '은잎 쉼터 휴식' },
    },
    dialogueRootId: 'root',
    dialogueNodes: {
      root: {
        id: 'root',
        text: '은빛 숲에 오신 것을 환영해요. 가라앉은 숲 미궁의 두 석비를 울리면 달의 프리즘이 모습을 드러낼 거예요.',
        choices: [
          { label: '엘드리온 탐험 퀘스트 수락', action: { type: 'accept_quest', questId: 'q_explore_eldrion' }, affinityDelta: 10, requireQuestState: { questId: 'q_explore_eldrion', status: 'available' } },
          { label: '닫기', action: { type: 'close' } },
        ],
      },
    },
    personalStory: [{ affinity: 20, title: '달빛의 서약', text: '라이라는 일식 이후 멈춰버린 숲의 시간을 되돌리려 한다.' }],
    questIds: ['q_explore_eldrion'],
  },
  torin_frost: {
    id: 'torin_frost',
    regionId: 'frostheim',
    name: '토린',
    role: '서리 대장장이',
    facility: 'blacksmith',
    cloakColor: '#274059',
    hairColor: '#f1f5f9',
    accentColor: '#7dd3fc',
    schedule: {
      dawn: { x: -120, y: -58, activity: '은광석 분류' },
      day: { x: -120, y: -56, activity: '빙결 장비 단조' },
      dusk: { x: 90, y: -56, activity: '온천 여관 휴식' },
      night: { x: 90, y: -58, activity: '술잔 기울이기' },
    },
    dialogueRootId: 'root',
    dialogueNodes: {
      root: {
        id: 'root',
        text: '혹한의 쇠는 불보다 단단하지! 여기 대장간도 언제든 써도 좋네.',
        choices: [
          { label: '대장간 열기', action: { type: 'open_facility', facility: 'blacksmith' } },
          { label: '닫기', action: { type: 'close' } },
        ],
      },
    },
    personalStory: [],
  },
};

export const QUESTS: Record<string, QuestDef> = {
  // 1. MAIN QUEST
  q_main_crypt: {
    id: 'q_main_crypt',
    regionId: 'arden',
    type: 'main',
    title: '잊힌 기사단의 인장',
    description: '아르덴 북쪽의 아르덴 지하 묘실을 조사하고 2개의 룬 스위치를 작동시켜 봉인된 성유물을 회수하라.',
    giverNpcId: 'elena_guild',
    recommendedLevel: 1,
    objectives: [
      { id: 'obj_crypt_enter', kind: 'dungeon', targetId: 'arden_crypt', label: '아르덴 지하 묘실 클리어', required: 1 },
      { id: 'obj_seal', kind: 'relic', targetId: 'relic_arden_seal', label: '아르덴의 깨진 인장 획득', required: 1 },
    ],
    rewards: {
      gold: 300,
      xp: 220,
      items: [{ itemId: 'silver_claymore', qty: 1 }],
      affinity: { npcId: 'elena_guild', amount: 20 },
      unlockRegion: 'necropolis',
    },
  },
  q_main_draconia: {
    id: 'q_main_draconia',
    regionId: 'draconia',
    type: 'main',
    title: '잿불과 개기일식',
    description: '엘드리온과 프로스트하임의 단서를 모아 드라코니아와 에클립스로 향하는 길을 열어라.',
    recommendedLevel: 4,
    objectives: [
      { id: 'obj_visit_drac', kind: 'visit', targetId: 'draconia', label: '드라코니아 지역 방문', required: 1 },
      { id: 'obj_visit_sol', kind: 'visit', targetId: 'solaris', label: '솔라리스 지역 방문', required: 1 },
    ],
    rewards: {
      gold: 520,
      xp: 380,
      items: [{ itemId: 'eclipse_amulet', qty: 1 }],
      unlockRegion: 'eclipse',
    },
  },

  // 2. SUB QUEST
  q_sub_enhance: {
    id: 'q_sub_enhance',
    regionId: 'arden',
    type: 'sub',
    title: '장인의 담금질',
    description: '대장장이 가린을 찾아가 아무 장비나 1회 강화하고 1개의 장비를 직접 제작해 보라.',
    giverNpcId: 'garin_smith',
    recommendedLevel: 1,
    objectives: [
      { id: 'obj_craft_1', kind: 'craft', targetId: 'any', label: '장비·물약·요리 제작', required: 1 },
      { id: 'obj_enh_1', kind: 'enhance', targetId: 'any', label: '장비 강화 수행', required: 1 },
    ],
    rewards: {
      gold: 180,
      xp: 120,
      items: [{ itemId: 'silver_ore', qty: 3 }],
      affinity: { npcId: 'garin_smith', amount: 15 },
    },
  },

  // 3. DAILY QUEST
  q_daily_herbs: {
    id: 'q_daily_herbs',
    regionId: 'arden',
    type: 'daily',
    title: '[일일] 붉은 약초 조달',
    description: '아르덴 동남쪽 약초 군락에서 붉은 약초를 3개 채집해 미라에게 전달하라.',
    giverNpcId: 'mira_alchemy',
    recommendedLevel: 1,
    repeatable: true,
    objectives: [
      { id: 'obj_herb', kind: 'gather', targetId: 'blood_herb', label: '붉은 약초 채집', required: 3 },
    ],
    rewards: {
      gold: 95,
      xp: 75,
      items: [{ itemId: 'crimson_flask', qty: 2 }],
      affinity: { npcId: 'mira_alchemy', amount: 10 },
    },
  },

  // 4. REPEATABLE QUEST
  q_repeat_fish: {
    id: 'q_repeat_fish',
    regionId: 'arden',
    type: 'repeatable',
    title: '[반복] 은빛 송어 납품',
    description: '동쪽 아르덴 낚시터에서 은빛 송어를 2마리 낚아 토비아스에게 전달하라.',
    giverNpcId: 'tobias_inn',
    recommendedLevel: 1,
    repeatable: true,
    objectives: [
      { id: 'obj_fish', kind: 'fish', targetId: 'river_trout', label: '은빛 송어 낚시', required: 2 },
    ],
    rewards: {
      gold: 110,
      xp: 80,
      items: [{ itemId: 'grilled_trout', qty: 2 }],
      affinity: { npcId: 'tobias_inn', amount: 10 },
    },
  },

  // 5. EXPLORE QUEST
  q_explore_eldrion: {
    id: 'q_explore_eldrion',
    regionId: 'eldrion',
    type: 'explore',
    title: '여덟 지역의 발자취',
    description: '아르덴 밖의 새로운 지역 엘드리온과 프로스트하임을 직접 답사하라.',
    giverNpcId: 'lyra_eldrion',
    recommendedLevel: 2,
    objectives: [
      { id: 'obj_v_eld', kind: 'visit', targetId: 'eldrion', label: '엘드리온 방문', required: 1 },
      { id: 'obj_v_frost', kind: 'visit', targetId: 'frostheim', label: '프로스트하임 방문', required: 1 },
    ],
    rewards: {
      gold: 260,
      xp: 180,
      unlockRegion: 'draconia',
    },
  },

  // 6. GATHER QUEST
  q_gather_iron: {
    id: 'q_gather_iron',
    regionId: 'arden',
    type: 'gather',
    title: '북서쪽 철광맥 채굴',
    description: '아르덴 북서쪽 절벽의 광맥에서 철광석을 3개 채굴해 대장간 가린에게 전하라.',
    giverNpcId: 'garin_smith',
    recommendedLevel: 1,
    objectives: [
      { id: 'obj_iron', kind: 'gather', targetId: 'iron_ore', label: '철광석 채굴', required: 3 },
    ],
    rewards: {
      gold: 140,
      xp: 100,
      items: [{ itemId: 'oak_wood', qty: 3 }],
      affinity: { npcId: 'garin_smith', amount: 12 },
    },
  },

  // 7. SECRET QUEST
  q_secret_locket: {
    id: 'q_secret_locket',
    regionId: 'arden',
    type: 'secret',
    title: '[비밀] 성벽 너머의 목걸이',
    description: '아르덴 동북쪽 비밀 통로 근처에 숨겨진 상자에서 낡은 은 목걸이를 찾아 엘레나에게 돌려주라.',
    giverNpcId: 'elena_guild',
    recommendedLevel: 2,
    hiddenUntilDiscovered: true,
    objectives: [
      { id: 'obj_locket', kind: 'gather', targetId: 'lost_locket', label: '낡은 은 목걸이 발견', required: 1 },
    ],
    rewards: {
      gold: 280,
      xp: 200,
      items: [{ itemId: 'crimson_ring', qty: 1 }],
      affinity: { npcId: 'elena_guild', amount: 25 },
    },
  },

  // 8. GUILD CONTRACT
  q_guild_wolves: {
    id: 'q_guild_wolves',
    regionId: 'arden',
    type: 'guild',
    title: '[길드 의뢰] 외곽 몬스터 토벌',
    description: '아르덴 외곽을 배회하는 잿빛 위습과 그림자 늑대를 총 3체 처치하라.',
    giverNpcId: 'elena_guild',
    recommendedLevel: 1,
    repeatable: true,
    objectives: [
      { id: 'obj_kill3', kind: 'kill', targetId: 'any', label: '몬스터 처치', required: 3 },
    ],
    rewards: {
      gold: 190,
      xp: 140,
      items: [{ itemId: 'greater_blood_potion', qty: 1 }],
      affinity: { npcId: 'elena_guild', amount: 8 },
    },
  },
};

export const QUEST_TYPE_LABEL: Record<string, string> = {
  main: '메인',
  sub: '서브',
  daily: '일일',
  repeatable: '반복',
  explore: '탐험',
  gather: '수집',
  secret: '비밀',
  guild: '길드',
};

export const QUEST_TYPE_COLOR: Record<string, string> = {
  main: '#fbbf24',
  sub: '#60a5fa',
  daily: '#4ade80',
  repeatable: '#94a3b8',
  explore: '#2dd4bf',
  gather: '#f97316',
  secret: '#c084fc',
  guild: '#f87171',
};
