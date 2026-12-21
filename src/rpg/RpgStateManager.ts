/**
 * PROJECT ECLIPSE — Authoritative RPG State Manager & localStorage Persistence
 * Connects exploration, NPC affinity/dialogue, 8 quest categories, living skills
 * (mining/logging/fishing/herbalism/cooking/alchemy/smithing/enhancement),
 * shops, storage, inn rest, dungeons/puzzles, economy, leveling, skill tree,
 * codex, and achievements.
 */

import { ACHIEVEMENTS, CLASSES, SKILL_TREE } from './data/codexAndSkills.ts';
import { ITEMS, RECIPES } from './data/itemsAndRecipes.ts';
import { NPCS, QUESTS } from './data/npcsAndQuests.ts';
import { DUNGEONS, REGIONS, REGION_ORDER } from './data/worldData.ts';
import {
  DerivedStats,
  DungeonDef,
  EquipSlot,
  InventoryItem,
  PlayerClassId,
  QuestDef,
  RegionDef,
  RegionId,
  RpgSaveData,
  StatBlock,
  TimeOfDay,
} from './types.ts';

const SAVE_KEY = 'eclipse_rpg_save_v1';

export function createInitialSave(): RpgSaveData {
  return {
    version: 1,
    regionId: 'arden',
    dungeonId: null,
    playerX: 0,
    playerY: 95,
    day: 1,
    minuteOfDay: 540, // 09:00 AM
    level: 1,
    xp: 0,
    gold: 260,
    statPoints: 2,
    skillPoints: 2,
    playerClass: 'eclipse_knight',
    baseStats: { str: 8, vit: 8, dex: 6, int: 5, luk: 5 },
    hp: 190,
    mp: 85,
    stamina: 100,
    inventory: [
      { itemId: 'crimson_flask', qty: 4 },
      { itemId: 'mana_elixir', qty: 2 },
      { itemId: 'grilled_trout', qty: 2 },
      { itemId: 'iron_ore', qty: 3 },
      { itemId: 'oak_wood', qty: 2 },
      { itemId: 'blood_herb', qty: 2 },
    ],
    storage: [
      { itemId: 'silver_ore', qty: 2 },
      { itemId: 'crimson_flask', qty: 2 },
    ],
    equipment: {
      weapon: { itemId: 'iron_greatsword', qty: 1, enhanceLevel: 0 },
      armor: { itemId: 'nameless_plate', qty: 1, enhanceLevel: 0 },
      helm: { itemId: 'iron_sallet', qty: 1, enhanceLevel: 0 },
      boots: { itemId: 'sabatons', qty: 1, enhanceLevel: 0 },
    },
    unlockedRegions: REGION_ORDER.filter((r) => REGIONS[r].defaultUnlocked),
    visitedRegions: ['arden'],
    clearedDungeons: [],
    openedChests: [],
    activatedSwitches: [],
    discoveredRelics: [],
    discoveredMonsters: [],
    npcAffinity: {
      elena_guild: 12,
      garin_smith: 8,
      mira_alchemy: 10,
      tobias_inn: 10,
    },
    talkedNpcs: [],
    quests: {
      q_main_crypt: { status: 'active', counts: {} },
      q_gather_iron: { status: 'active', counts: {} },
      q_daily_herbs: { status: 'active', counts: {} },
      q_repeat_fish: { status: 'active', counts: {} },
    },
    trackedQuestId: 'q_main_crypt',
    unlockedSkills: {},
    achievements: [],
    counters: {
      kills: 0,
      fish: 0,
      gather: 0,
      quests: 0,
      craft: 0,
      enhance: 0,
      relics: 0,
      cook: 0,
    },
  };
}

export class RpgStateManager {
  data: RpgSaveData;
  onToast?: (msg: string, tone?: 'info' | 'gold' | 'crimson' | 'good') => void;
  onChange?: () => void;

  constructor() {
    this.data = this.loadFromStorage() ?? createInitialSave();
  }

  private notify(): void {
    this.onChange?.();
  }

