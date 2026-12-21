import { useEffect, useRef } from 'react';
import { AnimationController } from '../../game/AnimationController.ts';
import {
  ANIMATION_DEFS,
  AnimState,
  Direction8,
  DIRECTION_META,
  vectorToDirection8,
} from '../../game/data/namelessCharacterData.ts';
import { SoundEngine } from '../../game/SoundEngine.ts';
import { SpriteSheetLoader } from '../../game/SpriteSheetLoader.ts';
import { VfxSystem } from '../../game/VfxSystem.ts';
import { ActiveInterior, INTERIOR_LAYOUTS, InteriorProp } from '../../rpg/data/interiorData.ts';
import { ITEMS } from '../../rpg/data/itemsAndRecipes.ts';
import { NPCS } from '../../rpg/data/npcsAndQuests.ts';
import { InteriorRenderer } from '../../rpg/InteriorRenderer.ts';
import { FRONTIER_CHUNK_SIZE, getFrontierChunksInRect } from '../../rpg/pixel/InfiniteFrontier.ts';
import { ARDEN_TRIP_STONES, isPointInWater } from '../../rpg/pixel/SeamlessTerrainEngine.ts';
import { RpgStateManager } from '../../rpg/RpgStateManager.ts';
import {
  BuildingDef,
  FacilityType,
  GatherNodeDef,
  NpcDef,
  PortalDef,
} from '../../rpg/types.ts';
import { LiveMonster, WorldPixelRenderer } from '../../rpg/WorldPixelRenderer.ts';
import { RemotePlayerClient } from '../../rpg/RemotePlayerClient.ts';

export interface InteractTarget {
  kind: 'npc' | 'building' | 'gather' | 'chest' | 'switch' | 'portal' | 'exit_dungeon' | 'waygate' | 'interior_exit' | 'interior_prop';
  label: string;
  npc?: NpcDef;
  building?: BuildingDef;
  facility?: FacilityType;
  gatherNode?: GatherNodeDef;
  chest?: { id: string; name: string; gold: number; items: Array<{ itemId: string; qty: number }>; sealed: boolean };
  switchDef?: { id: string; label: string };
  portal?: PortalDef;
  interiorProp?: InteriorProp;
}

export interface RpgCanvasHandle {
  interact: () => void;
  castSkill: () => void;
  useQuickPotion: () => void;
  attack: () => void;
  setBlocking: (active: boolean) => void;
  dodge: () => void;
  setVirtualMove: (dx: number, dy: number) => void;
  completeFishing: (success: boolean, node: GatherNodeDef) => void;
  cancelFishing: () => void;
  respawn: () => void;
}

export interface BossBannerInfo {
  name: string;
  hp: number;
  maxHp: number;
  tier: 'elite' | 'boss';
}

interface RpgWorldCanvasProps {
  rpg: RpgStateManager;
  loader: SpriteSheetLoader;
  sound: SoundEngine;
  paused: boolean;
  titleMode?: boolean;
  displayName?: string;
  remoteClient?: RemotePlayerClient;
  minimapCanvasRef: React.RefObject<HTMLCanvasElement | null>;
  onInteractPrompt: (target: InteractTarget | null) => void;
  onOpenNpc: (npc: NpcDef) => void;
  onOpenFacility: (facility: FacilityType) => void;
  onOpenWaygate?: () => void;
  onStartFishing: (node: GatherNodeDef) => void;
  onGatherProgress: (info: { label: string; progress: number } | null) => void;
  onZoneChange?: (zoneName: string) => void;
  onBossBanner?: (boss: BossBannerInfo | null) => void;
  onPlayerDeath?: (lostGold: number) => void;
  onHudTick: () => void;
  onReadyHandle: (handle: RpgCanvasHandle) => void;
}

