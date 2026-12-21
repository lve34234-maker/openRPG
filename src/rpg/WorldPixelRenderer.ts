/**
 * PROJECT ECLIPSE — HD Pixel Art World & Village Renderer
 * Renders rich 2D quarter-view biomes, cobbled roads, shimmering water ponds,
 * detailed timber-framed village facilities (with glowing night windows and
 * hanging role signboards), trees, ore veins, herbs, fishing piers, dungeon
 * rune puzzles, chests, NPCs with schedules/quest icons, monsters, Y-sorted
 * THE NAMELESS sprite, day/night atmospheric lighting, and live minimap.
 */

import { AnimState, CHARACTER_PIVOT_X, CHARACTER_PIVOT_Y, Direction8 } from '../game/data/namelessCharacterData.ts';
import { SpriteSheetLoader } from '../game/SpriteSheetLoader.ts';
import { VfxSystem } from '../game/VfxSystem.ts';
import { ITEMS } from './data/itemsAndRecipes.ts';
import { NPCS } from './data/npcsAndQuests.ts';
import { RpgStateManager } from './RpgStateManager.ts';
import {
  getBuildingSprite,
  getChestSprite,
  getDungeonArchSprite,
  getFountainSprite,
  getGatherNodeSprite,
  getLampSprite,
  getSwitchObeliskSprite,
  getTreeSprite,
} from './pixel/BuildingAndPropSprites.ts';
import { drawHdCharacterWithWeapon, ensureHdSpritesLoaded } from './pixel/HdSpriteAssets.ts';
import {
  getMonsterSpriteFrames,
  getNpcSpriteFrames,
  MONSTER_PIVOT_X,
  MONSTER_PIVOT_Y,
  NPC_PIVOT_X,
  NPC_PIVOT_Y,
} from './pixel/NpcAndMonsterSprites.ts';
import { getFrontierChunksInRect, getFrontierZoneLabel } from './pixel/InfiniteFrontier.ts';
import { ARDEN_TRIP_STONES, getRiverCenterY, SeamlessTerrainEngine } from './pixel/SeamlessTerrainEngine.ts';
import {
  getAncientShrineSprite,
  getBanditTentSprite,
  getBarricadeSprite,
  getBoulderSprite,
  getCampfireFrames,
  getElvenTreeSprite,
  getFenceSprite,
  getHayBaleSprite,
  getObsidianSpireSprite,
  getRuinedChapelSprite,
  getRuinedPillarSprite,
  getSignpostSprite,
  getSnowPineSprite,
  getStoneBridgeSprite,
  getVillageGateSprite,
  getWatchtowerSprite,
  getWaygateTempleSprite,
  getWindmillBladesSprite,
  getWindmillBodySprite,
} from './pixel/WorldLandmarkSprites.ts';
import { BuildingDef, DungeonDef, FacilityType, GatherNodeDef, LandmarkDef, NpcDef, RegionDef } from './types.ts';
import { RemotePlayer } from './RemotePlayerClient.ts';

export interface LiveMonster {
  id: string;
  monsterId: string;
  name: string;
  x: number;
  y: number;
  homeX: number;
  homeY: number;
  vx: number;
  vy: number;
  wanderX: number;
  wanderY: number;
  wanderTimer: number;
  facingLeft: boolean;
  bobSeed: number;
  hp: number;
  maxHp: number;
  atk: number;
  xp: number;
  gold: number;
  tier: 'normal' | 'elite' | 'boss';
  bodyColor: string;
  accentColor: string;
  drops: Array<{ itemId: string; chance: number; qty: number }>;
  hitFlash: number;
  attackCooldown: number;
  windupTimer: number;
  respawnTimer: number;
  dead: boolean;
}

export interface WorldRenderInput {
  playerX: number;
  playerY: number;
  playerZ: number;
  playerState: AnimState;
  playerDir: Direction8;
  playerFrame: number;
  playerFlash: number;
  playerSwimming: boolean;
  playerMoving: boolean;
  playerTripTimer: number;
  playerIsDead?: boolean;
  remotePlayers?: RemotePlayer[];
  cameraX?: number;
  cameraY?: number;
  fishingActive: boolean;
  fishingBobX: number;
  fishingBobY: number;
  nodeCooldowns: Map<string, number>;
  monsters: LiveMonster[];
}

const FACILITY_ICON: Record<FacilityType, string> = {
  weapon_shop: '⚔',
  armor_shop: '🛡',
  item_shop: '◈',
  inn: '⌂',
  blacksmith: '⚒',
  alchemy_shop: '⚗',
  guild: '✦',
  storage: '▤',
  house: '·',
};

export class WorldPixelRenderer {
  private time = 0;
  private tileCache = new Map<string, HTMLCanvasElement>();
  private flashCanvas: HTMLCanvasElement | null = null;
  private terrain = new SeamlessTerrainEngine();

  constructor() {
    ensureHdSpritesLoaded();
  }

  private drawTintedSprite(
    ctx: CanvasRenderingContext2D,
    sprite: HTMLCanvasElement,
    dx: number,
    dy: number,
    color: string,
    alpha: number
  ): void {
    if (!this.flashCanvas) {
      this.flashCanvas = document.createElement('canvas');
    }
    const fc = this.flashCanvas;
    if (fc.width !== sprite.width || fc.height !== sprite.height) {
      fc.width = sprite.width;
      fc.height = sprite.height;
    }
    const fctx = fc.getContext('2d');
    if (!fctx) return;
    fctx.globalCompositeOperation = 'source-over';
    fctx.clearRect(0, 0, fc.width, fc.height);
    fctx.imageSmoothingEnabled = false;
    fctx.drawImage(sprite, 0, 0);
    fctx.globalCompositeOperation = 'source-atop';
    fctx.fillStyle = color;
    fctx.fillRect(0, 0, fc.width, fc.height);
    ctx.save();
    ctx.globalAlpha = Math.max(0, Math.min(1, alpha));
    ctx.drawImage(fc, dx, dy);
    ctx.restore();
  }

  update(dt: number): void {
    this.time += dt;
  }

  private getGroundPattern(base: string, alt: string, accent: string, isDungeon: boolean): HTMLCanvasElement {
    const key = `${base}_${alt}_${accent}_${isDungeon}_v2`;
    const hit = this.tileCache.get(key);
    if (hit) return hit;

    const S = isDungeon ? 96 : 192;
    const c = document.createElement('canvas');
    c.width = S;
    c.height = S;
    const ctx = c.getContext('2d')!;
    ctx.fillStyle = base;
    ctx.fillRect(0, 0, S, S);

    if (isDungeon) {
      for (let y = 0; y < S; y += 32) {
        for (let x = 0; x < S; x += 48) {
          ctx.fillStyle = (x + y) % 64 === 0 ? base : alt;
          ctx.fillRect(x + 1, y + 1, 46, 30);
          ctx.fillStyle = 'rgba(255,255,255,0.04)';
          ctx.fillRect(x + 1, y + 1, 46, 1);
          ctx.fillStyle = 'rgba(0,0,0,0.28)';
          ctx.fillRect(x + 12, y + 10, 10, 1);
        }
      }
    } else {
      // Soft organic sunlit & shaded turf patches across the open plain
      for (let i = 0; i < 18; i++) {
        const px = (i * 59 + 17) % S;
        const py = (i * 73 + 29) % S;
        const r = 18 + (i % 4) * 10;
        ctx.fillStyle = i % 2 === 0 ? 'rgba(255, 240, 190, 0.032)' : 'rgba(6, 12, 10, 0.08)';
        ctx.beginPath();
        ctx.ellipse(px, py, r, Math.round(r * 0.62), 0, 0, Math.PI * 2);
        ctx.fill();
      }
      // Crisp pixel grass tufts & clover texture
      for (let i = 0; i < 320; i++) {
        const px = Math.floor(((i * 41 + (i % 13) * 7) % S) / 2) * 2;
        const py = Math.floor(((i * 67 + (i % 11) * 13) % S) / 2) * 2;
        ctx.fillStyle = i % 5 === 0 ? accent : alt;
        ctx.fillRect(px, py, i % 3 === 0 ? 4 : 2, 2);
      }
      // Swaying blade clusters & subtle meadow wildflowers
      for (let i = 0; i < 24; i++) {
        const gx = ((i * 83 + 11) % (S - 12)) + 6;
        const gy = ((i * 47 + 19) % (S - 12)) + 6;
        ctx.fillStyle = accent;
        ctx.fillRect(gx, gy, 2, 5);
        ctx.fillRect(gx + 3, gy + 1, 2, 4);
        if (i % 4 === 0) {
          ctx.fillStyle = i % 8 === 0 ? 'rgba(253, 224, 71, 0.55)' : 'rgba(241, 245, 249, 0.45)';
          ctx.fillRect(gx + 1, gy - 1, 2, 2);
        }
      }
    }

    this.tileCache.set(key, c);
    return c;
  }