  private toast(msg: string, tone: 'info' | 'gold' | 'crimson' | 'good' = 'info'): void {
    this.onToast?.(msg, tone);
  }

  get currentRegion(): RegionDef {
    return REGIONS[this.data.regionId];
  }

  get currentDungeon(): DungeonDef | null {
    return this.data.dungeonId ? DUNGEONS[this.data.dungeonId] ?? null : null;
  }

  get timeOfDay(): TimeOfDay {
    const h = Math.floor(this.data.minuteOfDay / 60);
    if (h >= 5 && h < 8) return 'dawn';
    if (h >= 8 && h < 17) return 'day';
    if (h >= 17 && h < 20) return 'dusk';
    return 'night';
  }

  get formattedClock(): string {
    const h = Math.floor(this.data.minuteOfDay / 60) % 24;
    const m = Math.floor(this.data.minuteOfDay % 60);
    return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
  }

  get xpForNextLevel(): number {
    return 100 + (this.data.level - 1) * 85;
  }

  advanceClock(gameMinutes: number): void {
    this.data.minuteOfDay += gameMinutes;
    while (this.data.minuteOfDay >= 1440) {
      this.data.minuteOfDay -= 1440;
      this.data.day++;
      // Refresh daily quests automatically on new dawn
      for (const qId of Object.keys(QUESTS)) {
        if (QUESTS[qId].type === 'daily' && this.data.quests[qId]?.status === 'completed') {
          delete this.data.quests[qId];
        }
      }
      this.toast(`Day ${this.data.day} · 새로운 아침이 밝았습니다`, 'gold');
    }
  }

  saveToStorage(): void {
    try {
      localStorage.setItem(SAVE_KEY, JSON.stringify(this.data));
      this.toast('게임이 저장되었습니다', 'good');
    } catch {
      this.toast('저장 공간이 부족합니다', 'crimson');
    }
  }

  loadFromStorage(): RpgSaveData | null {
    try {
      const raw = localStorage.getItem(SAVE_KEY);
      if (!raw) return null;
      const parsed = JSON.parse(raw) as RpgSaveData;
      if (parsed && parsed.version === 1) return parsed;
      return null;
    } catch {
      return null;
    }
  }

  reloadSave(): boolean {
    const loaded = this.loadFromStorage();
    if (!loaded) {
      this.toast('저장된 데이터가 없습니다', 'crimson');
      return false;
    }
    this.data = loaded;
    this.toast('저장 데이터를 불러왔습니다', 'good');
    this.notify();
    return true;
  }

  applyCloudSave(save: RpgSaveData): void {
    this.data = save;
    try {
      localStorage.setItem(SAVE_KEY, JSON.stringify(this.data));
    } catch {
      // ignore local cache quota errors
    }
    this.notify();
  }

  resetAll(): void {
    localStorage.removeItem(SAVE_KEY);
    this.data = createInitialSave();
    this.toast('새 모험을 시작했습니다', 'gold');
    this.notify();
  }

