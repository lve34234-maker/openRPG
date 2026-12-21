/**
 * PROJECT ECLIPSE — Free-Tier Firestore Cloud Save Service
 * Persists authenticated players' progress natively under users/{uid}/saves/main
 * with strict bounds matching firestore.rules and structured error handling.
 */

import { doc, getDoc, serverTimestamp, setDoc } from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../lib/firebase.ts';
import { RpgSaveData } from './types.ts';

function sanitizeDisplayName(name: string | null | undefined): string {
  const cleaned = (name ?? '').replace(/[\u0000-\u001F\u007F<>]/g, '').trim();
  return cleaned.slice(0, 40) || '무명의 기사';
}

export async function savePlayerToCloud(
  uid: string,
  displayName: string | null | undefined,
  save: RpgSaveData
): Promise<void> {
  if (!uid) return;
  const path = `users/${uid}/saves/main`;
  try {
    const payload = {
      ownerId: uid,
      displayName: sanitizeDisplayName(displayName),
      version: 1,
      regionId: String(save.regionId).slice(0, 32),
      dungeonId: save.dungeonId ? String(save.dungeonId).slice(0, 64) : null,
      playerX: Number.isFinite(save.playerX) ? Math.round(save.playerX) : 0,
      playerY: Number.isFinite(save.playerY) ? Math.round(save.playerY) : 95,
      day: Math.max(1, Math.round(save.day || 1)),
      minuteOfDay: Math.max(0, Math.min(1439, save.minuteOfDay || 540)),
      level: Math.max(1, Math.min(999, Math.round(save.level || 1))),
      xp: Math.max(0, Math.round(save.xp || 0)),
      gold: Math.max(0, Math.min(100000000, Math.round(save.gold || 0))),
      statPoints: Math.max(0, Math.round(save.statPoints || 0)),
      skillPoints: Math.max(0, Math.round(save.skillPoints || 0)),
      playerClass: save.playerClass,
      baseStats: save.baseStats,
      hp: Math.max(0, Math.round(save.hp || 0)),
      mp: Math.max(0, Math.round(save.mp || 0)),
      stamina: Math.max(0, Math.round(save.stamina || 0)),
      inventory: save.inventory.slice(0, 200),
      storage: save.storage.slice(0, 200),
      equipment: save.equipment,
      unlockedRegions: save.unlockedRegions.slice(0, 20),
      visitedRegions: save.visitedRegions.slice(0, 20),
      clearedDungeons: save.clearedDungeons.slice(0, 50),
      openedChests: save.openedChests.slice(-900),
      activatedSwitches: save.activatedSwitches.slice(0, 200),
      discoveredRelics: save.discoveredRelics.slice(0, 100),
      discoveredMonsters: save.discoveredMonsters.slice(0, 200),
      npcAffinity: save.npcAffinity,
      talkedNpcs: save.talkedNpcs.slice(0, 100),
      quests: save.quests,
      trackedQuestId: save.trackedQuestId ? String(save.trackedQuestId).slice(0, 64) : null,
      unlockedSkills: save.unlockedSkills,
      achievements: save.achievements.slice(0, 100),
      counters: save.counters,
      updatedAt: serverTimestamp(),
    };
    await setDoc(doc(db, 'users', uid, 'saves', 'main'), payload);
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function loadPlayerFromCloud(uid: string): Promise<RpgSaveData | null> {
  if (!uid) return null;
  const path = `users/${uid}/saves/main`;
  try {
    const snap = await getDoc(doc(db, 'users', uid, 'saves', 'main'));
    if (!snap.exists()) return null;
    const d = snap.data();
    if (!d || d.version !== 1) return null;
    return {
      version: 1,
      regionId: d.regionId ?? 'arden',
      dungeonId: d.dungeonId ?? null,
      playerX: typeof d.playerX === 'number' ? d.playerX : 0,
      playerY: typeof d.playerY === 'number' ? d.playerY : 95,
      day: typeof d.day === 'number' ? d.day : 1,
      minuteOfDay: typeof d.minuteOfDay === 'number' ? d.minuteOfDay : 540,
      level: typeof d.level === 'number' ? d.level : 1,
      xp: typeof d.xp === 'number' ? d.xp : 0,
      gold: typeof d.gold === 'number' ? d.gold : 260,
      statPoints: typeof d.statPoints === 'number' ? d.statPoints : 0,
      skillPoints: typeof d.skillPoints === 'number' ? d.skillPoints : 0,
      playerClass: d.playerClass ?? 'eclipse_knight',
      baseStats: d.baseStats ?? { str: 8, vit: 8, dex: 6, int: 5, luk: 5 },
      hp: typeof d.hp === 'number' ? d.hp : 190,
      mp: typeof d.mp === 'number' ? d.mp : 85,
      stamina: typeof d.stamina === 'number' ? d.stamina : 100,
      inventory: Array.isArray(d.inventory) ? d.inventory : [],
      storage: Array.isArray(d.storage) ? d.storage : [],
      equipment: d.equipment ?? {},
      unlockedRegions: Array.isArray(d.unlockedRegions) ? d.unlockedRegions : ['arden'],
      visitedRegions: Array.isArray(d.visitedRegions) ? d.visitedRegions : ['arden'],
      clearedDungeons: Array.isArray(d.clearedDungeons) ? d.clearedDungeons : [],
      openedChests: Array.isArray(d.openedChests) ? d.openedChests : [],
      activatedSwitches: Array.isArray(d.activatedSwitches) ? d.activatedSwitches : [],
      discoveredRelics: Array.isArray(d.discoveredRelics) ? d.discoveredRelics : [],
      discoveredMonsters: Array.isArray(d.discoveredMonsters) ? d.discoveredMonsters : [],
      npcAffinity: d.npcAffinity ?? {},
      talkedNpcs: Array.isArray(d.talkedNpcs) ? d.talkedNpcs : [],
      quests: d.quests ?? {},
      trackedQuestId: d.trackedQuestId ?? null,
      unlockedSkills: d.unlockedSkills ?? {},
      achievements: Array.isArray(d.achievements) ? d.achievements : [],
      counters: d.counters ?? {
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
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}