  getCurrentZoneName(rpg: RpgStateManager, px: number, py: number): string {
    if (rpg.currentDungeon) return rpg.currentDungeon.name;
    const region = rpg.currentRegion;
    if (region.zones) {
      for (const z of region.zones) {
        if (Math.hypot(px - z.x, py - z.y) <= z.radius) return z.name;
      }
    }
    if (region.id === 'arden') return getFrontierZoneLabel(region, px, py);
    return region.name;
  }

  render(
    ctx: CanvasRenderingContext2D,
    viewW: number,
    viewH: number,
    rpg: RpgStateManager,
    input: WorldRenderInput,
    loader: SpriteSheetLoader,
    vfx: VfxSystem
  ): void {
    ctx.imageSmoothingEnabled = false;
    const region = rpg.currentRegion;
    const dungeon = rpg.currentDungeon;
    const mapW = dungeon ? dungeon.width : region.width;
    const mapH = dungeon ? dungeon.height : region.height;
    const tod = rpg.timeOfDay;
    const isDark = Boolean(dungeon) || tod === 'night' || tod === 'dusk';

    // Camera smoothly clamps near map edges while keeping player (or title pan) centered
    const focusX = input.cameraX ?? input.playerX;
    const focusY = input.cameraY ?? input.playerY;
    const camX = Math.round(focusX) - Math.round(viewW * 0.5) - vfx.offsetX;
    const camY = Math.round(focusY) - Math.round(viewH * 0.5) - vfx.offsetY;

    ctx.fillStyle = '#07080c';
    ctx.fillRect(0, 0, viewW, viewH);

    ctx.save();
    ctx.translate(-camX, -camY);

    // 1. Base ground texture — seamless multi-biome noise on main continent!
    if (!dungeon && region.id === 'arden') {
      this.terrain.renderVisible(ctx, region, camX, camY, viewW, viewH, this.time);
    } else {
      const tileCanvas = this.getGroundPattern(
        dungeon ? dungeon.floorColor : region.groundBase,
        dungeon ? dungeon.wallColor : region.groundAlt,
        dungeon ? dungeon.accentColor : region.groundAccent,
        Boolean(dungeon)
      );
      const pat = ctx.createPattern(tileCanvas, 'repeat');
      if (pat) {
        ctx.fillStyle = pat;
        ctx.fillRect(-mapW * 0.5, -mapH * 0.5, mapW, mapH);
      }
    }

    // Perimeter border ONLY inside enclosed dungeons or side regions (never on the endless continent!)
    if (dungeon || region.id !== 'arden') {
      ctx.strokeStyle = dungeon ? dungeon.accentColor : 'rgba(148, 163, 184, 0.25)';
      ctx.lineWidth = 4;
      ctx.strokeRect(-mapW * 0.5, -mapH * 0.5, mapW, mapH);
    }

    // 2. Organic lakes/ponds & flat landmarks (overworld only)
    if (!dungeon) {
      if (region.id !== 'arden') {
        this.drawRoads(ctx, region);
      }
      this.drawWaterPonds(ctx, region);
      // Draw flat ground landmarks (like the stone arch bridge spanning the river!)
      if (region.landmarks) {
        for (const lm of region.landmarks) {
          if (lm.kind === 'bridge') {
            const spr = getStoneBridgeSprite();
            ctx.imageSmoothingEnabled = false;
            ctx.drawImage(spr, Math.round(lm.x - 72), Math.round(lm.y - 68));
          }
        }
      }
      // Arden town square cobblestone plaza + loose tripping stones along trails + frontier chunks
      const visibleFrontierChunks =
        region.id === 'arden'
          ? getFrontierChunksInRect(region, camX - 180, camY - 180, camX + viewW + 180, camY + viewH + 180)
          : [];
      if (region.id === 'arden') {
        this.drawTownPlaza(ctx);
        for (const st of ARDEN_TRIP_STONES) {
          ctx.fillStyle = 'rgba(0,0,0,0.34)';
          ctx.beginPath();
          ctx.ellipse(st.x, st.y + 3, st.r, Math.round(st.r * 0.5), 0, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = '#5c6272';
          ctx.fillRect(Math.round(st.x - 6), Math.round(st.y - 3), 12, 7);
          ctx.fillStyle = '#8b93a8';
          ctx.fillRect(Math.round(st.x - 5), Math.round(st.y - 4), 9, 4);
          ctx.fillStyle = '#cbd5e1';
          ctx.fillRect(Math.round(st.x - 3), Math.round(st.y - 4), 4, 2);
        }
        for (const fc of visibleFrontierChunks) {
          for (const st of fc.tripStones) {
            ctx.fillStyle = 'rgba(0,0,0,0.34)';
            ctx.beginPath();
            ctx.ellipse(st.x, st.y + 3, st.r, Math.round(st.r * 0.5), 0, 0, Math.PI * 2);
            ctx.fill();
            ctx.fillStyle = '#5c6272';
            ctx.fillRect(Math.round(st.x - 6), Math.round(st.y - 3), 12, 7);
            ctx.fillStyle = '#8b93a8';
            ctx.fillRect(Math.round(st.x - 5), Math.round(st.y - 4), 9, 4);
            ctx.fillStyle = '#cbd5e1';
            ctx.fillRect(Math.round(st.x - 3), Math.round(st.y - 4), 4, 2);
          }
        }
      } else {
        this.drawEdgeTrees(ctx, region);
      }
    } else {
      this.drawDungeonFloorDetails(ctx, dungeon, rpg);
    }

    // 3. Portals / Dungeon Entrances / Hidden Passages
    if (!dungeon) {
      for (const p of region.portals) {
        this.drawPortal(ctx, p.x, p.y, p.label, p.targetType === 'dungeon', Boolean(p.hidden));
      }
    } else {
      this.drawPortal(ctx, 0, dungeon.height * 0.5 - 48, `${region.name}(으)로 귀환`, false, false);
    }

    // 4. Ground slash rings
    vfx.renderGroundEffects(ctx);

    // 5. Build Y-sorted draw queue
    type Item = { sortY: number; draw: () => void };
    const queue: Item[] = [];

    if (!dungeon) {
      for (const b of region.buildings) {
        queue.push({ sortY: b.y + b.h * 0.45, draw: () => this.drawBuilding(ctx, b, isDark) });
      }
      // Rich open-world landmarks (windmill, tents, campfires, ruins, gates, shrines, trees...)
      if (region.landmarks) {
        for (const lm of region.landmarks) {
          if (lm.kind === 'bridge') continue; // drawn flat beneath entities
          // Skip off-screen landmarks quickly for silky 60 FPS across vast 3200x2400 plain
          if (Math.abs(lm.x - focusX) > viewW * 0.72 + 160 || Math.abs(lm.y - focusY) > viewH * 0.72 + 160) continue;
          queue.push({ sortY: lm.y, draw: () => this.drawLandmark(ctx, lm, isDark) });
        }
      }
      // Arden town square fountain Y-sorted so player can walk behind & in front
      if (region.id === 'arden') {
        queue.push({
          sortY: 4,
          draw: () => {
            const spr = getFountainSprite();
            ctx.fillStyle = 'rgba(0,0,0,0.42)';
            ctx.beginPath();
            ctx.ellipse(0, 6, 38, 18, 0, 0, Math.PI * 2);
            ctx.fill();
            ctx.imageSmoothingEnabled = false;
            ctx.drawImage(spr, -44, -46);
            // Animated water shimmer ripples inside fountain basin
            ctx.fillStyle = 'rgba(224, 242, 254, 0.55)';
            const rOff = Math.round(Math.sin(this.time * 4) * 3);
            ctx.fillRect(-16 + rOff, -4, 8, 2);
            ctx.fillRect(8 - rOff, -2, 10, 2);
          },
        });
      }
      // Town streetlamps (cast warm amber pools at night)
      if (region.id === 'arden') {
        const lamps = [
          { x: -75, y: -55 }, { x: 75, y: -55 },
          { x: -75, y: 110 }, { x: 75, y: 110 },
          { x: 255, y: 165 }, { x: -240, y: 165 },
        ];
        for (const l of lamps) {
          queue.push({ sortY: l.y, draw: () => this.drawLampPost(ctx, l.x, l.y, isDark) });
        }
      }
      for (const gn of region.gatherNodes) {
        const cooling = (input.nodeCooldowns.get(gn.id) ?? 0) > 0;
        queue.push({ sortY: gn.y, draw: () => this.drawGatherNode(ctx, gn, cooling) });
      }
      // Endless frontier chunk content (hamlets, camps, ruins, shrines, trees, ores, herbs, chests!)
      if (region.id === 'arden') {
        const fChunks = getFrontierChunksInRect(region, camX - 180, camY - 180, camX + viewW + 180, camY + viewH + 180);
        for (const fc of fChunks) {
          for (const b of fc.buildings) {
            queue.push({ sortY: b.y + b.h * 0.45, draw: () => this.drawBuilding(ctx, b, isDark) });
          }
          for (const lm of fc.landmarks) {
            if (Math.abs(lm.x - focusX) > viewW * 0.72 + 160 || Math.abs(lm.y - focusY) > viewH * 0.72 + 160) continue;
            queue.push({ sortY: lm.y, draw: () => this.drawLandmark(ctx, lm, isDark) });
          }
          for (const gn of fc.gatherNodes) {
            const cooling = (input.nodeCooldowns.get(gn.id) ?? 0) > 0;
            queue.push({ sortY: gn.y, draw: () => this.drawGatherNode(ctx, gn, cooling) });
          }
          for (const ch of fc.chests) {
            const opened = rpg.data.openedChests.includes(ch.id);
            queue.push({ sortY: ch.y, draw: () => this.drawChest(ctx, ch.x, ch.y, ch.name, opened, Boolean(ch.hidden), false) });
          }
        }
      }
      // NPCs with real time-of-day schedules!
      const regionNpcs = Object.values(NPCS).filter((n) => n.regionId === region.id);
      for (const npc of regionNpcs) {
        const slot = npc.schedule[tod];
        queue.push({ sortY: slot.y, draw: () => this.drawNpc(ctx, npc, slot.x, slot.y, rpg) });
      }
    } else {
      // Dungeon rune puzzle switches
      for (const sw of dungeon.switches) {
        const active = rpg.data.activatedSwitches.includes(sw.id);
        queue.push({ sortY: sw.y, draw: () => this.drawDungeonSwitch(ctx, sw.x, sw.y, sw.label, active, dungeon.accentColor) });
      }
    }

    // Treasure chests
    const chests = dungeon ? dungeon.chests : region.chests;
    for (const ch of chests) {
      const opened = rpg.data.openedChests.includes(ch.id);
      const sealed = Boolean(dungeon && ch.relicId && !rpg.isDungeonSealUnlocked(dungeon.id));
      queue.push({ sortY: ch.y, draw: () => this.drawChest(ctx, ch.x, ch.y, ch.name, opened, Boolean(ch.hidden), sealed) });
    }

    // Monsters
    for (const m of input.monsters) {
      if (m.dead) continue;
      queue.push({ sortY: m.y, draw: () => this.drawMonster(ctx, m) });
    }

    // Remote Players in the same live shared open world
    if (input.remotePlayers && input.remotePlayers.length > 0) {
      for (const rp of input.remotePlayers) {
        if (rp.interiorId) continue;
        if (dungeon) {
          if (rp.dungeonId !== dungeon.id) continue;
        } else {
          if (rp.dungeonId || rp.regionId !== region.id) continue;
        }
        queue.push({
          sortY: rp.y,
          draw: () => this.drawRemotePlayer(ctx, rp),
        });
      }
    }

    // Player (THE NAMELESS with live class palette reskin, swimming clip & equipped tool!)
    const pScale = 1.18;
    queue.push({
      sortY: input.playerY,
      draw: () => {
        const px = Math.round(input.playerX);
        const py = Math.round(input.playerY);
        const cls = rpg.data.playerClass;
        const swimming = input.playerSwimming;

        // Subtle class aura ring beneath feet on dry land
        if (!swimming && cls !== 'eclipse_knight') {
          const auraColor =
            cls === 'shadow_blade'
              ? 'rgba(56, 189, 248, 0.24)'
              : cls === 'blood_alchemist'
              ? 'rgba(244, 63, 94, 0.24)'
              : 'rgba(250, 204, 21, 0.22)';
          ctx.strokeStyle = auraColor;
          ctx.lineWidth = 1.5;
          ctx.beginPath();
          ctx.ellipse(px, py + 2, 20 + Math.sin(this.time * 3) * 1.5, 8, 0, 0, Math.PI * 2);
          ctx.stroke();
        }

        if (!swimming) {
          const shScale = Math.max(0.45, 1 - input.playerZ / 100);
          ctx.fillStyle = 'rgba(0,0,0,0.48)';
          ctx.beginPath();
          ctx.ellipse(px, py + 3, Math.round(16 * shScale), Math.round(6 * shScale), 0, 0, Math.PI * 2);
          ctx.fill();
        } else {
          // Animated swimming water rings & gentle trailing wake ripples
          const r1 = 15 + ((this.time * 16) % 14);
          const a1 = Math.max(0, 0.55 - ((r1 - 15) / 14) * 0.55);
          ctx.strokeStyle = `rgba(224, 242, 254, ${a1.toFixed(2)})`;
          ctx.lineWidth = 1.5;
          ctx.beginPath();
          ctx.ellipse(px, py - 8, r1, r1 * 0.42, 0, 0, Math.PI * 2);
          ctx.stroke();
          if (input.playerMoving) {
            const r2 = 12 + (((this.time * 16) + 7) % 14);
            const a2 = Math.max(0, 0.42 - ((r2 - 12) / 14) * 0.42);
            ctx.strokeStyle = `rgba(186, 230, 253, ${a2.toFixed(2)})`;
            ctx.beginPath();
            ctx.ellipse(px, py - 8, r2, r2 * 0.4, 0, 0, Math.PI * 2);
            ctx.stroke();
          }
        }

        const facingLeft =
          input.playerDir === Direction8.W ||
          input.playerDir === Direction8.NW ||
          input.playerDir === Direction8.SW;
        const isSwinging =
          input.playerState === AnimState.ATTACK_01 ||
          input.playerState === AnimState.ATTACK_02 ||
          input.playerState === AnimState.ATTACK_03 ||
          input.playerState === AnimState.HEAVY_ATTACK ||
          input.playerState === AnimState.CHARGED_ATTACK ||
          input.playerState === AnimState.INTERACT ||
          input.playerState === AnimState.PICKUP;
        const isRunning =
          input.playerState === AnimState.RUN ||
          input.playerState === AnimState.SPRINT;
        const tripProgress = input.playerTripTimer > 0 ? Math.min(1, input.playerTripTimer / 0.72) : 0;
        const eqWep = rpg.data.equipment.weapon;
        const wepDef = eqWep ? ITEMS[eqWep.itemId] : null;

        // Draw crisp ghostly dash/sprint trail if moving fast
        if ((isRunning || input.playerState === AnimState.DODGE) && !swimming) {
          for (const a of vfx.afterimages) {
            drawHdCharacterWithWeapon(ctx, {
              x: a.x,
              y: a.y,
              targetHeight: 74,
              classId: cls,
              state: a.state,
              dir: a.direction,
              frame: a.frame,
              facingLeft: a.direction === Direction8.W || a.direction === Direction8.NW || a.direction === Direction8.SW,
              moving: true,
              running: a.state === AnimState.RUN || a.state === AnimState.SPRINT,
              swimming: false,
              swinging: false,
              swingPhase: 0,
              tripProgress: 0,
              time: this.time,
              hitFlash: 0,
              alpha: (a.life / a.maxLife) * 0.24,
            });
          }
        }

        // Draw animated multi-frame HD PNG character matching active class + separately layered equipped weapon PNG!
        if (input.playerIsDead) {
          ctx.save();
          ctx.translate(px, py - 10);
          ctx.rotate(facingLeft ? -Math.PI * 0.44 : Math.PI * 0.44);
          drawHdCharacterWithWeapon(ctx, {
            x: 0,
            y: 12,
            targetHeight: 74,
            classId: cls,
            state: AnimState.IDLE,
            dir: input.playerDir,
            frame: 0,
            facingLeft,
            moving: false,
            running: false,
            swimming: false,
            swinging: false,
            swingPhase: 0,
            tripProgress: 0,
            time: this.time,
            hitFlash: input.playerFlash,
            weaponItemId: wepDef?.id,
            weaponStyle: wepDef?.weaponStyle,
            alpha: 0.45,
          });
          ctx.restore();
        } else {
          drawHdCharacterWithWeapon(ctx, {
            x: input.playerX,
            y: input.playerY - input.playerZ,
            targetHeight: 74,
            classId: cls,
            state: input.playerState,
            dir: input.playerDir,
            frame: input.playerFrame,
            facingLeft,
            moving: input.playerMoving,
            running: isRunning,
            swimming,
            swinging: isSwinging,
            swingPhase: isSwinging ? Math.min(1, input.playerFrame / 6) : 0,
            tripProgress,
            time: this.time,
            hitFlash: input.playerFlash,
            weaponItemId: wepDef?.id,
            weaponStyle: wepDef?.weaponStyle,
          });
        }

        // Subtle voided unused loader warning prevention
        void loader;

        // Crisp foaming collar right across chest waterline when swimming
        if (swimming) {
          ctx.fillStyle = 'rgba(224, 242, 254, 0.72)';
          const waveX = Math.round(Math.sin(this.time * 6) * 2);
          ctx.fillRect(px - 12 + waveX, py - 8, 8, 2);
          ctx.fillRect(px + 4 - waveX, py - 7, 9, 2);
          ctx.fillStyle = 'rgba(56, 189, 248, 0.55)';
          ctx.fillRect(px - 15, py - 6, 30, 3);
        }

        // Fishing rod & shimmering bobber line
        if (input.fishingActive) {
          ctx.strokeStyle = '#cbd5e1';
          ctx.lineWidth = 1.5;
          ctx.beginPath();
          ctx.moveTo(px + 10, py - 24);
          ctx.lineTo(Math.round(input.fishingBobX), Math.round(input.fishingBobY + Math.sin(this.time * 5) * 2));
          ctx.stroke();
          ctx.fillStyle = '#ef4444';
          ctx.fillRect(Math.round(input.fishingBobX - 3), Math.round(input.fishingBobY - 2), 6, 4);
          ctx.fillStyle = '#f8fafc';
          ctx.fillRect(Math.round(input.fishingBobX - 2), Math.round(input.fishingBobY - 4), 4, 2);
        }
      },
    });

    queue.sort((a, b) => a.sortY - b.sortY);
    for (const q of queue) q.draw();

    vfx.renderAirEffects(ctx);
    ctx.restore();

    // 5.5 Ambient drifting golden pollen (day) or glowing fireflies (dusk/night)
    if (!dungeon) {
      this.drawAmbientParticles(ctx, viewW, viewH, camX, camY, isDark);
    }

    // 6. Atmospheric Day/Dusk/Night overlay tint
    if (!dungeon) {
      if (tod === 'dawn') {
        ctx.fillStyle = 'rgba(255, 165, 110, 0.08)';
        ctx.fillRect(0, 0, viewW, viewH);
      } else if (tod === 'dusk') {
        ctx.fillStyle = 'rgba(130, 52, 74, 0.16)';
        ctx.fillRect(0, 0, viewW, viewH);
      } else if (tod === 'night') {
        ctx.fillStyle = region.ambientNightTint;
        ctx.fillRect(0, 0, viewW, viewH);
      }
    }

    // Subtle gothic edge vignette
    const vg = ctx.createRadialGradient(viewW * 0.5, viewH * 0.5, Math.min(viewW, viewH) * 0.34, viewW * 0.5, viewH * 0.5, Math.max(viewW, viewH) * 0.74);
    vg.addColorStop(0, 'rgba(0,0,0,0)');
    vg.addColorStop(1, 'rgba(4,5,9,0.56)');
    ctx.fillStyle = vg;
    ctx.fillRect(0, 0, viewW, viewH);
  }

  private drawAmbientParticles(
    ctx: CanvasRenderingContext2D,
    viewW: number,
    viewH: number,
    camX: number,
    camY: number,
    isDark: boolean
  ): void {
    const count = isDark ? 24 : 18;
    for (let i = 0; i < count; i++) {
      const wx = ((i * 197 + Math.sin(this.time * 0.4 + i) * 32 - camX * 0.55) % viewW + viewW) % viewW;
      const wy = ((i * 131 + Math.cos(this.time * 0.5 + i * 1.3) * 24 + this.time * (isDark ? -6 : 8) - camY * 0.55) % viewH + viewH) % viewH;
      const pulse = 0.35 + Math.sin(this.time * 2.5 + i * 1.7) * 0.35;
      if (isDark) {
        ctx.fillStyle = `rgba(253, 224, 71, ${(pulse * 0.85).toFixed(2)})`;
        ctx.fillRect(Math.round(wx), Math.round(wy), 2, 2);
      } else {
        ctx.fillStyle = `rgba(254, 249, 195, ${(pulse * 0.38).toFixed(2)})`;
        ctx.fillRect(Math.round(wx), Math.round(wy), 2, 2);
      }
    }
  }

  private drawLandmark(ctx: CanvasRenderingContext2D, lm: LandmarkDef, isDark: boolean): void {
    const x = Math.round(lm.x);
    const y = Math.round(lm.y);
    ctx.imageSmoothingEnabled = false;

    if (lm.kind === 'windmill') {
      const body = getWindmillBodySprite();
      const blades = getWindmillBladesSprite();
      ctx.fillStyle = 'rgba(0,0,0,0.45)';
      ctx.beginPath();
      ctx.ellipse(x, y + 6, 42, 16, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.drawImage(body, x - 52, y - 132);
      // Smoothly rotating pixel windmill sails centered on axle hub
      ctx.save();
      ctx.translate(x, y - 92);
      ctx.rotate(this.time * 0.42);
      ctx.drawImage(blades, -60, -60);
      ctx.restore();
    } else if (lm.kind === 'bandit_tent') {
      const spr = getBanditTentSprite(lm.variant ?? 0);
      ctx.fillStyle = 'rgba(0,0,0,0.44)';
      ctx.beginPath();
      ctx.ellipse(x, y + 4, 42, 14, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.drawImage(spr, x - 48, y - 66);
    } else if (lm.kind === 'campfire') {
      const frames = getCampfireFrames();
      const f = Math.floor(this.time * 7 + Math.abs(x) * 0.05) % frames.length;
      const glowR = isDark ? 128 : 74;
      const pulse = 0.25 + Math.sin(this.time * 9 + x) * 0.05;
      const g = ctx.createRadialGradient(x, y - 6, 4, x, y - 6, glowR);
      g.addColorStop(0, `rgba(249, 115, 22, ${(isDark ? pulse * 1.45 : pulse * 0.7).toFixed(2)})`);
      g.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(x, y - 6, glowR, 0, Math.PI * 2);
      ctx.fill();
      ctx.drawImage(frames[f], x - 22, y - 32);
      // Rising campfire sparks
      for (let i = 0; i < 3; i++) {
        const life = (this.time * 26 + i * 11 + Math.abs(x)) % 34;
        ctx.fillStyle = i % 2 === 0 ? '#fde047' : '#f97316';
        ctx.fillRect(Math.round(x + Math.sin(this.time * 5 + i * 2) * 5), Math.round(y - 12 - life), 2, 2);
      }
    } else if (lm.kind === 'watchtower') {
      const spr = getWatchtowerSprite();
      ctx.fillStyle = 'rgba(0,0,0,0.48)';
      ctx.beginPath();
      ctx.ellipse(x, y + 6, 38, 14, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.drawImage(spr, x - 52, y - 132);
    } else if (lm.kind === 'ruined_chapel') {
      const spr = getRuinedChapelSprite();
      ctx.fillStyle = 'rgba(0,0,0,0.48)';
      ctx.beginPath();
      ctx.ellipse(x, y + 6, 76, 18, 0, 0, Math.PI * 2);
      ctx.fill();
      if (isDark) {
        const g = ctx.createRadialGradient(x, y - 20, 6, x, y - 20, 108);
        g.addColorStop(0, 'rgba(192, 132, 252, 0.22)');
        g.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(x, y - 20, 108, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.drawImage(spr, x - 84, y - 120);
    } else if (lm.kind === 'village_gate') {
      const spr = getVillageGateSprite();
      if (isDark) {
        const g = ctx.createRadialGradient(x, y - 62, 6, x, y - 62, 96);
        g.addColorStop(0, 'rgba(251, 146, 60, 0.26)');
        g.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(x, y - 62, 96, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.drawImage(spr, x - 48, y - 82);
    } else if (lm.kind === 'shrine') {
      const spr = getAncientShrineSprite(lm.color ?? '#60a5fa');
      const pulse = 0.22 + Math.sin(this.time * 3 + x) * 0.08;
      const g = ctx.createRadialGradient(x, y - 34, 4, x, y - 34, 68);
      g.addColorStop(0, lm.color === '#c084fc' ? `rgba(192,132,252,${pulse})` : lm.color === '#4ade80' ? `rgba(74,222,128,${pulse})` : `rgba(96,165,250,${pulse})`);
      g.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(x, y - 34, 68, 0, Math.PI * 2);
      ctx.fill();
      ctx.drawImage(spr, x - 28, y - 66);
    } else if (lm.kind === 'pillar') {
      const spr = getRuinedPillarSprite(lm.variant ?? 0);
      ctx.drawImage(spr, x - 22, y - 54);
    } else if (lm.kind === 'barricade') {
      const spr = getBarricadeSprite();
      ctx.drawImage(spr, x - 36, y - 36);
    } else if (lm.kind === 'hay_bale') {
      const spr = getHayBaleSprite();
      ctx.drawImage(spr, x - 22, y - 26);
    } else if (lm.kind === 'signpost') {
      const spr = getSignpostSprite();
      ctx.drawImage(spr, x - 20, y - 42);
    } else if (lm.kind === 'boulder') {
      const spr = getBoulderSprite(lm.variant ?? 0);
      ctx.drawImage(spr, x - 28, y - 36);
    } else if (lm.kind === 'fence') {
      const spr = getFenceSprite();
      ctx.drawImage(spr, x - 40, y - 26);
    } else if (lm.kind === 'waygate_temple') {
      const spr = getWaygateTempleSprite();
      const pulse = 0.25 + Math.sin(this.time * 2.6 + x) * 0.08;
      // Arcane sapphire sanctuary glow beneath & around temple crystal
      const g = ctx.createRadialGradient(x, y - 50, 8, x, y - 50, 118);
      g.addColorStop(0, `rgba(96, 165, 250, ${pulse.toFixed(2)})`);
      g.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(x, y - 50, 118, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = 'rgba(0,0,0,0.44)';
      ctx.beginPath();
      ctx.ellipse(x, y + 4, 62, 18, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.drawImage(spr, x - 68, y - 126);
      // Rising arcane motes
      for (let i = 0; i < 4; i++) {
        const life = (this.time * 22 + i * 16) % 62;
        ctx.fillStyle = i % 2 === 0 ? '#93c5fd' : '#e0f2fe';
        ctx.fillRect(Math.round(x + Math.sin(this.time * 3 + i * 2) * 18), Math.round(y - 26 - life), 2, 2);
      }
      ctx.font = 'bold 10px "Manrope", sans-serif';
      ctx.textAlign = 'center';
      ctx.fillStyle = '#090a10';
      ctx.fillText('고대 전이 신전', x + 1, y + 19);
      ctx.fillStyle = '#bae6fd';
      ctx.fillText('고대 전이 신전', x, y + 18);
    } else if (lm.kind === 'snow_pine') {
      const spr = getSnowPineSprite();
      ctx.fillStyle = 'rgba(0,0,0,0.34)';
      ctx.beginPath();
      ctx.ellipse(x, y + 3, 22, 8, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.drawImage(spr, x - 36, y - 86);
    } else if (lm.kind === 'elven_tree') {
      const spr = getElvenTreeSprite();
      ctx.fillStyle = 'rgba(0,0,0,0.38)';
      ctx.beginPath();
      ctx.ellipse(x, y + 4, 24, 9, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.drawImage(spr, x - 40, y - 96);
    } else if (lm.kind === 'obsidian_spire') {
      const spr = getObsidianSpireSprite();
      const g = ctx.createRadialGradient(x, y - 24, 6, x, y - 24, 54);
      g.addColorStop(0, 'rgba(249, 115, 22, 0.22)');
      g.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(x, y - 24, 54, 0, Math.PI * 2);
      ctx.fill();
      ctx.drawImage(spr, x - 28, y - 76);
    } else if (lm.kind === 'tree') {
      this.drawSimpleTree(ctx, x, y, lm.color ?? '#275734');
    }
  }

  private drawRoads(ctx: CanvasRenderingContext2D, region: RegionDef): void {
    for (const r of region.roads) {
      ctx.fillStyle = '#26211c';
      ctx.fillRect(r.x - 2, r.y - 2, r.w + 4, r.h + 4);
      ctx.fillStyle = '#362f27';
      ctx.fillRect(r.x, r.y, r.w, r.h);
      for (let py = r.y + 4; py < r.y + r.h - 4; py += 14) {
        const off = (Math.floor((py - r.y) / 14) % 2) * 10;
        for (let px = r.x + 6; px < r.x + r.w - 14; px += 22) {
          const sx = px + off;
          if (sx + 14 > r.x + r.w - 2) continue;
          ctx.fillStyle = ((px * 3 + py * 5) & 1) === 0 ? '#4d4338' : '#433a30';
          ctx.fillRect(sx, py, 14, 9);
          ctx.fillStyle = 'rgba(255,255,255,0.06)';
          ctx.fillRect(sx, py, 14, 1);
          ctx.fillStyle = 'rgba(0,0,0,0.22)';
          ctx.fillRect(sx, py + 8, 14, 1);
        }
      }
    }
  }

  private drawTownPlaza(ctx: CanvasRenderingContext2D): void {
    // Stone cobble town square with beveled ashlar blocks & eclipse compass trim
    ctx.fillStyle = '#262a35';
    ctx.fillRect(-132, -92, 264, 179);
    ctx.strokeStyle = '#1b1f29';
    ctx.lineWidth = 2;
    ctx.strokeRect(-132, -92, 264, 179);
    for (let y = -86; y < 80; y += 16) {
      const rowOffset = ((Math.floor((y + 86) / 16)) % 2) * 12;
      for (let x = -126; x < 122; x += 24) {
        const bx = x + rowOffset;
        if (bx + 22 > 128) continue;
        ctx.fillStyle = ((x * 7 + y * 13) & 1) === 0 ? '#393f4f' : '#323846';
        ctx.fillRect(bx, y, 22, 14);
        ctx.fillStyle = 'rgba(255,255,255,0.06)';
        ctx.fillRect(bx, y, 22, 1);
        ctx.fillStyle = 'rgba(0,0,0,0.22)';
        ctx.fillRect(bx, y + 13, 22, 1);
      }
    }
    // Subtle dark-iron ring paving around the fountain center
    ctx.strokeStyle = 'rgba(148, 163, 184, 0.25)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.ellipse(0, 2, 54, 30, 0, 0, Math.PI * 2);
    ctx.stroke();
  }

  private drawOrganicPondPath(
    ctx: CanvasRenderingContext2D,
    cx: number,
    cy: number,
    rx: number,
    ry: number
  ): void {
    ctx.beginPath();
    const steps = 40;
    for (let i = 0; i <= steps; i++) {
      const ang = (i / steps) * Math.PI * 2;
      const lobe = 1 + Math.sin(ang * 3 + 0.6) * 0.08 + Math.cos(ang * 2 - 0.9) * 0.07;
      const px = cx + Math.cos(ang) * rx * lobe;
      const py = cy + Math.sin(ang) * ry * lobe;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
  }

  private drawWaterPonds(ctx: CanvasRenderingContext2D, region: RegionDef): void {
    for (const wp of region.waterPonds) {
      const cx = wp.x + wp.w * 0.5;
      const cy = wp.y + wp.h * 0.5;
      const rx = wp.w * 0.5;
      const ry = wp.h * 0.5;

      // 1. Damp sandy/pebble outer shoreline
      this.drawOrganicPondPath(ctx, cx, cy, rx + 12, ry + 11);
      ctx.fillStyle = '#5a5040';
      ctx.fill();

      // 2. Soft foam rim & wet pebbles
      this.drawOrganicPondPath(ctx, cx, cy, rx + 3, ry + 2);
      ctx.fillStyle = 'rgba(186, 230, 253, 0.28)';
      ctx.fill();

      // 3. Shallow turquoise shelf
      this.drawOrganicPondPath(ctx, cx, cy, rx, ry);
      ctx.fillStyle = '#256c85';
      ctx.fill();

      // 4. Rich mid-depth water
      this.drawOrganicPondPath(ctx, cx, cy, rx * 0.78, ry * 0.76);
      ctx.fillStyle = region.waterColor;
      ctx.fill();

      // 5. Deep slate-sapphire basin core
      this.drawOrganicPondPath(ctx, cx, cy, rx * 0.48, ry * 0.46);
      ctx.fillStyle = '#123149';
      ctx.fill();

      // 6. Clipped animated water caustics & glistening streaks
      ctx.save();
      this.drawOrganicPondPath(ctx, cx, cy, rx * 0.92, ry * 0.9);
      ctx.clip();
      for (let i = 0; i < 12; i++) {
        const waveOff = Math.sin(this.time * 1.4 + i * 1.1) * 14;
        const sx = Math.round(wp.x + 24 + ((i * 37) % Math.max(40, wp.w - 48)) + waveOff);
        const sy = Math.round(wp.y + 20 + ((i * 29) % Math.max(30, wp.h - 40)));
        ctx.fillStyle = i % 3 === 0 ? 'rgba(224, 242, 254, 0.34)' : 'rgba(125, 211, 252, 0.2)';
        ctx.fillRect(sx, sy, 14 + (i % 3) * 4, 2);
      }
      // Subtle floating lily pads & blossom near lake edges
      const pads = [
        [cx - rx * 0.52, cy + ry * 0.35],
        [cx + rx * 0.48, cy + ry * 0.28],
        [cx + rx * 0.36, cy - ry * 0.44],
      ];
      for (let i = 0; i < pads.length; i++) {
        const [lx, ly] = pads[i];
        const bob = Math.sin(this.time * 2 + i) * 1.2;
        ctx.fillStyle = '#1f5e3e';
        ctx.fillRect(Math.round(lx - 6), Math.round(ly - 4 + bob), 12, 7);
        ctx.fillStyle = '#388e60';
        ctx.fillRect(Math.round(lx - 4), Math.round(ly - 3 + bob), 8, 4);
        if (i !== 1) {
          ctx.fillStyle = '#f9a8d4';
          ctx.fillRect(Math.round(lx - 1), Math.round(ly - 5 + bob), 3, 2);
        }
      }
      ctx.restore();

      // 7. Reeds tufted naturally along the shoreline
      for (let i = 0; i < 6; i++) {
        const ang = i * 1.05 + 0.4;
        const lobe = 1 + Math.sin(ang * 3 + 0.6) * 0.08 + Math.cos(ang * 2 - 0.9) * 0.07;
        const rxp = Math.round(cx + Math.cos(ang) * (rx + 4) * lobe);
        const ryp = Math.round(cy + Math.sin(ang) * (ry + 4) * lobe);
        ctx.fillStyle = '#3f6a45';
        ctx.fillRect(rxp, ryp - 10, 2, 11);
        ctx.fillRect(rxp + 3, ryp - 8, 2, 9);
        ctx.fillStyle = '#785a3a';
        ctx.fillRect(rxp, ryp - 12, 2, 3);
      }

      // 8. Timber fishing pier extending gently into north shore
      const pierX = Math.round(cx - 98);
      ctx.fillStyle = '#4e311d';
      ctx.fillRect(pierX, wp.y - 12, 34, 46);
      ctx.fillStyle = '#734b2e';
      for (let py = wp.y - 10; py < wp.y + 32; py += 6) {
        ctx.fillRect(pierX + 2, py, 30, 4);
      }
      ctx.fillStyle = '#2f1c0f';
      ctx.fillRect(pierX, wp.y + 30, 5, 9);
      ctx.fillRect(pierX + 29, wp.y + 30, 5, 9);
    }
  }

  private drawEdgeTrees(ctx: CanvasRenderingContext2D, region: RegionDef): void {
    const hw = region.width * 0.5;
    const hh = region.height * 0.5;
    for (let x = -hw + 40; x <= hw - 40; x += 95) {
      if (Math.abs(x) < 110) continue; // leave northern dungeon road clear
      this.drawSimpleTree(ctx, x, -hh + 34, region.foliageColor);
      this.drawSimpleTree(ctx, x, hh - 38, region.foliageColor);
    }
  }

  private drawSimpleTree(ctx: CanvasRenderingContext2D, x: number, y: number, color: string): void {
    const variant = Math.abs(Math.round(x * 0.13 + y * 0.07)) % 2;
    const spr = getTreeSprite(color, variant);
    ctx.fillStyle = 'rgba(0,0,0,0.42)';
    ctx.beginPath();
    ctx.ellipse(Math.round(x), Math.round(y + 4), 22, 8, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(spr, Math.round(x - 38), Math.round(y - 82));
  }

  private drawBuilding(ctx: CanvasRenderingContext2D, b: BuildingDef, isDark: boolean): void {
    const spr = getBuildingSprite(b, isDark);
    const drawX = Math.round(b.x - spr.width * 0.5);
    // Wall foundation sits ~16px above sprite bottom; align with b.y + b.h * 0.45
    const groundY = Math.round(b.y + b.h * 0.45);
    const drawY = groundY - spr.height + 16;

    // Ground contact shadow under building footprint
    ctx.fillStyle = 'rgba(0,0,0,0.48)';
    ctx.beginPath();
    ctx.ellipse(Math.round(b.x), groundY + 4, Math.round(b.w * 0.54), 14, 0, 0, Math.PI * 2);
    ctx.fill();

    // Soft ambient warm glow pool at night around glowing windows / forge embers
    if (isDark) {
      const gx = Math.round(b.x);
      const gy = groundY - 12;
      const radius = b.facility === 'guild' || b.facility === 'inn' ? 115 : 88;
      const g = ctx.createRadialGradient(gx, gy, 10, gx, gy, radius);
      if (b.facility === 'alchemy_shop') {
        g.addColorStop(0, 'rgba(216, 118, 255, 0.24)');
      } else if (b.facility === 'blacksmith') {
        g.addColorStop(0, 'rgba(249, 115, 22, 0.30)');
      } else {
        g.addColorStop(0, 'rgba(251, 191, 36, 0.22)');
      }
      g.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(gx, gy, radius, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(spr, drawX, drawY);

    // Animated pixel smoke rising from chimney (blacksmith / inn / house)
    if (b.facility === 'blacksmith' || b.facility === 'inn' || b.facility === 'house') {
      const chX = drawX + 28 + b.w - 20;
      const chY = drawY + 2;
      for (let i = 0; i < 3; i++) {
        const life = ((this.time * 16 + i * 14) % 42);
        const alpha = (1 - life / 42) * 0.42;
        const size = 6 + Math.round(life * 0.14);
        ctx.fillStyle = b.facility === 'blacksmith'
          ? `rgba(148, 163, 184, ${alpha.toFixed(2)})`
          : `rgba(226, 232, 240, ${(alpha * 0.7).toFixed(2)})`;
        ctx.fillRect(Math.round(chX - size * 0.5 + Math.sin(this.time * 2 + i) * 3), Math.round(chY - life - 4), size, size);
      }
    }

    // Animated forge ember sparks outside blacksmith
    if (b.facility === 'blacksmith') {
      const ex = drawX + 28 + b.w + 11;
      const ey = groundY - 14;
      for (let i = 0; i < 2; i++) {
        const life = (this.time * 28 + i * 12) % 24;
        ctx.fillStyle = i === 0 ? '#fde047' : '#f97316';
        ctx.fillRect(Math.round(ex + Math.sin(this.time * 6 + i * 3) * 4), Math.round(ey - life), 2, 2);
      }
    }

    // Crisp floating dark-iron facility nameplate above roof
    if (b.facility !== 'house') {
      const labelY = drawY - 10;
      ctx.font = 'bold 10px "Manrope", sans-serif';
      const labelText = `${FACILITY_ICON[b.facility]} ${b.name}`;
      const lw = Math.max(96, Math.round(ctx.measureText(labelText).width + 18));
      ctx.fillStyle = 'rgba(11, 12, 16, 0.88)';
      ctx.fillRect(Math.round(b.x - lw * 0.5), labelY - 12, lw, 16);
      ctx.strokeStyle = b.trimColor;
      ctx.lineWidth = 1;
      ctx.strokeRect(Math.round(b.x - lw * 0.5), labelY - 12, lw, 16);
      ctx.textAlign = 'center';
      ctx.fillStyle = '#f8fafc';
      ctx.fillText(labelText, Math.round(b.x), labelY);
    }
  }

  private drawLampPost(ctx: CanvasRenderingContext2D, x: number, y: number, isDark: boolean): void {
    const spr = getLampSprite(isDark);
    ctx.fillStyle = 'rgba(0,0,0,0.4)';
    ctx.beginPath();
    ctx.ellipse(Math.round(x), Math.round(y + 2), 9, 4, 0, 0, Math.PI * 2);
    ctx.fill();

    if (isDark) {
      const pulse = 0.24 + Math.sin(this.time * 5 + x) * 0.03;
      const g = ctx.createRadialGradient(x, y - 36, 4, x, y - 36, 86);
      g.addColorStop(0, `rgba(251, 191, 36, ${pulse.toFixed(2)})`);
      g.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(x, y - 36, 86, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(spr, Math.round(x - 14), Math.round(y - 50));
  }

  private drawGatherNode(ctx: CanvasRenderingContext2D, gn: GatherNodeDef, cooling: boolean): void {
    const x = Math.round(gn.x);
    const y = Math.round(gn.y);
    ctx.save();
    if (cooling) ctx.globalAlpha = 0.38;

    if (gn.kind === 'fish') {
      const pulse = Math.sin(this.time * 4) * 3;
      ctx.strokeStyle = 'rgba(186, 230, 253, 0.78)';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.ellipse(x, y + 14, 14 + pulse, 7 + pulse * 0.4, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.strokeStyle = 'rgba(224, 242, 254, 0.42)';
      ctx.beginPath();
      ctx.ellipse(x, y + 14, 8 + pulse * 0.6, 4 + pulse * 0.25, 0, 0, Math.PI * 2);
      ctx.stroke();
    } else if (gn.kind === 'tree') {
      const spr = getGatherNodeSprite(gn);
      ctx.fillStyle = 'rgba(0,0,0,0.4)';
      ctx.beginPath();
      ctx.ellipse(x, y + 4, 22, 8, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.imageSmoothingEnabled = false;
      ctx.drawImage(spr, x - 38, y - 82);
    } else {
      const spr = getGatherNodeSprite(gn);
      ctx.fillStyle = 'rgba(0,0,0,0.38)';
      ctx.beginPath();
      ctx.ellipse(x, y + 2, 16, 6, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.imageSmoothingEnabled = false;
      ctx.drawImage(spr, x - 28, y - 44);
    }

    ctx.restore();
    if (!cooling) {
      ctx.font = '10px "Manrope", sans-serif';
      ctx.textAlign = 'center';
      ctx.fillStyle = 'rgba(226, 232, 240, 0.88)';
      ctx.fillText(gn.name, x, y + 20);
    }
  }

  private drawNpc(ctx: CanvasRenderingContext2D, npc: NpcDef, x: number, y: number, rpg: RpgStateManager): void {
    const frames = getNpcSpriteFrames(npc);
    const rawIdx = Math.floor(this.time * 4 + Math.abs(x) * 0.03);
    const animIdx = ((rawIdx % frames.length) + frames.length) % frames.length;
    const spr = frames[animIdx];

    ctx.fillStyle = 'rgba(0,0,0,0.46)';
    ctx.beginPath();
    ctx.ellipse(Math.round(x), Math.round(y + 3), 14, 5.5, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(spr, Math.round(x - NPC_PIVOT_X), Math.round(y - NPC_PIVOT_Y));

    // Quest indicator above head
    let marker: { text: string; color: string } | null = null;
    if (npc.questIds) {
      for (const qId of npc.questIds) {
        const st = rpg.getQuestStatus(qId);
        if (st === 'ready') {
          marker = { text: '?', color: '#fde047' };
          break;
        }
        if (st === 'available') {
          marker = { text: '!', color: '#fbbf24' };
        }
      }
    }
    if (marker) {
      ctx.font = 'bold 16px "IBM Plex Mono", monospace';
      ctx.textAlign = 'center';
      ctx.fillStyle = '#090a10';
      ctx.fillText(marker.text, x + 1, Math.round(y - 68 + Math.sin(this.time * 6) * 2) + 1);
      ctx.fillStyle = marker.color;
      ctx.fillText(marker.text, x, Math.round(y - 68 + Math.sin(this.time * 6) * 2));
    }

    ctx.font = 'bold 10px "Manrope", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillStyle = '#07080c';
    ctx.fillText(npc.name, x + 1, Math.round(y - 57));
    ctx.fillStyle = '#f8fafc';
    ctx.fillText(npc.name, x, Math.round(y - 58));
  }

  private drawPortal(ctx: CanvasRenderingContext2D, x: number, y: number, label: string, isDungeon: boolean, hidden: boolean): void {
    const pulse = 0.65 + Math.sin(this.time * 4) * 0.2;
    ctx.save();
    if (isDungeon) {
      const spr = getDungeonArchSprite();
      // Faint crimson aura cast by twin braziers
      const g = ctx.createRadialGradient(x, y - 22, 8, x, y - 22, 74);
      g.addColorStop(0, `rgba(220, 38, 38, ${(pulse * 0.26).toFixed(2)})`);
      g.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(x, y - 22, 74, 0, Math.PI * 2);
      ctx.fill();

      ctx.imageSmoothingEnabled = false;
      ctx.drawImage(spr, Math.round(x - 48), Math.round(y - 80));

      // Swirling dark-crimson mist inside archway cavity
      ctx.fillStyle = `rgba(220, 38, 38, ${(pulse * 0.36).toFixed(2)})`;
      ctx.fillRect(Math.round(x - 20), Math.round(y - 48), 40, 46);
      ctx.fillStyle = 'rgba(252, 165, 165, 0.25)';
      const swirlY = Math.round(y - 8 - ((this.time * 24) % 36));
      ctx.fillRect(Math.round(x - 14 + Math.sin(this.time * 3) * 4), swirlY, 12, 3);
    } else {
      ctx.strokeStyle = hidden ? `rgba(192, 132, 252, ${pulse})` : `rgba(148, 163, 184, ${pulse})`;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.ellipse(x, y, 28, 14, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.fillStyle = hidden ? 'rgba(126, 34, 206, 0.22)' : 'rgba(59, 130, 246, 0.16)';
      ctx.fill();
    }
    ctx.font = 'bold 10px "Manrope", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillStyle = hidden ? '#e9d5ff' : '#e2e8f0';
    ctx.fillText(label, x, y + 26);
    ctx.restore();
  }

  private drawDungeonFloorDetails(ctx: CanvasRenderingContext2D, d: DungeonDef, rpg: RpgStateManager): void {
    // Sealed chamber carpet leading to boss / relic
    ctx.fillStyle = 'rgba(127, 29, 29, 0.28)';
    ctx.fillRect(-46, -d.height * 0.5 + 40, 92, d.height - 90);
    // Seal barrier ring around boss chest until switches active
    if (!rpg.isDungeonSealUnlocked(d.id)) {
      ctx.strokeStyle = d.accentColor;
      ctx.lineWidth = 3;
      ctx.setLineDash([8, 6]);
      ctx.beginPath();
      ctx.arc(0, -260, 52, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);
    }
  }

  private drawDungeonSwitch(ctx: CanvasRenderingContext2D, x: number, y: number, label: string, active: boolean, accent: string): void {
    const spr = getSwitchObeliskSprite(active, accent);
    ctx.fillStyle = 'rgba(0,0,0,0.46)';
    ctx.beginPath();
    ctx.ellipse(Math.round(x), Math.round(y + 4), 16, 6, 0, 0, Math.PI * 2);
    ctx.fill();
    if (active) {
      const g = ctx.createRadialGradient(x, y - 24, 4, x, y - 24, 46);
      g.addColorStop(0, 'rgba(251, 191, 36, 0.35)');
      g.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(x, y - 24, 46, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(spr, Math.round(x - 24), Math.round(y - 54));
    ctx.font = '10px "Manrope", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillStyle = active ? '#fde68a' : '#cbd5e1';
    ctx.fillText(active ? `${label} (작동)` : label, x, y + 18);
  }

  private drawChest(ctx: CanvasRenderingContext2D, x: number, y: number, name: string, opened: boolean, hidden: boolean, sealed: boolean): void {
    const spr = getChestSprite(opened, hidden, sealed);
    ctx.fillStyle = 'rgba(0,0,0,0.45)';
    ctx.beginPath();
    ctx.ellipse(Math.round(x), Math.round(y + 3), 17, 6, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(spr, Math.round(x - 24), Math.round(y - 34));
    ctx.font = '10px "Manrope", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillStyle = opened ? '#64748b' : sealed ? '#fca5a5' : '#fde68a';
    ctx.fillText(opened ? `${name} (열림)` : sealed ? `${name} (봉인)` : name, x, y + 18);
  }

  private drawMonster(ctx: CanvasRenderingContext2D, m: LiveMonster): void {
    const frames = getMonsterSpriteFrames(m.monsterId, m.tier, m.bodyColor, m.accentColor);
    const rawIdx = Math.floor(this.time * 5 + Math.abs(m.x) * 0.04);
    const animIdx = ((rawIdx % frames.length) + frames.length) % frames.length;
    const spr = frames[animIdx];
    const s = m.tier === 'boss' ? 1.25 : m.tier === 'elite' ? 1.1 : 1.0;
    const x = Math.round(m.x);
    const y = Math.round(m.y);

    ctx.fillStyle = 'rgba(0,0,0,0.52)';
    ctx.beginPath();
    ctx.ellipse(x, y + 4, Math.round(18 * s), Math.round(7 * s), 0, 0, Math.PI * 2);
    ctx.fill();

    if (m.windupTimer > 0) {
      ctx.strokeStyle = '#fb7185';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.ellipse(x, y, Math.round(30 * s), Math.round(14 * s), 0, 0, Math.PI * 2);
      ctx.stroke();
    }

    const bob = Math.sin(this.time * 4.2 + m.bobSeed) * (m.tier === 'boss' ? 1.2 : 1.8);
    const dx = Math.round(x - MONSTER_PIVOT_X * s);
    const dy = Math.round(y - MONSTER_PIVOT_Y * s + bob);
    const dw = Math.round(spr.width * s);
    const dh = Math.round(spr.height * s);
    ctx.save();
    ctx.imageSmoothingEnabled = false;
    if (m.facingLeft) {
      ctx.translate(x, dy);
      ctx.scale(-1, 1);
      ctx.drawImage(spr, -Math.round(MONSTER_PIVOT_X * s), 0, dw, dh);
    } else {
      ctx.drawImage(spr, dx, dy, dw, dh);
    }
    ctx.restore();

    if (m.hitFlash > 0) {
      if (s === 1) {
        this.drawTintedSprite(ctx, spr, dx, dy, '#ffffff', Math.min(1, m.hitFlash * 4));
      } else {
        ctx.save();
        ctx.translate(dx, dy);
        ctx.scale(s, s);
        this.drawTintedSprite(ctx, spr, 0, 0, '#ffffff', Math.min(1, m.hitFlash * 4));
        ctx.restore();
      }
    }

    // Compact HP bar above sprite
    const barY = Math.round(y - 68 * s);
    const bw = Math.round(38 * s);
    ctx.fillStyle = 'rgba(0,0,0,0.78)';
    ctx.fillRect(x - bw / 2 - 1, barY, bw + 2, 5);
    ctx.fillStyle = m.tier === 'boss' ? '#f59e0b' : '#ef4444';
    ctx.fillRect(x - bw / 2, barY + 1, Math.round(bw * Math.max(0, m.hp / m.maxHp)), 3);

    ctx.font = 'bold 10px "Manrope", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillStyle = '#07080c';
    ctx.fillText(m.name, x + 1, barY - 4);
    ctx.fillStyle = m.tier === 'boss' ? '#fde68a' : '#e2e8f0';
    ctx.fillText(m.name, x, barY - 5);
  }

  private drawRemotePlayer(ctx: CanvasRenderingContext2D, rp: RemotePlayer): void {
    const px = Math.round(rp.x);
    const py = Math.round(rp.y);
    const facingLeft =
      rp.dir === Direction8.W || rp.dir === Direction8.NW || rp.dir === Direction8.SW;
    const isMoving =
      rp.state === AnimState.WALK ||
      rp.state === AnimState.RUN ||
      rp.state === AnimState.SPRINT;
    const isRunning = rp.state === AnimState.RUN || rp.state === AnimState.SPRINT;
    const isSwinging =
      rp.state === AnimState.ATTACK_01 ||
      rp.state === AnimState.ATTACK_02 ||
      rp.state === AnimState.ATTACK_03 ||
      rp.state === AnimState.HEAVY_ATTACK ||
      rp.state === AnimState.CHARGED_ATTACK ||
      rp.state === AnimState.INTERACT ||
      rp.state === AnimState.PICKUP;

    if (rp.swimming) {
      const r1 = 15 + ((this.time * 14 + px * 0.1) % 14);
      const a1 = Math.max(0, 0.5 - ((r1 - 15) / 14) * 0.5);
      ctx.strokeStyle = `rgba(186, 230, 253, ${a1.toFixed(2)})`;
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.ellipse(px, py - 8, r1, r1 * 0.42, 0, 0, Math.PI * 2);
      ctx.stroke();
    } else {
      ctx.fillStyle = 'rgba(0,0,0,0.42)';
      ctx.beginPath();
      ctx.ellipse(px, py + 3, 15, 5.5, 0, 0, Math.PI * 2);
      ctx.fill();
    }

    if (rp.isDead) {
      ctx.save();
      ctx.translate(px, py - 10);
      ctx.rotate(facingLeft ? -Math.PI * 0.44 : Math.PI * 0.44);
      drawHdCharacterWithWeapon(ctx, {
        x: 0,
        y: 12,
        targetHeight: 74,
        classId: rp.classId,
        state: AnimState.IDLE,
        dir: rp.dir,
        frame: 0,
        facingLeft,
        moving: false,
        running: false,
        swimming: false,
        swinging: false,
        swingPhase: 0,
        tripProgress: 0,
        time: this.time,
        hitFlash: 0,
        weaponItemId: rp.weaponItemId || undefined,
        weaponStyle: rp.weaponStyle || undefined,
        alpha: 0.42,
      });
      ctx.restore();
    } else {
      drawHdCharacterWithWeapon(ctx, {
        x: rp.x,
        y: rp.y,
        targetHeight: 74,
        classId: rp.classId,
        state: rp.state,
        dir: rp.dir,
        frame: rp.frame,
        facingLeft,
        moving: isMoving,
        running: isRunning,
        swimming: rp.swimming,
        swinging: isSwinging,
        swingPhase: isSwinging ? Math.min(1, rp.frame / 6) : 0,
        tripProgress: 0,
        time: this.time,
        hitFlash: 0,
        weaponItemId: rp.weaponItemId || undefined,
        weaponStyle: rp.weaponStyle || undefined,
      });
    }

    // Floating multiplayer nameplate + compact HP bar
    const tagY = py - (rp.isDead ? 34 : 82);
    const barW = 42;
    const hpPct = Math.max(0, Math.min(1, rp.hp / Math.max(1, rp.maxHp)));
    ctx.fillStyle = 'rgba(7, 8, 12, 0.78)';
    ctx.fillRect(px - barW / 2 - 1, tagY + 3, barW + 2, 5);
    ctx.fillStyle = rp.isDead ? '#64748b' : '#38bdf8';
    ctx.fillRect(px - barW / 2, tagY + 4, Math.round(barW * hpPct), 3);

    const label = rp.isDead ? `쓰러짐 · ${rp.name}` : `Lv.${rp.level} ${rp.name}`;
    ctx.font = 'bold 10px "Manrope", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillStyle = '#07080c';
    ctx.fillText(label, px + 1, tagY + 1);
    ctx.fillStyle = rp.isDead ? '#94a3b8' : '#e0f2fe';
    ctx.fillText(label, px, tagY);
  }

  /** Draw crisp circular radar minimap with live biome tints */
  renderMinimap(
    ctx: CanvasRenderingContext2D,
    size: number,
    rpg: RpgStateManager,
    playerX: number,
    playerY: number,
    monsters: LiveMonster[],
    remotePlayers?: RemotePlayer[]
  ): void {
    const region = rpg.currentRegion;
    const dungeon = rpg.currentDungeon;
    const mw = dungeon ? dungeon.width : region.width;
    const mh = dungeon ? dungeon.height : region.height;
    const sx = (wx: number) => ((wx + mw * 0.5) / mw) * size;
    const sy = (wy: number) => ((wy + mh * 0.5) / mh) * size;

    ctx.clearRect(0, 0, size, size);
    ctx.fillStyle = dungeon ? dungeon.wallColor : '#223328';
    ctx.fillRect(0, 0, size, size);

    if (!dungeon) {
      if (region.id === 'arden') {
        // Biome zones: West Snow, East Silver Forest, SE Ash Wastes
        ctx.fillStyle = 'rgba(186, 210, 232, 0.72)';
        ctx.fillRect(0, 0, sx(-780), size);
        ctx.fillStyle = 'rgba(28, 62, 54, 0.78)';
        ctx.fillRect(sx(760), 0, size - sx(760), size);
        ctx.fillStyle = 'rgba(66, 42, 42, 0.72)';
        ctx.beginPath();
        ctx.arc(sx(1900), sy(1240), size * 0.16, 0, Math.PI * 2);
        ctx.fill();

        // Organic winding southern river ribbon
        ctx.strokeStyle = '#2b6f9c';
        ctx.lineWidth = 3;
        ctx.beginPath();
        for (let wx = -mw * 0.5; wx <= mw * 0.5; wx += 150) {
          const rx = sx(wx);
          const ry = sy(getRiverCenterY(wx));
          if (wx === -mw * 0.5) ctx.moveTo(rx, ry);
          else ctx.lineTo(rx, ry);
        }
        ctx.stroke();

        // Main continental roads
        ctx.strokeStyle = 'rgba(155, 134, 102, 0.55)';
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.moveTo(sx(-2400), sy(0));
        ctx.lineTo(sx(2400), sy(0));
        ctx.moveTo(sx(0), sy(-1200));
        ctx.lineTo(sx(0), sy(1200));
        ctx.stroke();
      }
      for (const wp of region.waterPonds) {
        ctx.fillStyle = '#2b77a3';
        ctx.beginPath();
        ctx.ellipse(
          sx(wp.x + wp.w * 0.5),
          sy(wp.y + wp.h * 0.5),
          Math.max(2, (wp.w * 0.5 / mw) * size),
          Math.max(2, (wp.h * 0.5 / mh) * size),
          0,
          0,
          Math.PI * 2
        );
        ctx.fill();
      }
      if (region.landmarks) {
        for (const lm of region.landmarks) {
          if (lm.kind === 'waygate_temple') {
            ctx.fillStyle = '#60a5fa';
            ctx.beginPath();
            ctx.arc(sx(lm.x), sy(lm.y), 2.5, 0, Math.PI * 2);
            ctx.fill();
          } else if (lm.kind === 'bandit_tent') {
            ctx.fillStyle = '#ef4444';
            ctx.fillRect(sx(lm.x) - 1.5, sy(lm.y) - 1.5, 3, 3);
          }
        }
      }
      for (const b of region.buildings) {
        ctx.fillStyle = '#e2e8f0';
        ctx.fillRect(sx(b.x - b.w * 0.5), sy(b.y - b.h * 0.5), Math.max(2, (b.w / mw) * size), Math.max(2, (b.h / mh) * size));
      }
      const tod = rpg.timeOfDay;
      for (const npc of Object.values(NPCS).filter((n) => n.regionId === region.id)) {
        const s = npc.schedule[tod];
        ctx.fillStyle = '#fde047';
        ctx.fillRect(sx(s.x) - 1, sy(s.y) - 1, 2, 2);
      }
      for (const p of region.portals) {
        if (p.hidden) continue;
        ctx.fillStyle = p.targetType === 'dungeon' ? '#ef4444' : '#c084fc';
        ctx.beginPath();
        ctx.arc(sx(p.x), sy(p.y), 2.5, 0, Math.PI * 2);
        ctx.fill();
      }
    } else {
      for (const sw of dungeon.switches) {
        ctx.fillStyle = rpg.data.activatedSwitches.includes(sw.id) ? '#4ade80' : '#fbbf24';
        ctx.fillRect(sx(sw.x) - 2, sy(sw.y) - 2, 4, 4);
      }
    }

    for (const m of monsters) {
      if (m.dead) continue;
      ctx.fillStyle = m.tier === 'boss' ? '#f59e0b' : 'rgba(244, 63, 94, 0.85)';
      ctx.beginPath();
      ctx.arc(sx(m.x), sy(m.y), m.tier === 'boss' ? 2.5 : 1.3, 0, Math.PI * 2);
      ctx.fill();
    }

    // Other players in the same shared world (sky-cyan dots)
    if (remotePlayers && remotePlayers.length > 0) {
      for (const rp of remotePlayers) {
        if (rp.interiorId) continue;
        if (dungeon ? rp.dungeonId !== dungeon.id : Boolean(rp.dungeonId) || rp.regionId !== region.id) continue;
        const rx = Math.max(4, Math.min(size - 4, sx(rp.x)));
        const ry = Math.max(4, Math.min(size - 4, sy(rp.y)));
        ctx.fillStyle = rp.isDead ? '#94a3b8' : '#38bdf8';
        ctx.beginPath();
        ctx.arc(rx, ry, 2.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#090a10';
        ctx.lineWidth = 0.8;
        ctx.stroke();
      }
    }

    // Player crisp dot (clamped cleanly onto radar rim when exploring beyond core continent)
    const pDotX = Math.max(4, Math.min(size - 4, sx(playerX)));
    const pDotY = Math.max(4, Math.min(size - 4, sy(playerY)));
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(pDotX, pDotY, 3, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#090a10';
    ctx.lineWidth = 1;
    ctx.stroke();
  }
}