  getTotalStats(): { stats: StatBlock; derived: DerivedStats } {
    const cls = CLASSES[this.data.playerClass];
    const stats: StatBlock = {
      str: this.data.baseStats.str + cls.bonus.str,
      vit: this.data.baseStats.vit + cls.bonus.vit,
      dex: this.data.baseStats.dex + cls.bonus.dex,
      int: this.data.baseStats.int + cls.bonus.int,
      luk: this.data.baseStats.luk + cls.bonus.luk,
    };
    let bonusAtk = 0;
    let bonusDef = 0;
    let bonusHp = 0;
    let bonusMp = 0;
    let bonusStam = 0;
    let speedPct = 0;
    let bonusCrit = 0;

    for (const slot of Object.values(this.data.equipment)) {
      if (!slot) continue;
      const def = ITEMS[slot.itemId];
      if (!def?.bonusStats) continue;
      const enh = slot.enhanceLevel ?? 0;
      stats.str += def.bonusStats.str ?? 0;
      stats.vit += def.bonusStats.vit ?? 0;
      stats.dex += def.bonusStats.dex ?? 0;
      stats.int += def.bonusStats.int ?? 0;
      stats.luk += def.bonusStats.luk ?? 0;
      bonusAtk += (def.bonusStats.atk ?? 0) + (def.equipSlot === 'weapon' ? enh * 4 : 0);
      bonusDef += (def.bonusStats.def ?? 0) + (def.equipSlot !== 'weapon' && def.equipSlot ? enh * 2 : 0);
      bonusHp += def.bonusStats.hp ?? 0;
      bonusMp += def.bonusStats.mp ?? 0;
    }

    // Skill tree bonuses
    const skills = this.data.unlockedSkills;
    bonusHp += (skills['iron_vitality'] ?? 0) * 25 + (skills['aegis_stance'] ?? 0) * 20;
    bonusAtk += (skills['keen_edge'] ?? 0) * 5 + (skills['eclipse_cleave'] ?? 0) * 7;
    bonusDef += (skills['aegis_stance'] ?? 0) * 5;
    bonusStam += (skills['traveler_stride'] ?? 0) * 15;
    speedPct += (skills['traveler_stride'] ?? 0) * 6;
    stats.luk += (skills['artisan_hands'] ?? 0) * 3;
    stats.str += (skills['eclipse_cleave'] ?? 0) * 3;
    stats.dex += (skills['phantom_step'] ?? 0) * 3;
    bonusCrit += (skills['phantom_step'] ?? 0) * 4;
    stats.int += (skills['crimson_surge'] ?? 0) * 4;
    bonusMp += (skills['crimson_surge'] ?? 0) * 20;
    const rune = (skills['rune_mastery'] ?? 0) * 2;
    stats.str += rune;
    stats.vit += rune;
    stats.dex += rune;
    stats.int += rune;
    stats.luk += rune;

    // Class passives
    let maxHp = Math.round(90 + this.data.level * 18 + stats.vit * 9 + bonusHp);
    let maxMp = Math.round(45 + this.data.level * 6 + stats.int * 6 + bonusMp);
    const maxStamina = Math.round(90 + stats.dex * 3 + bonusStam);
    let atk = Math.round(8 + stats.str * 2.2 + bonusAtk);
    let def = Math.round(4 + stats.vit * 1.1 + bonusDef);

    if (this.data.playerClass === 'eclipse_knight') {
      maxHp = Math.round(maxHp * 1.15);
      def += 4;
    } else if (this.data.playerClass === 'shadow_blade') {
      speedPct += 12;
      bonusCrit += 8;
    } else if (this.data.playerClass === 'blood_alchemist') {
      maxMp = Math.round(maxMp * 1.25);
    } else if (this.data.playerClass === 'runic_warden') {
      atk += 5;
      def += 5;
    }

    return {
      stats,
      derived: {
        maxHp,
        maxMp,
        maxStamina,
        atk,
        def,
        magic: Math.round(10 + stats.int * 3),
        critChance: Math.min(60, 6 + stats.luk * 0.8 + bonusCrit),
        moveSpeedMult: 1 + speedPct / 100,
      },
    };
  }

  addXp(amount: number): void {
    const mult = this.data.playerClass === 'runic_warden' ? 1.15 : 1;
    this.data.xp += Math.round(amount * mult);
    while (this.data.xp >= this.xpForNextLevel) {
      this.data.xp -= this.xpForNextLevel;
      this.data.level++;
      this.data.statPoints += 3;
      this.data.skillPoints += 1;
      const { derived } = this.getTotalStats();
      this.data.hp = derived.maxHp;
      this.data.mp = derived.maxMp;
      this.data.stamina = derived.maxStamina;
      this.toast(`레벨 업! Lv.${this.data.level} (능력치 +3, 스킬 포인트 +1)`, 'gold');
      if (this.data.level >= 3 && !this.data.unlockedRegions.includes('draconia')) {
        this.unlockRegion('draconia');
      }
      this.checkAchievements();
    }
  }