export function RpgWorldCanvas({
  rpg,
  loader,
  sound,
  paused,
  titleMode = false,
  displayName = '무명의 기사',
  remoteClient,
  minimapCanvasRef,
  onInteractPrompt,
  onOpenNpc,
  onOpenFacility,
  onOpenWaygate,
  onStartFishing,
  onGatherProgress,
  onZoneChange,
  onBossBanner,
  onPlayerDeath,
  onHudTick,
  onReadyHandle,
}: RpgWorldCanvasProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const pausedRef = useRef(paused);
  pausedRef.current = paused;
  const titleModeRef = useRef(titleMode);
  titleModeRef.current = titleMode;
  const displayNameRef = useRef(displayName);
  displayNameRef.current = displayName;
  const remoteClientRef = useRef(remoteClient);
  remoteClientRef.current = remoteClient;
  const onPlayerDeathRef = useRef(onPlayerDeath);
  onPlayerDeathRef.current = onPlayerDeath;

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const anim = new AnimationController();
    const vfx = new VfxSystem();
    const renderer = new WorldPixelRenderer();
    const interiorRenderer = new InteriorRenderer();
    const keys = new Set<string>();
    const nodeCooldowns = new Map<string, number>();

    let monsters: LiveMonster[] = [];
    let lastZoneKey = '';
    let activeInterior: ActiveInterior | null = null;
    let intPlayerX = 0;
    let intPlayerY = 80;
    let interiorCooldown = 0;
    let playerFlash = 0;
    let invulnSec = 0;
    let comboStep = 0;
    let comboReset = 0;
    let attackHitDone = false;
    let fishingNode: GatherNodeDef | null = null;
    let gatherJob: { node: GatherNodeDef; elapsed: number; duration: number } | null = null;
    let activePrompt: InteractTarget | null = null;
    let lastPromptLabel = '';
    let lastZoneName = '';
    let lastBossKey = '';
    let camX = rpg.data.playerX;
    let camY = rpg.data.playerY;
    let titleTime = 0;
    let sprintHold = 0;
    let wasSwimming = false;
    let digCooldown = 0;
    let tripTimer = 0;
    let tripCooldown = 0;
    let isDead = rpg.data.hp <= 0;
    let vMoveX = 0;
    let vMoveY = 0;
    let frontierSyncTimer = 0;
    const frontierKilledAt = new Map<string, number>();

    const buildBroadcastState = (swimming: boolean) => {
      const { derived } = rpg.getTotalStats();
      const eqWep = rpg.data.equipment.weapon;
      const wepDef = eqWep ? ITEMS[eqWep.itemId] : null;
      return {
        name: displayNameRef.current || '무명의 기사',
        classId: rpg.data.playerClass,
        regionId: rpg.data.regionId,
        dungeonId: rpg.data.dungeonId,
        interiorId: activeInterior ? activeInterior.facility : null,
        x: activeInterior ? intPlayerX : rpg.data.playerX,
        y: activeInterior ? intPlayerY : rpg.data.playerY,
        dir: anim.dir,
        state: anim.state,
        frame: anim.frame,
        weaponItemId: wepDef?.id ?? '',
        weaponStyle: wepDef?.weaponStyle ?? '',
        level: rpg.data.level,
        hp: Math.max(0, Math.round(rpg.data.hp)),
        maxHp: Math.max(1, derived.maxHp),
        swimming,
        isDead,
      };
    };

    const triggerPlayerDeath = () => {
      if (isDead) return;
      isDead = true;
      rpg.data.hp = 0;
      fishingNode = null;
      gatherJob = null;
      onGatherProgress(null);
      const lostGold = Math.min(rpg.data.gold, Math.floor(rpg.data.gold * 0.1));
      rpg.data.gold = Math.max(0, rpg.data.gold - lostGold);
      anim.play(AnimState.IDLE, true);
      sound.playHit(true);
      vfx.emitDeathAsh(rpg.data.playerX, rpg.data.playerY);
      vfx.emitText(rpg.data.playerX, rpg.data.playerY - 26, '쓰러졌습니다...', '#fb7185');
      remoteClientRef.current?.sendState(buildBroadcastState(false), true);
      onHudTick();
      onPlayerDeathRef.current?.(lostGold);
    };

    // Resolve sliding circle-vs-AABB collisions against interior walls & furniture
    const resolveInteriorObstacles = (px: number, py: number, radius: number): { x: number; y: number } => {
      if (!activeInterior) return { x: px, y: py };
      const layout = INTERIOR_LAYOUTS[activeInterior.facility];
      const hw = layout.width * 0.5;
      const hh = layout.height * 0.5;
      let x = Math.max(-hw + radius + 4, Math.min(hw - radius - 4, px));
      let y = Math.max(-hh + 26, Math.min(hh + 14, py));

      for (const p of layout.props) {
        if (!p.solid) continue;
        const phw = p.w * 0.5;
        const phh = p.h * 0.5;
        const nx = Math.max(p.x - phw, Math.min(x, p.x + phw));
        const ny = Math.max(p.y - phh, Math.min(y, p.y + phh));
        const dx = x - nx;
        const dy = y - ny;
        const dSq = dx * dx + dy * dy;
        if (dSq < radius * radius) {
          if (dSq > 0.0001) {
            const d = Math.sqrt(dSq);
            x += (dx / d) * (radius - d);
            y += (dy / d) * (radius - d);
          } else {
            y = p.y + phh + radius;
          }
        }
      }
      return { x, y };
    };

    // Resolve sliding circle-vs-AABB collisions against buildings, landmarks & town fountain
    const resolveObstacles = (px: number, py: number, radius: number): { x: number; y: number } => {
      let x = px;
      let y = py;
      if (rpg.currentDungeon) return { x, y };
      const region = rpg.currentRegion;

      const pushBox = (cx: number, cy: number, hw: number, hh: number) => {
        const nearestX = Math.max(cx - hw, Math.min(x, cx + hw));
        const nearestY = Math.max(cy - hh, Math.min(y, cy + hh));
        const dx = x - nearestX;
        const dy = y - nearestY;
        const distSq = dx * dx + dy * dy;
        if (distSq < radius * radius) {
          if (distSq > 0.0001) {
            const dist = Math.sqrt(distSq);
            x += (dx / dist) * (radius - dist);
            y += (dy / dist) * (radius - dist);
          } else {
            // Inside box center — push out along shallowest axis
            const ox = hw + radius - Math.abs(x - cx);
            const oy = hh + radius - Math.abs(y - cy);
            if (ox < oy) x += x >= cx ? ox : -ox;
            else y += y >= cy ? oy : -oy;
          }
        }
      };

      const pushCircle = (cx: number, cy: number, cr: number) => {
        const dx = x - cx;
        const dy = y - cy;
        const minD = cr + radius;
        const dSq = dx * dx + dy * dy;
        if (dSq < minD * minD && dSq > 0.0001) {
          const d = Math.sqrt(dSq);
          x = cx + (dx / d) * minD;
          y = cy + (dy / d) * minD;
        }
      };

      // Solid building footprints (leaving front door area walkable)
      for (const b of region.buildings) {
        const hw = b.w * 0.5 - 6;
        const top = b.y - b.h * 0.14;
        const bottom = b.y + b.h * 0.42;
        pushBox(b.x, (top + bottom) * 0.5, hw, (bottom - top) * 0.5);
      }

      // Arden town square fountain
      if (region.id === 'arden') {
        pushBox(0, 4, 30, 14);
      }

      // Solid landmarks (core)
      if (region.landmarks) {
        for (const lm of region.landmarks) {
          if (lm.kind === 'windmill' || lm.kind === 'watchtower') pushCircle(lm.x, lm.y, 32);
          else if (lm.kind === 'ruined_chapel') pushBox(lm.x, lm.y, 64, 24);
          else if (lm.kind === 'bandit_tent') pushCircle(lm.x, lm.y - 6, 30);
          else if (lm.kind === 'boulder') pushCircle(lm.x, lm.y - 4, 17);
          else if (lm.kind === 'barricade') pushBox(lm.x, lm.y, 28, 8);
          else if (lm.kind === 'shrine') pushCircle(lm.x, lm.y, 15);
          else if (lm.kind === 'pillar') pushCircle(lm.x, lm.y, 11);
          else if (lm.kind === 'obsidian_spire') pushCircle(lm.x, lm.y - 4, 15);
        }
      }

      // Solid frontier chunk buildings & landmarks
      if (region.id === 'arden') {
        const fChunks = getFrontierChunksInRect(region, px - 150, py - 150, px + 150, py + 150);
        for (const fc of fChunks) {
          for (const b of fc.buildings) {
            const hw = b.w * 0.5 - 6;
            const top = b.y - b.h * 0.14;
            const bottom = b.y + b.h * 0.42;
            pushBox(b.x, (top + bottom) * 0.5, hw, (bottom - top) * 0.5);
          }
          for (const lm of fc.landmarks) {
            if (Math.abs(lm.x - x) > 140 || Math.abs(lm.y - y) > 140) continue;
            if (lm.kind === 'windmill' || lm.kind === 'watchtower') pushCircle(lm.x, lm.y, 32);
            else if (lm.kind === 'ruined_chapel') pushBox(lm.x, lm.y, 64, 24);
            else if (lm.kind === 'bandit_tent') pushCircle(lm.x, lm.y - 6, 30);
            else if (lm.kind === 'boulder') pushCircle(lm.x, lm.y - 4, 17);
            else if (lm.kind === 'barricade') pushBox(lm.x, lm.y, 28, 8);
            else if (lm.kind === 'shrine') pushCircle(lm.x, lm.y, 15);
            else if (lm.kind === 'pillar') pushCircle(lm.x, lm.y, 11);
            else if (lm.kind === 'obsidian_spire') pushCircle(lm.x, lm.y - 4, 15);
          }
        }
      }
      return { x, y };
    };

    const syncMonstersForZone = () => {
      const zoneKey = rpg.data.dungeonId ? `d_${rpg.data.dungeonId}` : `r_${rpg.data.regionId}`;
      if (zoneKey === lastZoneKey) return;
      lastZoneKey = zoneKey;
      const defs = rpg.currentDungeon ? rpg.currentDungeon.monsters : rpg.currentRegion.monsters;
      monsters = defs.map((d, idx) => ({
        id: d.id,
        monsterId: d.monsterId,
        name: d.name,
        x: d.x,
        y: d.y,
        homeX: d.x,
        homeY: d.y,
        vx: 0,
        vy: 0,
        wanderX: d.x,
        wanderY: d.y,
        wanderTimer: 0.8 + (idx % 5) * 0.65,
        facingLeft: false,
        bobSeed: idx * 1.37,
        hp: d.maxHp,
        maxHp: d.maxHp,
        atk: d.atk,
        xp: d.xp,
        gold: d.gold,
        tier: d.tier,
        bodyColor: d.bodyColor,
        accentColor: d.accentColor,
        drops: d.drops,
        hitFlash: 0,
        attackCooldown: 1.0,
        windupTimer: 0,
        respawnTimer: 0,
        dead: false,
      }));
      gatherJob = null;
      fishingNode = null;
      frontierKilledAt.clear();
      frontierSyncTimer = 0;
      onGatherProgress(null);
    };

    const syncFrontierMonsters = (dt: number) => {
      if (rpg.currentDungeon || rpg.currentRegion.id !== 'arden') return;
      for (const [id, cd] of Array.from(frontierKilledAt.entries())) {
        if (cd - dt <= 0) frontierKilledAt.delete(id);
        else frontierKilledAt.set(id, cd - dt);
      }
      frontierSyncTimer -= dt;
      if (frontierSyncTimer > 0) return;
      frontierSyncTimer = 0.4;

      const px = rpg.data.playerX;
      const py = rpg.data.playerY;
      // Prune frontier monsters far behind the player to keep 60 FPS infinitely
      monsters = monsters.filter((m) => !m.id.startsWith('fm_') || Math.hypot(m.homeX - px, m.homeY - py) < 1850);

      const liveIds = new Set(monsters.map((m) => m.id));
      const pad = FRONTIER_CHUNK_SIZE * 1.15;
      const fChunks = getFrontierChunksInRect(rpg.currentRegion, px - pad, py - pad, px + pad, py + pad);
      let idx = 0;
      for (const fc of fChunks) {
        for (const d of fc.monsters) {
          idx++;
          if (liveIds.has(d.id) || frontierKilledAt.has(d.id)) continue;
          monsters.push({
            id: d.id,
            monsterId: d.monsterId,
            name: d.name,
            x: d.x,
            y: d.y,
            homeX: d.x,
            homeY: d.y,
            vx: 0,
            vy: 0,
            wanderX: d.x,
            wanderY: d.y,
            wanderTimer: 0.9 + (idx % 5) * 0.55,
            facingLeft: false,
            bobSeed: idx * 1.37,
            hp: d.maxHp,
            maxHp: d.maxHp,
            atk: d.atk,
            xp: d.xp,
            gold: d.gold,
            tier: d.tier,
            bodyColor: d.bodyColor,
            accentColor: d.accentColor,
            drops: d.drops,
            hitFlash: 0,
            attackCooldown: 1.0,
            windupTimer: 0,
            respawnTimer: 0,
            dead: false,
          });
          liveIds.add(d.id);
        }
      }
    };

    const findNearestInteractable = (): InteractTarget | null => {
      if (activeInterior) {
        const layout = INTERIOR_LAYOUTS[activeInterior.facility];
        const hh = layout.height * 0.5;
        let bestInt: { dist: number; target: InteractTarget } | null = null;
        const checkInt = (x: number, y: number, maxD: number, target: InteractTarget) => {
          const d = Math.hypot(x - intPlayerX, y - intPlayerY);
          if (d <= maxD && (!bestInt || d < bestInt.dist)) {
            bestInt = { dist: d, target };
          }
        };
        checkInt(0, hh - 10, 56, {
          kind: 'interior_exit',
          label: '[E] 밖으로 나가기',
        });
        const intNpc = interiorRenderer.getInteriorNpc(activeInterior, rpg);
        if (layout.npcSlot && intNpc) {
          checkInt(layout.npcSlot.x, layout.npcSlot.y, 82, {
            kind: 'npc',
            label: `[E] ${intNpc.name} (${intNpc.role})`,
            npc: intNpc,
          });
        }
        for (const p of layout.props) {
          if (!p.interact) continue;
          if (p.interact.kind === 'chest') {
            const cid = `int_${activeInterior.buildingId}_${p.interact.chestIdSuffix ?? 'c'}`;
            if (rpg.data.openedChests.includes(cid)) continue;
          }
          checkInt(p.x, p.y, Math.max(p.w, p.h) * 0.5 + 42, {
            kind: 'interior_prop',
            label: p.interact.prompt,
            interiorProp: p,
          });
        }
        return bestInt ? (bestInt as { dist: number; target: InteractTarget }).target : null;
      }

      const px = rpg.data.playerX;
      const py = rpg.data.playerY;
      let best: { dist: number; target: InteractTarget } | null = null;
      const consider = (x: number, y: number, maxD: number, target: InteractTarget) => {
        const d = Math.hypot(x - px, y - py);
        if (d <= maxD && (!best || d < best.dist)) {
          best = { dist: d, target };
        }
      };

      const dungeon = rpg.currentDungeon;
      const region = rpg.currentRegion;

      if (!dungeon) {
        const tod = rpg.timeOfDay;
        for (const npc of Object.values(NPCS).filter((n) => n.regionId === region.id)) {
          const s = npc.schedule[tod];
          consider(s.x, s.y, 68, {
            kind: 'npc',
            label: `[E] ${npc.name} (${npc.role})`,
            npc,
          });
        }
        for (const b of region.buildings) {
          consider(b.x, b.y + b.h * 0.45, 76, {
            kind: 'building',
            label: `[E] ${b.name} 들어가기`,
            building: b,
            facility: b.facility,
          });
        }
        for (const gn of region.gatherNodes) {
          if ((nodeCooldowns.get(gn.id) ?? 0) > 0) continue;
          const verb =
            gn.kind === 'fish'
              ? '낚시하기'
              : gn.kind === 'ore'
              ? '채광하기'
              : gn.kind === 'tree'
              ? '벌목하기'
              : '채집하기';
          consider(gn.x, gn.y, 70, {
            kind: 'gather',
            label: `[E] ${gn.name} ${verb}`,
            gatherNode: gn,
          });
        }
        for (const p of region.portals) {
          consider(p.x, p.y, 74, {
            kind: 'portal',
            label: `[E] ${p.label}`,
            portal: p,
          });
        }
        if (region.landmarks) {
          for (const lm of region.landmarks) {
            if (lm.kind === 'waygate_temple') {
              consider(lm.x, lm.y, 92, {
                kind: 'waygate',
                label: '[E] 고대 전이 신전 (빠른 이동)',
              });
            }
          }
        }
        // Frontier chunk interactables (enterable hamlets, gather nodes, chests, rare waygates!)
        if (region.id === 'arden') {
          const fChunks = getFrontierChunksInRect(region, px - 140, py - 140, px + 140, py + 140);
          for (const fc of fChunks) {
            for (const b of fc.buildings) {
              consider(b.x, b.y + b.h * 0.45, 76, {
                kind: 'building',
                label: `[E] ${b.name} 들어가기`,
                building: b,
                facility: b.facility,
              });
            }
            for (const gn of fc.gatherNodes) {
              if ((nodeCooldowns.get(gn.id) ?? 0) > 0) continue;
              const verb = gn.kind === 'ore' ? '채광하기' : gn.kind === 'tree' ? '벌목하기' : '채집하기';
              consider(gn.x, gn.y, 70, {
                kind: 'gather',
                label: `[E] ${gn.name} ${verb}`,
                gatherNode: gn,
              });
            }
            for (const ch of fc.chests) {
              if (rpg.data.openedChests.includes(ch.id)) continue;
              consider(ch.x, ch.y, 68, {
                kind: 'chest',
                label: `[E] ${ch.name} 열기`,
                chest: { id: ch.id, name: ch.name, gold: ch.gold, items: ch.items, sealed: false },
              });
            }
            for (const lm of fc.landmarks) {
              if (lm.kind === 'waygate_temple') {
                consider(lm.x, lm.y, 92, {
                  kind: 'waygate',
                  label: '[E] 고대 전이 신전 (빠른 이동)',
                });
              }
            }
          }
        }
      } else {
        consider(0, dungeon.height * 0.5 - 48, 76, {
          kind: 'exit_dungeon',
          label: `[E] ${region.name}(으)로 귀환`,
        });
        for (const sw of dungeon.switches) {
          if (rpg.data.activatedSwitches.includes(sw.id)) continue;
          consider(sw.x, sw.y, 72, {
            kind: 'switch',
            label: `[E] ${sw.label} 작동`,
            switchDef: { id: sw.id, label: sw.label },
          });
        }
      }

      const chests = dungeon ? dungeon.chests : region.chests;
      for (const ch of chests) {
        if (rpg.data.openedChests.includes(ch.id)) continue;
        const sealed = Boolean(dungeon && ch.relicId && !rpg.isDungeonSealUnlocked(dungeon.id));
        consider(ch.x, ch.y, 68, {
          kind: 'chest',
          label: sealed ? `${ch.name} (룬 봉인 해제 필요)` : `[E] ${ch.name} 열기`,
          chest: { id: ch.id, name: ch.name, gold: ch.gold, items: ch.items, sealed },
        });
      }

      return best ? (best as { dist: number; target: InteractTarget }).target : null;
    };

    const triggerInteract = () => {
      if (pausedRef.current || fishingNode || gatherJob) return;
      sound.unlock();
      const target = findNearestInteractable();
      if (!target) {
        anim.play(AnimState.INTERACT, true);
        return;
      }

      if (target.kind === 'npc' && target.npc) {
        anim.play(AnimState.IDLE);
        onOpenNpc(target.npc);
      } else if (target.kind === 'building' && target.building) {
        // Actually step INSIDE the building interior!
        const b = target.building;
        const layout = INTERIOR_LAYOUTS[b.facility];
        activeInterior = {
          buildingId: b.id,
          buildingName: b.name,
          facility: b.facility,
          returnX: b.x,
          returnY: b.y + b.h * 0.45 + 34,
        };
        intPlayerX = 0;
        intPlayerY = layout.height * 0.5 - 38;
        interiorCooldown = 0.45;
        anim.setDirection(Direction8.N);
        anim.play(AnimState.IDLE);
        sound.playStep();
      } else if (target.kind === 'interior_exit' && activeInterior) {
        rpg.data.playerX = activeInterior.returnX;
        rpg.data.playerY = activeInterior.returnY;
        activeInterior = null;
        interiorCooldown = 0.45;
        anim.setDirection(Direction8.S);
        anim.play(AnimState.IDLE);
        sound.playStep();
      } else if (target.kind === 'interior_prop' && target.interiorProp?.interact && activeInterior) {
        const act = target.interiorProp.interact;
        if (act.kind === 'facility' && act.facility) {
          onOpenFacility(act.facility);
        } else if (act.kind === 'rest') {
          const { derived } = rpg.getTotalStats();
          rpg.data.hp = derived.maxHp;
          rpg.data.mp = derived.maxMp;
          rpg.data.stamina = derived.maxStamina;
          sound.playHeal();
          vfx.emitHealAura(intPlayerX, intPlayerY);
          vfx.emitText(intPlayerX, intPlayerY - 24, '완전 회복!', '#86efac');
        } else if (act.kind === 'chest') {
          const cid = `int_${activeInterior.buildingId}_${act.chestIdSuffix ?? 'c'}`;
          const items = act.itemId ? [{ itemId: act.itemId, qty: 1 }] : [];
          rpg.openChest(cid, `${activeInterior.buildingName} 상자`, act.gold ?? 20, items);
          sound.playHeal();
          vfx.emitHitSparks(target.interiorProp.x, target.interiorProp.y, 12, true);
        } else if (act.kind === 'lore' || act.kind === 'warm') {
          if (act.kind === 'warm') vfx.emitHitSparks(target.interiorProp.x, target.interiorProp.y - 6, 8, false);
          vfx.emitText(intPlayerX, intPlayerY - 26, act.message ?? '따뜻합니다.', '#fde68a');
        }
      } else if (target.kind === 'gather' && target.gatherNode) {
        if (target.gatherNode.kind === 'fish') {
          fishingNode = target.gatherNode;
          anim.play(AnimState.IDLE);
          onStartFishing(target.gatherNode);
        } else {
          gatherJob = { node: target.gatherNode, elapsed: 0, duration: 1.15 };
          sound.playSwing(false);
          anim.play(target.gatherNode.kind === 'herb' ? AnimState.PICKUP : AnimState.ATTACK_01, true);
        }
      } else if (target.kind === 'chest' && target.chest) {
        if (target.chest.sealed) {
          vfx.emitText(rpg.data.playerX, rpg.data.playerY, '봉인됨! 룬 스위치를 작동하세요', '#fca5a5');
          return;
        }
        anim.play(AnimState.PICKUP, true);
        sound.playHeal();
        rpg.openChest(target.chest.id, target.chest.name, target.chest.gold, target.chest.items);
        vfx.emitHealAura(rpg.data.playerX, rpg.data.playerY);
      } else if (target.kind === 'switch' && target.switchDef) {
        anim.play(AnimState.INTERACT, true);
        sound.playParry();
        rpg.activateSwitch(target.switchDef.id);
        vfx.emitSkillBurst(rpg.data.playerX, rpg.data.playerY, '#fbbf24');
      } else if (target.kind === 'portal' && target.portal) {
        sound.playCast();
        if (target.portal.targetType === 'dungeon') {
          rpg.enterDungeon(target.portal.targetId);
        } else {
          rpg.travelToRegion(target.portal.targetId as typeof rpg.data.regionId);
        }
      } else if (target.kind === 'waygate') {
        sound.playCast();
        onOpenWaygate?.();
      } else if (target.kind === 'exit_dungeon') {
        sound.playCast();
        rpg.exitDungeon();
      }
    };

    const startMeleeAttack = () => {
      if (pausedRef.current || isDead || fishingNode || gatherJob) return;
      if (rpg.data.stamina < 8 || anim.isMovementLocked()) return;
      const st = comboStep === 0 ? AnimState.ATTACK_01 : comboStep === 1 ? AnimState.ATTACK_02 : AnimState.ATTACK_03;
      comboStep = (comboStep + 1) % 3;
      comboReset = 0.8;
      attackHitDone = false;
      rpg.data.stamina = Math.max(0, rpg.data.stamina - 10);
      sound.playSwing(st === AnimState.ATTACK_03);
      anim.play(st, true);
      const eqWep = rpg.data.equipment.weapon;
      const wepDef = eqWep ? ITEMS[eqWep.itemId] : null;
      const dv = DIRECTION_META[anim.dir];
      vfx.emitSlashTrail(
        rpg.data.playerX,
        rpg.data.playerY,
        Math.atan2(dv.vy, dv.vx),
        52,
        st === AnimState.ATTACK_01 ? 'slash_right' : st === AnimState.ATTACK_02 ? 'slash_up' : 'slash_down'
      );

      // Equipped tool interactive gathering directly on swing!
      if (!rpg.currentDungeon && wepDef?.weaponStyle) {
        const px = rpg.data.playerX;
        const py = rpg.data.playerY;
        const inW = isPointInWater(rpg.currentRegion, px, py);

        const fNearChunks = rpg.currentRegion.id === 'arden' ? getFrontierChunksInRect(rpg.currentRegion, px - 120, py - 120, px + 120, py + 120) : [];
        const allGatherNodes = [...rpg.currentRegion.gatherNodes, ...fNearChunks.flatMap((c) => c.gatherNodes)];
        const allLandmarks = [...(rpg.currentRegion.landmarks ?? []), ...fNearChunks.flatMap((c) => c.landmarks)];

        if (wepDef.weaponStyle === 'axe') {
          const nearTreeNode = allGatherNodes.find(
            (gn) => gn.kind === 'tree' && (nodeCooldowns.get(gn.id) ?? 0) <= 0 && Math.hypot(gn.x - px, gn.y - py) < 86
          );
          if (nearTreeNode) {
            rpg.recordGather(nearTreeNode.itemId, 2, nearTreeNode.xpReward + 6, false);
            nodeCooldowns.set(nearTreeNode.id, nearTreeNode.respawnSec);
            vfx.emitHitSparks(nearTreeNode.x, nearTreeNode.y - 16, 10, false);
            vfx.emitText(nearTreeNode.x, nearTreeNode.y - 26, '벌목 +2', '#fde68a');
          } else if (digCooldown <= 0) {
            const nearWildTree = allLandmarks.find(
              (lm) => (lm.kind === 'tree' || lm.kind === 'elven_tree' || lm.kind === 'snow_pine') && Math.hypot(lm.x - px, lm.y - py) < 76
            );
            if (nearWildTree) {
              digCooldown = 2.6;
              rpg.recordGather(nearWildTree.kind === 'snow_pine' ? 'frost_pine' : 'oak_wood', 1, 10, false);
              vfx.emitHitSparks(nearWildTree.x, nearWildTree.y - 14, 8, false);
              vfx.emitText(nearWildTree.x, nearWildTree.y - 24, '목재 +1', '#fde68a');
            }
          }
        } else if (wepDef.weaponStyle === 'pickaxe') {
          const nearOre = allGatherNodes.find(
            (gn) => gn.kind === 'ore' && (nodeCooldowns.get(gn.id) ?? 0) <= 0 && Math.hypot(gn.x - px, gn.y - py) < 86
          );
          if (nearOre) {
            rpg.recordGather(nearOre.itemId, 2, nearOre.xpReward + 8, false);
            nodeCooldowns.set(nearOre.id, nearOre.respawnSec);
            vfx.emitHitSparks(nearOre.x, nearOre.y - 8, 12, true);
            vfx.emitText(nearOre.x, nearOre.y - 20, '채광 +2', '#93c5fd');
          }
        } else if (wepDef.weaponStyle === 'shovel' && !inW && digCooldown <= 0) {
          digCooldown = 3.2;
          vfx.emitFootstepDust(px + dv.vx * 24, py + dv.vy * 18);
          const roll = Math.random();
          if (roll < 0.35) {
            rpg.data.gold += 14;
            vfx.emitText(px, py - 18, '발굴! +14 G', '#fbbf24');
          } else if (roll < 0.65) {
            rpg.addItem('iron_ore', 1);
            vfx.emitText(px, py - 18, '발굴! 철광석', '#cbd5e1');
          } else if (roll < 0.92) {
            rpg.addItem('blood_herb', 1);
            vfx.emitText(px, py - 18, '발굴! 붉은 약초', '#86efac');
          } else {
            rpg.addItem('silver_ore', 1);
            vfx.emitText(px, py - 18, '희귀 발굴! 은광석', '#7dd3fc');
          }
        }
      }
    };

    const castSkill = () => {
      if (pausedRef.current || isDead || fishingNode || gatherJob) return;
      if (rpg.data.mp < 24 || anim.isMovementLocked()) return;
      rpg.data.mp -= 24;
      attackHitDone = false;
      sound.playCast();
      anim.play(AnimState.CAST_SKILL, true);
      vfx.emitSkillBurst(rpg.data.playerX, rpg.data.playerY, '#dc2626');
    };

    const useQuickPotion = () => {
      if (isDead) return;
      const idx = rpg.data.inventory.findIndex((i) => i.itemId === 'crimson_flask' || i.itemId === 'greater_blood_potion' || i.itemId === 'grilled_trout');
      if (idx === -1) return;
      if (rpg.useItem(idx)) {
        sound.playHeal();
        vfx.emitHealAura(rpg.data.playerX, rpg.data.playerY);
        anim.play(AnimState.DRINK_POTION, true);
      }
    };

    const triggerDodge = () => {
      if (pausedRef.current || isDead || fishingNode || gatherJob) return;
      if (rpg.data.stamina < 15 || anim.isMovementLocked()) return;
      rpg.data.stamina -= 15;
      invulnSec = 0.34;
      sound.playDodge();
      anim.play(AnimState.DODGE, true);
    };

    onReadyHandle({
      interact: triggerInteract,
      castSkill,
      useQuickPotion,
      attack: startMeleeAttack,
      setBlocking: (active) => {
        if (pausedRef.current || isDead) return;
        if (active) {
          anim.play(AnimState.BLOCK);
        } else if (anim.state === AnimState.BLOCK) {
          anim.play(AnimState.IDLE);
        }
      },
      dodge: triggerDodge,
      setVirtualMove: (dx, dy) => {
        vMoveX = Number.isFinite(dx) ? Math.max(-1, Math.min(1, dx)) : 0;
        vMoveY = Number.isFinite(dy) ? Math.max(-1, Math.min(1, dy)) : 0;
      },
      completeFishing: (success, node) => {
        fishingNode = null;
        if (success) {
          sound.playHeal();
          rpg.recordGather(node.itemId, 1, node.xpReward, true);
          vfx.emitHealAura(rpg.data.playerX, rpg.data.playerY);
          nodeCooldowns.set(node.id, node.respawnSec);
        } else {
          vfx.emitText(rpg.data.playerX, rpg.data.playerY, '물고기를 놓쳤습니다', '#94a3b8');
        }
      },
      cancelFishing: () => {
        fishingNode = null;
      },
      respawn: () => {
        const { derived } = rpg.getTotalStats();
        isDead = false;
        activeInterior = null;
        fishingNode = null;
        gatherJob = null;
        vMoveX = 0;
        vMoveY = 0;
        onGatherProgress(null);
        rpg.data.dungeonId = null;
        rpg.data.regionId = 'arden';
        rpg.data.playerX = 0;
        rpg.data.playerY = 95;
        rpg.data.hp = derived.maxHp;
        rpg.data.mp = derived.maxMp;
        rpg.data.stamina = derived.maxStamina;
        camX = 0;
        camY = 95;
        invulnSec = 2.5;
        playerFlash = 0;
        tripTimer = 0;
        wasSwimming = false;
        anim.setDirection(Direction8.S);
        anim.play(AnimState.IDLE, true);
        vfx.emitHealAura(0, 95);
        sound.playHeal();
        remoteClientRef.current?.sendState(buildBroadcastState(false), true);
        onHudTick();
      },
    });

    anim.onEvent((e) => {
      if (e.type === 'step') {
        sound.playStep();
        vfx.emitFootstepDust(rpg.data.playerX, rpg.data.playerY);
      } else if (e.type === 'complete') {
        if (e.state !== AnimState.IDLE && e.state !== AnimState.WALK && e.state !== AnimState.RUN && e.state !== AnimState.SPRINT) {
          anim.play(AnimState.IDLE);
        }
      }
    });

    const resize = () => {
      const parent = canvas.parentElement;
      if (!parent) return;
      const rect = parent.getBoundingClientRect();
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.max(320, Math.floor(rect.width * dpr));
      canvas.height = Math.max(240, Math.floor(rect.height * dpr));
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.imageSmoothingEnabled = false;
    };
    const ro = new ResizeObserver(resize);
    if (canvas.parentElement) ro.observe(canvas.parentElement);
    resize();

    const onKeyDown = (e: KeyboardEvent) => {
      if (pausedRef.current || isDead) return;
      if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.code)) {
        e.preventDefault();
      }
      const isNew = !keys.has(e.code);
      keys.add(e.code);
      if (!isNew) return;
      if (e.code === 'KeyE') triggerInteract();
      else if (e.code === 'Space') triggerDodge();
      else if (e.code === 'KeyQ') castSkill();
      else if (e.code === 'Digit1') useQuickPotion();
    };
    const onKeyUp = (e: KeyboardEvent) => keys.delete(e.code);
    const onMouseDown = (e: MouseEvent) => {
      if (pausedRef.current || isDead || e.target !== canvas) return;
      sound.unlock();
      if (e.button === 0) startMeleeAttack();
      else if (e.button === 2) anim.play(AnimState.BLOCK);
    };
    const onMouseUp = (e: MouseEvent) => {
      if (e.button === 2 && anim.state === AnimState.BLOCK) anim.play(AnimState.IDLE);
    };
    const onContext = (e: MouseEvent) => {
      if (e.target === canvas) e.preventDefault();
    };

    window.addEventListener('keydown', onKeyDown, { passive: false });
    window.addEventListener('keyup', onKeyUp);
    window.addEventListener('mousedown', onMouseDown);
    window.addEventListener('mouseup', onMouseUp);
    window.addEventListener('contextmenu', onContext);

    let rafId = 0;
    let lastNow = performance.now();
    let hudTimer = 0;
    let afterimageTimer = 0;

    const tick = (now: number) => {
      const dt = Math.min(0.05, Math.max(0.001, (now - lastNow) / 1000));
      lastNow = now;

      syncMonstersForZone();
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const viewW = canvas.width / dpr;
      const viewH = canvas.height / dpr;

      if (!pausedRef.current) {
        // Gentle real-time world clock (approx 2 game mins per real second)
        rpg.advanceClock(dt * 2.0);
        const { derived } = rpg.getTotalStats();

        // Catch external save loads where HP might be 0 or restored above 0
        if (!isDead && rpg.data.hp <= 0) {
          triggerPlayerDeath();
        } else if (isDead && rpg.data.hp > 0) {
          isDead = false;
        }

        // Cooldowns
        for (const [id, cd] of Array.from(nodeCooldowns.entries())) {
          if (cd - dt <= 0) nodeCooldowns.delete(id);
          else nodeCooldowns.set(id, cd - dt);
        }

        playerFlash = Math.max(0, playerFlash - dt);
        invulnSec = Math.max(0, invulnSec - dt);
        digCooldown = Math.max(0, digCooldown - dt);
        tripTimer = Math.max(0, tripTimer - dt);
        tripCooldown = Math.max(0, tripCooldown - dt);
        interiorCooldown = Math.max(0, interiorCooldown - dt);
        comboReset = Math.max(0, comboReset - dt);
        if (comboReset <= 0) comboStep = 0;

        // Regen (only when alive)
        if (!isDead) {
          if (!anim.isMovementLocked()) {
            rpg.data.stamina = Math.min(derived.maxStamina, rpg.data.stamina + 26 * dt);
          }
          rpg.data.mp = Math.min(derived.maxMp, rpg.data.mp + 2.6 * dt);
        }

        // Timed gathering action
        if (gatherJob) {
          gatherJob.elapsed += dt;
          onGatherProgress({
            label: gatherJob.node.name,
            progress: Math.min(1, gatherJob.elapsed / gatherJob.duration),
          });
          if (gatherJob.elapsed >= gatherJob.duration) {
            const gn = gatherJob.node;
            const qty = gn.qtyMin + Math.floor(Math.random() * (gn.qtyMax - gn.qtyMin + 1));
            rpg.recordGather(gn.itemId, qty, gn.xpReward, false);
            vfx.emitHitSparks(gn.x, gn.y, 10, false);
            nodeCooldowns.set(gn.id, gn.respawnSec);
            gatherJob = null;
            onGatherProgress(null);
          }
        }

        // Player movement (merges keyboard + mobile analog virtual joystick)
        let dx = 0;
        let dy = 0;
        let virtualTilt = 0;
        if (!isDead && !fishingNode && !gatherJob) {
          if (keys.has('KeyA') || keys.has('ArrowLeft')) dx -= 1;
          if (keys.has('KeyD') || keys.has('ArrowRight')) dx += 1;
          if (keys.has('KeyW') || keys.has('ArrowUp')) dy -= 1;
          if (keys.has('KeyS') || keys.has('ArrowDown')) dy += 1;
          virtualTilt = Math.hypot(vMoveX, vMoveY);
          if (virtualTilt > 0.1) {
            dx += vMoveX;
            dy += vMoveY;
          }
        }
        const len = Math.hypot(dx, dy);
        if (len > 0) {
          dx /= len;
          dy /= len;
        }
        const analogSprint = virtualTilt > 0.88;

        // Interior room movement & doorway auto-exit
        if (activeInterior) {
          const layout = INTERIOR_LAYOUTS[activeInterior.facility];
          const hh = layout.height * 0.5;
          if (!anim.isMovementLocked() && len > 0) {
            const shift = keys.has('ShiftLeft') || keys.has('ShiftRight') || analogSprint;
            const spd = (shift ? 175 : 128) * derived.moveSpeedMult;
            intPlayerX += dx * spd * dt;
            intPlayerY += dy * spd * dt * 0.85;
            anim.setDirection(vectorToDirection8(dx, dy));
            anim.play(shift ? AnimState.RUN : AnimState.WALK);
          } else if (anim.state === AnimState.WALK || anim.state === AnimState.RUN || anim.state === AnimState.SPRINT) {
            anim.play(AnimState.IDLE);
          }
          const iRes = resolveInteriorObstacles(intPlayerX, intPlayerY, 13);
          intPlayerX = iRes.x;
          intPlayerY = iRes.y;
          // Auto-exit smoothly when walking straight onto the open bottom doorway
          if (interiorCooldown <= 0 && Math.abs(intPlayerX) < 34 && intPlayerY > hh - 2) {
            rpg.data.playerX = activeInterior.returnX;
            rpg.data.playerY = activeInterior.returnY;
            activeInterior = null;
            interiorCooldown = 0.45;
            anim.setDirection(Direction8.S);
            anim.play(AnimState.IDLE);
            sound.playStep();
          }
        } else {
          const nowSwimming = !rpg.currentDungeon && isPointInWater(rpg.currentRegion, rpg.data.playerX, rpg.data.playerY);
          if (nowSwimming !== wasSwimming) {
            wasSwimming = nowSwimming;
            vfx.emitHitSparks(rpg.data.playerX, rpg.data.playerY - 4, 8, true);
          }

          const lunge = anim.getLungeSpeed();
          if (tripTimer > 0) {
            // Brief comical tumble slide forward before getting back up
            const dv = DIRECTION_META[anim.dir];
            const slide = (tripTimer / 0.72) * 58;
            rpg.data.playerX += dv.vx * slide * dt;
            rpg.data.playerY += dv.vy * slide * dt * 0.75;
          } else if (lunge > 0) {
            const dv = DIRECTION_META[anim.dir];
            rpg.data.playerX += dv.vx * lunge * dt * (nowSwimming ? 0.52 : 0.72);
            rpg.data.playerY += dv.vy * lunge * dt * (nowSwimming ? 0.4 : 0.56);
          } else if (!anim.isMovementLocked() && !fishingNode && !gatherJob) {
            if (len > 0) {
              const shift = keys.has('ShiftLeft') || keys.has('ShiftRight') || analogSprint;
              sprintHold = shift && !nowSwimming ? sprintHold + dt : 0;
              const isSprint = shift && !nowSwimming && sprintHold > 0.85 && rpg.data.stamina > 6;
              const baseSpd = nowSwimming ? 94 : isSprint ? 240 : shift ? 185 : 132;
              const spd = baseSpd * derived.moveSpeedMult;
              if (isSprint) rpg.data.stamina = Math.max(0, rpg.data.stamina - 8 * dt);
              rpg.data.playerX += dx * spd * dt;
              rpg.data.playerY += dy * spd * dt * 0.82;
              anim.setDirection(vectorToDirection8(dx, dy));
              anim.play(nowSwimming ? AnimState.WALK : isSprint ? AnimState.SPRINT : shift ? AnimState.RUN : AnimState.WALK);

              // Stepping on a loose trail stone causes the character to trip & fall!
              if (!rpg.currentDungeon && rpg.currentRegion.id === 'arden' && !nowSwimming && tripCooldown <= 0) {
                const fTrip = getFrontierChunksInRect(
                  rpg.currentRegion,
                  rpg.data.playerX - 40,
                  rpg.data.playerY - 40,
                  rpg.data.playerX + 40,
                  rpg.data.playerY + 40
                ).flatMap((c) => c.tripStones);
                const allStones = [...ARDEN_TRIP_STONES, ...fTrip];
                for (const st of allStones) {
                  if (Math.hypot(rpg.data.playerX - st.x, rpg.data.playerY - st.y) < st.r + 5) {
                    tripTimer = 0.72;
                    tripCooldown = 2.8;
                    sound.playHit(false);
                    vfx.emitFootstepDust(rpg.data.playerX, rpg.data.playerY);
                    vfx.emitText(rpg.data.playerX, rpg.data.playerY - 22, '앗! 돌에 걸렸다!', '#fde68a');
                    break;
                  }
                }
              }
            } else {
              sprintHold = 0;
              if (anim.state === AnimState.WALK || anim.state === AnimState.RUN || anim.state === AnimState.SPRINT) {
                anim.play(AnimState.IDLE);
              }
            }
          }

          // Solid sliding obstacle collision (buildings, walls, fountain, boulders, shrines...)
          const resolved = resolveObstacles(rpg.data.playerX, rpg.data.playerY, 14);
          rpg.data.playerX = resolved.x;
          rpg.data.playerY = resolved.y;

          // Clamp ONLY inside enclosed dungeons or side regions — the main continent is ENDLESS!
          if (rpg.currentDungeon || rpg.currentRegion.id !== 'arden') {
            const mapW = rpg.currentDungeon ? rpg.currentDungeon.width : rpg.currentRegion.width;
            const mapH = rpg.currentDungeon ? rpg.currentDungeon.height : rpg.currentRegion.height;
            rpg.data.playerX = Math.max(-mapW * 0.5 + 36, Math.min(mapW * 0.5 - 36, rpg.data.playerX));
            rpg.data.playerY = Math.max(-mapH * 0.5 + 36, Math.min(mapH * 0.5 - 36, rpg.data.playerY));
          }
        }

        // Afterimages
        if (anim.state === AnimState.DODGE || anim.state === AnimState.SPRINT) {
          afterimageTimer -= dt;
          if (afterimageTimer <= 0) {
            afterimageTimer = 0.05;
            vfx.emitAfterimage(rpg.data.playerX, rpg.data.playerY, anim.state, anim.dir, anim.frame, '#991b1b');
          }
        }

        anim.update(dt);

        // Player attack hitbox check (overworld/dungeon only — safe inside buildings!)
        const def = ANIMATION_DEFS[anim.state];
        if (!activeInterior && !attackHitDone && def.hitbox && anim.frame >= def.hitbox.startFrame) {
          attackHitDone = true;
          const isSkill = anim.state === AnimState.CAST_SKILL;
          const reach = isSkill ? 115 : 74;
          const dv = DIRECTION_META[anim.dir];
          const cx = isSkill ? rpg.data.playerX : rpg.data.playerX + dv.vx * 36;
          const cy = isSkill ? rpg.data.playerY : rpg.data.playerY + dv.vy * 30;
          for (const m of monsters) {
            if (m.dead) continue;
            if (Math.hypot(m.x - cx, m.y - cy) <= reach) {
              const isCrit = Math.random() * 100 < derived.critChance;
              const baseDmg = isSkill ? derived.magic * 2.2 : derived.atk * (anim.state === AnimState.ATTACK_03 ? 1.55 : 1.0);
              const dmg = Math.max(4, Math.round(baseDmg * (isCrit ? 1.6 : 1)));
              m.hp -= dmg;
              m.hitFlash = 0.14;
              const push = Math.max(1, Math.hypot(m.x - rpg.data.playerX, m.y - rpg.data.playerY));
              m.vx = ((m.x - rpg.data.playerX) / push) * 140;
              m.vy = ((m.y - rpg.data.playerY) / push) * 100;
              sound.playHit(isCrit || isSkill);
              vfx.emitHitSparks(m.x, m.y, isCrit ? 16 : 9, false);
              vfx.emitText(m.x, m.y, isCrit ? `${dmg}!` : `${dmg}`, isCrit ? '#fbbf24' : '#f8fafc');
              if (m.hp <= 0) {
                m.dead = true;
                m.respawnTimer = m.tier === 'boss' ? 999 : 22;
                if (m.id.startsWith('fm_')) {
                  frontierKilledAt.set(m.id, m.tier === 'boss' ? 120 : 28);
                }
                vfx.emitDeathAsh(m.x, m.y);
                rpg.recordMonsterKill(m.monsterId, m.name, m.xp, m.gold, m.tier === 'boss');
                for (const dr of m.drops) {
                  if (Math.random() <= dr.chance) rpg.addItem(dr.itemId, dr.qty);
                }
              }
            }
          }
        }

        // Stream deterministic infinite frontier monsters around the player
        if (!activeInterior) {
          syncFrontierMonsters(dt);
        }

        // Natural Organic Monster AI (paused safely while player is inside a building interior!)
        if (!activeInterior) {
          for (const m of monsters) {
          if (m.hitFlash > 0) m.hitFlash = Math.max(0, m.hitFlash - dt);
          if (m.dead) {
            if (m.tier !== 'boss') {
              m.respawnTimer -= dt;
              if (m.respawnTimer <= 0) {
                m.dead = false;
                m.hp = m.maxHp;
                m.x = m.homeX;
                m.y = m.homeY;
                m.wanderX = m.homeX;
                m.wanderY = m.homeY;
              }
            }
            continue;
          }

          m.x += m.vx * dt;
          m.y += m.vy * dt;
          m.vx *= Math.pow(0.05, dt);
          m.vy *= Math.pow(0.05, dt);

          const dist = Math.hypot(rpg.data.playerX - m.x, rpg.data.playerY - m.y);
          const homeDist = Math.hypot(m.x - m.homeX, m.y - m.homeY);
          m.attackCooldown = Math.max(0, m.attackCooldown - dt);

          let moveX = 0;
          let moveY = 0;
          if (m.windupTimer > 0) {
            m.windupTimer -= dt;
            m.facingLeft = rpg.data.playerX < m.x;
            if (m.windupTimer <= 0 && dist <= 72 && invulnSec <= 0 && !isDead) {
              const dmg = Math.max(2, Math.round(m.atk - derived.def * 0.35));
              if (anim.state === AnimState.BLOCK) {
                const blockedDmg = Math.round(dmg * 0.25);
                rpg.data.hp = Math.max(0, rpg.data.hp - blockedDmg);
                sound.playBlock();
                vfx.emitHitSparks(rpg.data.playerX, rpg.data.playerY, 8, true);
                vfx.emitText(rpg.data.playerX, rpg.data.playerY, blockedDmg > 0 ? `방어 -${blockedDmg}` : '방어', '#cbd5e1');
              } else {
                rpg.data.hp = Math.max(0, rpg.data.hp - dmg);
                playerFlash = 0.16;
                invulnSec = 0.5;
                sound.playHit(false);
                vfx.emitText(rpg.data.playerX, rpg.data.playerY, `-${dmg}`, '#ff4d6d');
              }
              if (rpg.data.hp <= 0) {
                triggerPlayerDeath();
              }
            }
          } else if (!isDead && dist < 245 && dist > 48 && homeDist < 420) {
            // Smooth chase steering
            const spd = m.tier === 'boss' ? 62 : 50;
            moveX = ((rpg.data.playerX - m.x) / dist) * spd;
            moveY = ((rpg.data.playerY - m.y) / dist) * spd;
          } else if (!isDead && dist <= 56 && m.attackCooldown <= 0) {
            m.windupTimer = 0.55;
            m.attackCooldown = 1.9;
          } else {
            // Calm natural wandering/patrolling around home territory
            m.wanderTimer -= dt;
            if (m.wanderTimer <= 0) {
              m.wanderTimer = 2.0 + Math.random() * 2.8;
              const ang = Math.random() * Math.PI * 2;
              const rad = m.tier === 'boss' ? 35 + Math.random() * 45 : 30 + Math.random() * 80;
              m.wanderX = m.homeX + Math.cos(ang) * rad;
              m.wanderY = m.homeY + Math.sin(ang) * rad * 0.72;
            }
            const wdx = m.wanderX - m.x;
            const wdy = m.wanderY - m.y;
            const wDist = Math.hypot(wdx, wdy);
            if (wDist > 8) {
              const pSpd = homeDist > 360 ? 54 : 22;
              moveX = (wdx / wDist) * pSpd;
              moveY = (wdy / wDist) * pSpd;
            }
          }

          if (Math.abs(moveX) > 2) m.facingLeft = moveX < 0;
          const nextX = m.x + moveX * dt;
          const nextY = m.y + moveY * dt;
          if (rpg.currentDungeon || !isPointInWater(rpg.currentRegion, nextX, nextY)) {
            const mRes = resolveObstacles(nextX, nextY, 16);
            m.x = mRes.x;
            m.y = mRes.y;
          } else {
            // Gently steer monster away from deep water back toward home
            m.wanderX = m.homeX;
            m.wanderY = m.homeY;
            m.wanderTimer = 1.0;
            }
          }
        }

        // Update context prompt
        activePrompt = findNearestInteractable();
        const label = activePrompt?.label ?? '';
        if (label !== lastPromptLabel) {
          lastPromptLabel = label;
          onInteractPrompt(activePrompt);
        }
      }

      // Smoothly interpolate all remote players & broadcast local state to shared server
      const rClient = remoteClientRef.current;
      rClient?.interpolate(dt);
      const localSwimming =
        !activeInterior &&
        !rpg.currentDungeon &&
        isPointInWater(rpg.currentRegion, rpg.data.playerX, rpg.data.playerY);
      if (rClient && !titleModeRef.current) {
        rClient.sendState(buildBroadcastState(localSwimming));
      }
      const remoteList = rClient ? Array.from(rClient.remotes.values()) : undefined;

      renderer.update(dt);
      interiorRenderer.update(dt);
      vfx.update(dt);

      if (activeInterior) {
        interiorRenderer.render(
          ctx,
          viewW,
          viewH,
          rpg,
          {
            interior: activeInterior,
            playerX: intPlayerX,
            playerY: intPlayerY,
            playerState: anim.state,
            playerDir: anim.dir,
            playerFrame: anim.frame,
            playerFlash,
          },
          loader,
          vfx
        );
      } else {
        // Cinematic camera pan on title screen, silky lerp follow in gameplay
        if (titleModeRef.current) {
          titleTime += dt;
          camX = Math.sin(titleTime * 0.14) * 960;
          camY = -120 + Math.cos(titleTime * 0.11) * 140;
        } else {
          const lerp = 1 - Math.exp(-8.5 * dt);
          camX += (rpg.data.playerX - camX) * lerp;
          camY += (rpg.data.playerY - camY) * lerp;
        }

        const playerMoving =
          !isDead &&
          (anim.state === AnimState.WALK ||
            anim.state === AnimState.RUN ||
            anim.state === AnimState.SPRINT);

        renderer.render(
          ctx,
          viewW,
          viewH,
          rpg,
          {
            playerX: rpg.data.playerX,
            playerY: rpg.data.playerY,
            playerZ: 0,
            playerState: anim.state,
            playerDir: anim.dir,
            playerFrame: anim.frame,
            playerFlash,
            playerSwimming: localSwimming,
            playerMoving,
            playerTripTimer: tripTimer,
            playerIsDead: isDead,
            remotePlayers: remoteList,
            cameraX: camX,
            cameraY: camY,
            fishingActive: Boolean(fishingNode),
            fishingBobX: fishingNode ? fishingNode.x : 0,
            fishingBobY: fishingNode ? fishingNode.y + 18 : 0,
            nodeCooldowns,
            monsters,
          },
          loader,
          vfx
        );
      }

      // Dynamic zone name check (shows building interior name when inside!)
      const zName = activeInterior
        ? `${rpg.currentRegion.name} · ${activeInterior.buildingName}`
        : renderer.getCurrentZoneName(rpg, rpg.data.playerX, rpg.data.playerY);
      if (zName !== lastZoneName) {
        lastZoneName = zName;
        onZoneChange?.(zName);
      }

      // Engaged boss banner check
      if (!titleModeRef.current && onBossBanner) {
        let nearBoss: LiveMonster | null = null;
        for (const m of monsters) {
          if (m.dead || m.tier !== 'boss') continue;
          if (Math.hypot(m.x - rpg.data.playerX, m.y - rpg.data.playerY) < 420) {
            nearBoss = m;
            break;
          }
        }
        const bKey = nearBoss ? `${nearBoss.id}_${Math.round(nearBoss.hp)}` : '';
        if (bKey !== lastBossKey) {
          lastBossKey = bKey;
          onBossBanner(
            nearBoss
              ? { name: nearBoss.name, hp: nearBoss.hp, maxHp: nearBoss.maxHp, tier: 'boss' }
              : null
          );
        }
      }

      // Update live minimap
      const mini = minimapCanvasRef.current;
      if (mini) {
        const mctx = mini.getContext('2d');
        if (mctx) {
          renderer.renderMinimap(mctx, mini.width, rpg, rpg.data.playerX, rpg.data.playerY, monsters, remoteList);
        }
      }

      hudTimer += dt;
      if (hudTimer >= 0.14) {
        hudTimer = 0;
        onHudTick();
      }

      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);

    return () => {
      cancelAnimationFrame(rafId);
      ro.disconnect();
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('mousedown', onMouseDown);
      window.removeEventListener('mouseup', onMouseUp);
      window.removeEventListener('contextmenu', onContext);
    };
  }, [rpg, loader, sound]);

  return (
    <canvas
      ref={canvasRef}
      style={{ touchAction: 'none' }}
      className="w-full h-full block cursor-crosshair pixelated select-none touch-none"
      aria-label="PROJECT ECLIPSE RPG open world canvas"
    />
  );
}
