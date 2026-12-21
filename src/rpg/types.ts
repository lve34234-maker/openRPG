/**
 * PROJECT ECLIPSE — Core RPG Type Definitions
 * Covers 8 regions, towns/facilities, NPCs with schedules & affinity,
 * 8 quest categories, living skills (mining/logging/fishing/herbalism/
 * cooking/alchemy/smithing/enhancement), dungeons with puzzles, economy,
 * classes, skill tree, achievements, codex, and save state.
 */

export type RegionId =
  | 'arden'
  | 'eldrion'
  | 'frostheim'
  | 'draconia'
  | 'necropolis'
  | 'abyss'
  | 'solaris'
  | 'eclipse';

export type TimeOfDay = 'dawn' | 'day' | 'dusk' | 'night';

export type FacilityType =
  | 'weapon_shop'
  | 'armor_shop'
  | 'item_shop'
  | 'inn'
  | 'blacksmith'
  | 'alchemy_shop'
  | 'guild'
  | 'storage'
  | 'house';

export type QuestType =
  | 'main'
  | 'sub'
  | 'daily'
  | 'repeatable'
  | 'explore'
  | 'gather'
  | 'secret'
  | 'guild';

export type ItemCategory =
  | 'weapon'
  | 'armor'
  | 'accessory'
  | 'consumable'
  | 'material'
  | 'fish'
  | 'herb'
  | 'food'
  | 'relic'
  | 'quest';

export type ItemRarity = 'common' | 'uncommon' | 'rare' | 'epic' | 'legendary';

export type EquipSlot = 'weapon' | 'armor' | 'helm' | 'boots' | 'ring' | 'amulet';

export type PlayerClassId = 'eclipse_knight' | 'shadow_blade' | 'blood_alchemist' | 'runic_warden';

export interface StatBlock {
  str: number;
  vit: number;
  dex: number;
  int: number;
  luk: number;
}

export interface DerivedStats {
  maxHp: number;
  maxMp: number;
  maxStamina: number;
  atk: number;
  def: number;
  magic: number;
  critChance: number;
  moveSpeedMult: number;
}

export interface ItemDef {
  id: string;
  name: string;
  nameEn: string;
  category: ItemCategory;
  rarity: ItemRarity;
  price: number;
  description: string;
  iconColor: string;
  iconAccent: string;
  equipSlot?: EquipSlot;
  weaponStyle?: 'greatsword' | 'blade' | 'halberd' | 'staff' | 'axe' | 'pickaxe' | 'shovel';
  bonusStats?: Partial<StatBlock> & { atk?: number; def?: number; hp?: number; mp?: number };
  healHp?: number;
  healMp?: number;
  healStamina?: number;
  buffText?: string;
}

export interface InventoryItem {
  itemId: string;
  qty: number;
  enhanceLevel?: number;
}

export type RecipeCategory = 'smithing' | 'cooking' | 'alchemy';

export interface RecipeDef {
  id: string;
  category: RecipeCategory;
  resultItemId: string;
  resultQty: number;
  goldCost: number;
  ingredients: Array<{ itemId: string; qty: number }>;
  requiredLevel: number;
  description: string;
}

export interface DialogueChoice {
  label: string;
  nextNodeId?: string;
  affinityDelta?: number;
  action?:
    | { type: 'open_facility'; facility: FacilityType }
    | { type: 'accept_quest'; questId: string }
    | { type: 'turnin_quest'; questId: string }
    | { type: 'close' };
  requireQuestState?: { questId: string; status: 'available' | 'active' | 'ready' | 'completed' };
  requireAffinity?: number;
}

export interface DialogueNode {
  id: string;
  text: string;
  choices: DialogueChoice[];
}

export interface NpcScheduleSlot {
  x: number;
  y: number;
  activity: string;
}

export interface NpcDef {
  id: string;
  regionId: RegionId;
  name: string;
  role: string;
  facility?: FacilityType;
  cloakColor: string;
  hairColor: string;
  accentColor: string;
  schedule: Record<TimeOfDay, NpcScheduleSlot>;
  dialogueRootId: string;
  dialogueNodes: Record<string, DialogueNode>;
  personalStory: Array<{ affinity: number; title: string; text: string }>;
  questIds?: string[];
  shopInventory?: string[];
}

export interface QuestObjective {
  id: string;
  kind: 'talk' | 'kill' | 'gather' | 'visit' | 'craft' | 'enhance' | 'dungeon' | 'relic' | 'fish' | 'cook';
  targetId: string;
  label: string;
  required: number;
}

export interface QuestDef {
  id: string;
  regionId: RegionId;
  type: QuestType;
  title: string;
  description: string;
  giverNpcId?: string;
  objectives: QuestObjective[];
  rewards: {
    gold: number;
    xp: number;
    items?: Array<{ itemId: string; qty: number }>;
    affinity?: { npcId: string; amount: number };
    unlockRegion?: RegionId;
  };
  repeatable?: boolean;
  hiddenUntilDiscovered?: boolean;
  recommendedLevel: number;
}

export interface BuildingDef {
  id: string;
  regionId: RegionId;
  name: string;
  facility: FacilityType;
  x: number;
  y: number;
  w: number;
  h: number;
  roofColor: string;
  wallColor: string;
  trimColor: string;
}

export type GatherNodeKind = 'ore' | 'tree' | 'herb' | 'fish';

export interface GatherNodeDef {
  id: string;
  kind: GatherNodeKind;
  name: string;
  x: number;
  y: number;
  itemId: string;
  qtyMin: number;
  qtyMax: number;
  respawnSec: number;
  xpReward: number;
}

export interface ChestDef {
  id: string;
  x: number;
  y: number;
  name: string;
  hidden?: boolean;
  gold: number;
  items: Array<{ itemId: string; qty: number }>;
  relicId?: string;
}