  addGold(amount: number): void {
    this.data.gold = Math.max(0, this.data.gold + amount);
    this.checkAchievements();
  }

  addItem(itemId: string, qty = 1, enhanceLevel = 0): void {
    const def = ITEMS[itemId];
    if (!def) return;
    if (def.equipSlot) {
      this.data.inventory.push({ itemId, qty: 1, enhanceLevel });
    } else {
      const existing = this.data.inventory.find((i) => i.itemId === itemId);
      if (existing) existing.qty += qty;
      else this.data.inventory.push({ itemId, qty });
    }
    if (def.category === 'relic' && !this.data.discoveredRelics.includes(itemId)) {
      this.data.discoveredRelics.push(itemId);
      this.data.counters.relics++;
      this.recordQuestEvent('relic', itemId, 1);
      if (this.data.discoveredRelics.length >= 2 && !this.data.unlockedRegions.includes('eclipse')) {
        this.unlockRegion('eclipse');
      }
    }
    this.checkAchievements();
  }

  removeItem(itemId: string, qty = 1): boolean {
    const idx = this.data.inventory.findIndex((i) => i.itemId === itemId);
    if (idx === -1) return false;
    const item = this.data.inventory[idx];
    if (item.qty < qty) return false;
    item.qty -= qty;
    if (item.qty <= 0) this.data.inventory.splice(idx, 1);
    return true;
  }

  getItemQty(itemId: string): number {
    return this.data.inventory.filter((i) => i.itemId === itemId).reduce((a, b) => a + b.qty, 0);
  }

  useItem(invIndex: number): boolean {
    const item = this.data.inventory[invIndex];
    if (!item) return false;
    const def = ITEMS[item.itemId];
    if (!def) return false;

    if (def.equipSlot) {
      return this.equipItem(invIndex);
    }

    if (def.healHp || def.healMp || def.healStamina) {
      const { derived } = this.getTotalStats();
      const mult = this.data.playerClass === 'blood_alchemist' ? 1.2 : 1;
      if (def.healHp) this.data.hp = Math.min(derived.maxHp, this.data.hp + Math.round(def.healHp * mult));
      if (def.healMp) this.data.mp = Math.min(derived.maxMp, this.data.mp + Math.round(def.healMp * mult));
      if (def.healStamina) this.data.stamina = Math.min(derived.maxStamina, this.data.stamina + def.healStamina);
      item.qty--;
      if (item.qty <= 0) this.data.inventory.splice(invIndex, 1);
      this.toast(`${def.name} 사용`, 'good');
      this.notify();
      return true;
    }
    return false;
  }

  equipItem(invIndex: number): boolean {
    const item = this.data.inventory[invIndex];
    if (!item) return false;
    const def = ITEMS[item.itemId];
    if (!def?.equipSlot) return false;
    const slot = def.equipSlot as EquipSlot;
    const prev = this.data.equipment[slot];
    this.data.equipment[slot] = item;
    this.data.inventory.splice(invIndex, 1);
    if (prev) this.data.inventory.push(prev);
    this.toast(`${def.name} 장착`, 'info');
    this.notify();
    return true;
  }

  unequipSlot(slot: EquipSlot): void {
    const prev = this.data.equipment[slot];
    if (!prev) return;
    delete this.data.equipment[slot];
    this.data.inventory.push(prev);
    this.notify();
  }

  allocateStat(stat: keyof StatBlock): void {
    if (this.data.statPoints <= 0) return;
    this.data.statPoints--;
    this.data.baseStats[stat]++;
    this.notify();
  }

  changeClass(classId: PlayerClassId): void {
    this.data.playerClass = classId;
    const { derived } = this.getTotalStats();
    this.data.hp = Math.min(this.data.hp, derived.maxHp);
    this.data.mp = Math.min(this.data.mp, derived.maxMp);
    this.toast(`${CLASSES[classId].name}(으)로 전직했습니다`, 'gold');
    this.notify();
  }

  unlockSkill(skillId: string): boolean {
    const node = SKILL_TREE.find((s) => s.id === skillId);
    if (!node) return false;
    const curRank = this.data.unlockedSkills[skillId] ?? 0;
    if (curRank >= node.maxRank) return false;
    if (node.requiresId && !(this.data.unlockedSkills[node.requiresId] > 0)) return false;
    if (this.data.skillPoints < node.cost) return false;
    this.data.skillPoints -= node.cost;
    this.data.unlockedSkills[skillId] = curRank + 1;
    this.toast(`${node.name} Rank ${curRank + 1} 습득`, 'good');
    this.notify();
    return true;
  }

  buyItem(itemId: string): boolean {
    const def = ITEMS[itemId];
    if (!def || this.data.gold < def.price) {
      this.toast('골드가 부족합니다', 'crimson');
      return false;
    }
    this.data.gold -= def.price;
    this.addItem(itemId, 1, 0);
    this.toast(`${def.name} 구매 (-${def.price}G)`, 'gold');
    this.notify();
    return true;
  }

  sellItem(invIndex: number): boolean {
    const item = this.data.inventory[invIndex];
    if (!item) return false;
    const def = ITEMS[item.itemId];
    if (!def || def.category === 'quest') {
      this.toast('판매할 수 없는 아이템입니다', 'crimson');
      return false;
    }
    const sellPrice = Math.max(4, Math.round(def.price * 0.55));
    this.addGold(sellPrice);
    item.qty--;
    if (item.qty <= 0) this.data.inventory.splice(invIndex, 1);
    this.toast(`${def.name} 판매 (+${sellPrice}G)`, 'gold');
    this.notify();
    return true;
  }

  moveToStorage(invIndex: number): void {
    const item = this.data.inventory[invIndex];
    if (!item) return;
    const def = ITEMS[item.itemId];
    if (def?.equipSlot) {
      this.data.storage.push(item);
      this.data.inventory.splice(invIndex, 1);
    } else {
      const existing = this.data.storage.find((s) => s.itemId === item.itemId);
      if (existing) existing.qty += item.qty;
      else this.data.storage.push({ ...item });
      this.data.inventory.splice(invIndex, 1);
    }
    this.notify();
  }

  withdrawFromStorage(storageIndex: number): void {
    const item = this.data.storage[storageIndex];
    if (!item) return;
    this.addItem(item.itemId, item.qty, item.enhanceLevel ?? 0);
    this.data.storage.splice(storageIndex, 1);
    this.notify();
  }

  restAtInn(): void {
    const cost = 25;
    if (this.data.gold >= cost) this.data.gold -= cost;
    const { derived } = this.getTotalStats();
    this.data.hp = derived.maxHp;
    this.data.mp = derived.maxMp;
    this.data.stamina = derived.maxStamina;
    this.data.day++;
    this.data.minuteOfDay = 420; // 07:00 AM
    this.toast('여관에서 푹 쉬어 모든 체력과 마나가 회복되었습니다 (다음 날 아침)', 'good');
    this.notify();
  }

  craftRecipe(recipeId: string): boolean {
    const recipe = RECIPES.find((r) => r.id === recipeId);
    if (!recipe) return false;
    if (this.data.level < recipe.requiredLevel) {
      this.toast(`Lv.${recipe.requiredLevel} 이상 필요합니다`, 'crimson');
      return false;
    }
    if (this.data.gold < recipe.goldCost) {
      this.toast('제작 골드가 부족합니다', 'crimson');
      return false;
    }
    for (const ing of recipe.ingredients) {
      if (this.getItemQty(ing.itemId) < ing.qty) {
        this.toast(`${ITEMS[ing.itemId]?.name ?? ing.itemId} 재료가 부족합니다`, 'crimson');
        return false;
      }
    }
    this.data.gold -= recipe.goldCost;
    for (const ing of recipe.ingredients) {
      this.removeItem(ing.itemId, ing.qty);
    }
    this.addItem(recipe.resultItemId, recipe.resultQty, 0);
    this.data.counters.craft++;
    if (recipe.category === 'cooking') this.data.counters.cook++;
    this.addXp(28);
    this.recordQuestEvent('craft', recipe.resultItemId, 1);
    this.toast(`${ITEMS[recipe.resultItemId]?.name} 제작 완료!`, 'good');
    this.checkAchievements();
    this.notify();
    return true;
  }