export interface MonsterSpawnDef {
  id: string;
  monsterId: string;
  name: string;
  x: number;
  y: number;
  maxHp: number;
  atk: number;
  xp: number;
  gold: number;
  tier: 'normal' | 'elite' | 'boss';
  bodyColor: string;
  accentColor: string;
  drops: Array<{ itemId: string; chance: number; qty: number }>;
}

export interface PortalDef {
  id: string;
  x: number;
  y: number;
  label: string;
  targetType: 'region' | 'dungeon' | 'exit_dungeon';
  targetId: string;
  hidden?: boolean;
  secretHint?: string;
}

export interface DungeonPuzzleSwitch {
  id: string;
  x: number;
  y: number;
  label: string;
}

export interface DungeonDef {
  id: string;
  regionId: RegionId;
  name: string;
  kind: 'normal' | 'ancient_ruin' | 'labyrinth' | 'boss' | 'hidden';
  recommendedLevel: number;
  description: string;
  floorColor: string;
  wallColor: string;
  accentColor: string;
  switches: DungeonPuzzleSwitch[];
  chests: ChestDef[];
  monsters: MonsterSpawnDef[];
  width: number;
  height: number;
  spawnX: number;
  spawnY: number;
  rewardRelicId?: string;
}

export type LandmarkKind =
  | 'windmill'
  | 'bandit_tent'
  | 'campfire'
  | 'watchtower'
  | 'ruined_chapel'
  | 'village_gate'
  | 'shrine'
  | 'pillar'
  | 'barricade'
  | 'hay_bale'
  | 'signpost'
  | 'boulder'
  | 'fence'
  | 'bridge'
  | 'tree'
  | 'waygate_temple'
  | 'snow_pine'
  | 'elven_tree'
  | 'obsidian_spire';

export interface LandmarkDef {
  id: string;
  kind: LandmarkKind;
  x: number;
  y: number;
  variant?: number;
  color?: string;
}

export interface SubZoneDef {
  id: string;
  name: string;
  x: number;
  y: number;
  radius: number;
}

export interface RegionDef {
  id: RegionId;
  name: string;
  nameEn: string;
  theme: 'sanctuary' | 'forest' | 'frost' | 'volcanic' | 'necropolis' | 'abyss' | 'solaris' | 'eclipse';
  description: string;
  recommendedLevel: number;
  unlockRequirement?: string;
  defaultUnlocked: boolean;
  mapX: number; // percentage 0..100 for interactive world map
  mapY: number;
  groundBase: string;
  groundAlt: string;
  groundAccent: string;
  waterColor: string;
  foliageColor: string;
  ambientNightTint: string;
  width: number;
  height: number;
  spawnX: number;
  spawnY: number;
  buildings: BuildingDef[];
  gatherNodes: GatherNodeDef[];
  chests: ChestDef[];
  monsters: MonsterSpawnDef[];
  portals: PortalDef[];
  dungeonId: string;
  /** Decorative water pond rectangles for fishing piers */
  waterPonds: Array<{ x: number; y: number; w: number; h: number }>;
  /** Road spline anchors (simple segments connecting town center & exits) */
  roads: Array<{ x: number; y: number; w: number; h: number }>;
  /** Rich open-world landmarks: windmills, bandit camps, ruins, bridges, campfires, gates */
  landmarks?: LandmarkDef[];
  /** Named sub-zones shown dynamically in HUD as player traverses the vast plains */
  zones?: SubZoneDef[];
}

export interface SkillNodeDef {
  id: string;
  classId: PlayerClassId | 'common';
  name: string;
  description: string;
  cost: number;
  maxRank: number;
  bonusText: string;
  requiresId?: string;
}

export interface AchievementDef {
  id: string;
  title: string;
  description: string;
  rewardGold: number;
  rewardXp: number;
  checkKey:
    | 'kills'
    | 'fish'
    | 'gather'
    | 'quests'
    | 'craft'
    | 'enhance'
    | 'regions'
    | 'dungeons'
    | 'relics'
    | 'affinity'
    | 'gold'
    | 'level';
  target: number;
}

export interface QuestProgress {
  status: 'active' | 'ready' | 'completed';
  counts: Record<string, number>;
}

export interface RpgSaveData {
  version: number;
  regionId: RegionId;
  dungeonId: string | null;
  playerX: number;
  playerY: number;
  day: number;
  minuteOfDay: number; // 0..1439
  level: number;
  xp: number;
  gold: number;
  statPoints: number;
  skillPoints: number;
  playerClass: PlayerClassId;
  baseStats: StatBlock;
  hp: number;
  mp: number;
  stamina: number;
  inventory: InventoryItem[];
  storage: InventoryItem[];
  equipment: Partial<Record<EquipSlot, InventoryItem>>;
  unlockedRegions: RegionId[];
  visitedRegions: RegionId[];
  clearedDungeons: string[];
  openedChests: string[];
  activatedSwitches: string[];
  discoveredRelics: string[];
  discoveredMonsters: string[];
  npcAffinity: Record<string, number>;
  talkedNpcs: string[];
  quests: Record<string, QuestProgress>;
  trackedQuestId: string | null;
  unlockedSkills: Record<string, number>;
  achievements: string[];
  counters: {
    kills: number;
    fish: number;
    gather: number;
    quests: number;
    craft: number;
    enhance: number;
    relics: number;
    cook: number;
  };
}

export type RpgMenuTab =
  | 'character'
  | 'inventory'
  | 'equipment'
  | 'skills'
  | 'quests'
  | 'worldmap'
  | 'codex'
  | 'crafting'
  | 'achievements'
  | 'settings';