  enhanceEquipped(slot: EquipSlot): { ok: boolean; success: boolean; msg: string } {
    const item = this.data.equipment[slot];
    if (!item) return { ok: false, success: false, msg: '장착된 장비가 없습니다.' };
    const lvl = item.enhanceLevel ?? 0;
    if (lvl >= 10) return { ok: false, success: false, msg: '최대 강화(+10) 상태입니다.' };
    const oreId = lvl >= 3 ? 'silver_ore' : 'iron_ore';
    const oreNeed = Math.min(4, 1 + Math.floor(lvl / 2));
    const goldCost = 45 + lvl * 55;
    if (this.data.gold < goldCost || this.getItemQty(oreNeed > 0 ? oreId : 'iron_ore') < oreNeed) {
      return { ok: false, success: false, msg: `필요: ${ITEMS[oreId]?.name} ×${oreNeed}, ${goldCost}G` };
    }
    this.data.gold -= goldCost;
    this.removeItem(oreId, oreNeed);
    const chance = Math.max(0.45, 0.96 - lvl * 0.06);
    const success = Math.random() <= chance;
    if (success) {
      item.enhanceLevel = lvl + 1;
      this.data.counters.enhance++;
      this.addXp(30);
      this.recordQuestEvent('enhance', slot, 1);
      this.checkAchievements();
      this.toast(`${ITEMS[item.itemId]?.name} +${item.enhanceLevel} 강화 성공!`, 'gold');
      this.notify();
      return { ok: true, success: true, msg: `+${item.enhanceLevel} 강화 성공!` };
    }
    this.toast('강화에 실패했으나 장비는 파괴되지 않았습니다.', 'crimson');
    this.notify();
    return { ok: true, success: false, msg: '강화 실패 (장비 유지)' };
  }

  addAffinity(npcId: string, delta: number): void {
    const cur = this.data.npcAffinity[npcId] ?? 0;
    const next = Math.max(0, Math.min(100, cur + delta));
    this.data.npcAffinity[npcId] = next;
    if (delta > 0) {
      const npc = NPCS[npcId];
      if (npc) this.toast(`${npc.name} 호감도 +${delta} (${next}/100)`, 'info');
    }
    this.checkAchievements();
  }

  markNpcTalked(npcId: string): void {
    if (!this.data.talkedNpcs.includes(npcId)) {
      this.data.talkedNpcs.push(npcId);
    }
    this.recordQuestEvent('talk', npcId, 1);
  }

  getQuestStatus(questId: string): 'available' | 'active' | 'ready' | 'completed' {
    return this.data.quests[questId]?.status ?? 'available';
  }

  acceptQuest(questId: string): boolean {
    const q = QUESTS[questId];
    if (!q) return false;
    const cur = this.getQuestStatus(questId);
    if (cur === 'active' || cur === 'ready') return false;
    if (cur === 'completed' && !q.repeatable) return false;
    this.data.quests[questId] = { status: 'active', counts: {} };
    this.data.trackedQuestId = questId;
    this.toast(`퀘스트 수락: ${q.title}`, 'gold');
    this.notify();
    return true;
  }

  claimQuest(questId: string): boolean {
    const q = QUESTS[questId];
    const prog = this.data.quests[questId];
    if (!q || !prog || prog.status !== 'ready') return false;
    prog.status = 'completed';
    this.data.counters.quests++;
    this.addGold(q.rewards.gold);
    this.addXp(q.rewards.xp);
    if (q.rewards.items) {
      for (const it of q.rewards.items) this.addItem(it.itemId, it.qty);
    }
    if (q.rewards.affinity) {
      this.addAffinity(q.rewards.affinity.npcId, q.rewards.affinity.amount);
    }
    if (q.rewards.unlockRegion) {
      this.unlockRegion(q.rewards.unlockRegion);
    }
    this.toast(`퀘스트 완료! +${q.rewards.gold}G, +${q.rewards.xp}XP`, 'gold');
    if (this.data.trackedQuestId === questId) {
      const nextActive = Object.keys(this.data.quests).find(
        (id) => this.data.quests[id].status === 'active' || this.data.quests[id].status === 'ready'
      );
      this.data.trackedQuestId = nextActive ?? null;
    }
    this.checkAchievements();
    this.notify();
    return true;
  }

  recordQuestEvent(
    kind: QuestDef['objectives'][number]['kind'],
    targetId: string,
    amount = 1
  ): void {
    for (const [qId, prog] of Object.entries(this.data.quests)) {
      if (prog.status !== 'active') continue;
      const def = QUESTS[qId];
      if (!def) continue;
      let changed = false;
      for (const obj of def.objectives) {
        if (obj.kind !== kind) continue;
        if (obj.targetId !== 'any' && obj.targetId !== targetId) continue;
        const prev = prog.counts[obj.id] ?? 0;
        if (prev < obj.required) {
          prog.counts[obj.id] = Math.min(obj.required, prev + amount);
          changed = true;
        }
      }
      if (changed) {
        const allDone = def.objectives.every((o) => (prog.counts[o.id] ?? 0) >= o.required);
        if (allDone) {
          prog.status = 'ready';
          this.toast(`퀘스트 목표 달성: ${def.title}`, 'good');
        }
      }
    }
  }

  unlockRegion(regionId: RegionId): void {
    if (!this.data.unlockedRegions.includes(regionId)) {
      this.data.unlockedRegions.push(regionId);
      this.toast(`새 지역 해금: ${REGIONS[regionId].name}!`, 'gold');
    }
  }

  travelToRegion(regionId: RegionId, spawnX?: number, spawnY?: number): boolean {
    if (!this.data.unlockedRegions.includes(regionId)) {
      this.toast(`${REGIONS[regionId].name}: ${REGIONS[regionId].unlockRequirement ?? '잠겨 있습니다'}`, 'crimson');
      return false;
    }
    this.data.dungeonId = null;
    this.data.regionId = regionId;
    this.data.playerX = spawnX ?? REGIONS[regionId].spawnX;
    this.data.playerY = spawnY ?? REGIONS[regionId].spawnY;
    if (!this.data.visitedRegions.includes(regionId)) {
      this.data.visitedRegions.push(regionId);
      this.addXp(65);
      this.toast(`지역 발견: ${REGIONS[regionId].name} (+65 XP)`, 'gold');
    }
    if (regionId === 'draconia') this.unlockRegion('solaris');
    this.recordQuestEvent('visit', regionId, 1);
    this.checkAchievements();
    this.notify();
    return true;
  }

  enterDungeon(dungeonId: string): boolean {
    const d = DUNGEONS[dungeonId];
    if (!d) return false;
    this.data.dungeonId = dungeonId;
    this.data.playerX = d.spawnX;
    this.data.playerY = d.spawnY;
    this.toast(`던전 입장: ${d.name}`, 'info');
    this.notify();
    return true;
  }

  exitDungeon(): void {
    const d = this.currentDungeon;
    if (!d) return;
    this.data.dungeonId = null;
    this.data.regionId = d.regionId;
    const reg = REGIONS[d.regionId];
    const portal = reg.portals.find((p) => p.targetType === 'dungeon' && p.targetId === d.id);
    this.data.playerX = portal ? portal.x : reg.spawnX;
    this.data.playerY = portal ? portal.y + 72 : reg.spawnY;
    this.notify();
  }

  activateSwitch(switchId: string): void {
    if (this.data.activatedSwitches.includes(switchId)) return;
    this.data.activatedSwitches.push(switchId);
    const d = this.currentDungeon;
    if (d) {
      const done = d.switches.filter((sw) => this.data.activatedSwitches.includes(sw.id)).length;
      this.toast(`룬 장치 작동 (${done}/${d.switches.length})`, 'gold');
      if (done === d.switches.length) {
        this.toast(`${d.name}의 봉인된 보물 금고가 열렸습니다!`, 'gold');
      }
    }
    this.notify();
  }

  isDungeonSealUnlocked(dungeonId: string): boolean {
    const d = DUNGEONS[dungeonId];
    if (!d) return true;
    return d.switches.every((sw) => this.data.activatedSwitches.includes(sw.id));
  }

  openChest(chestId: string, name: string, gold: number, items: Array<{ itemId: string; qty: number }>): boolean {
    if (this.data.openedChests.includes(chestId)) return false;
    this.data.openedChests.push(chestId);
    this.addGold(gold);
    for (const it of items) {
      this.addItem(it.itemId, it.qty);
      if (it.itemId === 'lost_locket') {
        this.acceptQuest('q_secret_locket');
        this.recordQuestEvent('gather', 'lost_locket', 1);
      }
    }
    const itemText = items.map((i) => `${ITEMS[i.itemId]?.name} ×${i.qty}`).join(', ');
    this.toast(`${name}: +${gold}G, ${itemText}`, 'gold');
    this.notify();
    return true;
  }

  recordGather(itemId: string, qty: number, xp: number, isFish = false): void {
    const bonus = (this.data.unlockedSkills['artisan_hands'] ?? 0) > 0 && Math.random() < 0.35 ? 1 : 0;
    const total = qty + bonus;
    this.addItem(itemId, total);
    this.addXp(xp);
    if (isFish) {
      this.data.counters.fish++;
      this.recordQuestEvent('fish', itemId, total);
    } else {
      this.data.counters.gather++;
    }
    this.recordQuestEvent('gather', itemId, total);
    this.toast(`${ITEMS[itemId]?.name} ×${total} 획득 (+${xp} XP)`, 'good');
    this.checkAchievements();
    this.notify();
  }

  recordMonsterKill(monsterId: string, name: string, xp: number, gold: number, isBoss: boolean): void {
    this.data.counters.kills++;
    if (!this.data.discoveredMonsters.includes(monsterId)) {
      this.data.discoveredMonsters.push(monsterId);
    }
    this.addXp(xp);
    this.addGold(gold);
    this.recordQuestEvent('kill', monsterId, 1);
    if (isBoss && this.data.dungeonId && !this.data.clearedDungeons.includes(this.data.dungeonId)) {
      this.data.clearedDungeons.push(this.data.dungeonId);
      const dName = DUNGEONS[this.data.dungeonId]?.name ?? this.data.dungeonId;
      this.recordQuestEvent('dungeon', this.data.dungeonId, 1);
      this.toast(`던전 정복: ${dName}!`, 'gold');
    } else {
      this.toast(`${name} 처치 (+${xp}XP, +${gold}G)`, 'info');
    }
    this.checkAchievements();
    this.notify();
  }

  checkAchievements(): void {
    for (const ach of ACHIEVEMENTS) {
      if (this.data.achievements.includes(ach.id)) continue;
      let val = 0;
      switch (ach.checkKey) {
        case 'kills': val = this.data.counters.kills; break;
        case 'fish': val = this.data.counters.fish; break;
        case 'gather': val = this.data.counters.gather; break;
        case 'quests': val = this.data.counters.quests; break;
        case 'craft': val = this.data.counters.craft; break;
        case 'enhance': val = this.data.counters.enhance; break;
        case 'regions': val = this.data.visitedRegions.length; break;
        case 'dungeons': val = this.data.clearedDungeons.length; break;
        case 'relics': val = this.data.discoveredRelics.length; break;
        case 'affinity': val = Math.max(0, ...Object.values(this.data.npcAffinity)); break;
        case 'gold': val = this.data.gold; break;
        case 'level': val = this.data.level; break;
      }
      if (val >= ach.target) {
        this.data.achievements.push(ach.id);
        this.data.gold += ach.rewardGold;
        this.toast(`업적 달성: ${ach.title} (+${ach.rewardGold}G)`, 'gold');
      }
    }
  }
}
