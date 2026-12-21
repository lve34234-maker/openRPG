/**
 * PROJECT ECLIPSE — HD Pixel Art Building Interior Renderer
 * Renders cozy dark-fantasy walkable interior rooms with thick stone/timber walls,
 * plank or flagstone floors, rugs, glowing hearths, roaring forges, bubbling
 * alchemy cauldrons, beds, shelves, NPCs, doorway exit mat, and Y-sorted player.
 */

import { AnimState, CHARACTER_PIVOT_X, CHARACTER_PIVOT_Y, Direction8 } from '../game/data/namelessCharacterData.ts';
import { SpriteSheetLoader } from '../game/SpriteSheetLoader.ts';
import { VfxSystem } from '../game/VfxSystem.ts';
import { ActiveInterior, INTERIOR_LAYOUTS, InteriorProp } from './data/interiorData.ts';
import { ITEMS } from './data/itemsAndRecipes.ts';
import { NPCS } from './data/npcsAndQuests.ts';
import { drawHdCharacterWithWeapon } from './pixel/HdSpriteAssets.ts';
import { getNpcSpriteFrames, NPC_PIVOT_X, NPC_PIVOT_Y } from './pixel/NpcAndMonsterSprites.ts';
import { RpgStateManager } from './RpgStateManager.ts';
import { NpcDef } from './types.ts';

export interface InteriorRenderInput {
  interior: ActiveInterior;
  playerX: number;
  playerY: number;
  playerState: AnimState;
  playerDir: Direction8;
  playerFrame: number;
  playerFlash: number;
}

export class InteriorRenderer {
  private time = 0;

  update(dt: number): void {
    this.time += dt;
  }

  getInteriorNpc(interior: ActiveInterior, rpg: RpgStateManager): NpcDef | null {
    const layout = INTERIOR_LAYOUTS[interior.facility];
    if (!layout.npcSlot) return null;
    if (layout.npcSlot.preferredFacilityNpc) {
      const match = Object.values(NPCS).find(
        (n) => n.regionId === rpg.data.regionId && n.facility === interior.facility
      );
      if (match) return match;
    }
    return null;
  }

  render(
    ctx: CanvasRenderingContext2D,
    viewW: number,
    viewH: number,
    rpg: RpgStateManager,
    input: InteriorRenderInput,
    loader: SpriteSheetLoader,
    vfx: VfxSystem
  ): void {
    ctx.imageSmoothingEnabled = false;
    const layout = INTERIOR_LAYOUTS[input.interior.facility];
    const hw = layout.width * 0.5;
    const hh = layout.height * 0.5;

    // Deep pitch backdrop framing the cozy room like a classic RPG interior
    ctx.fillStyle = '#07080c';
    ctx.fillRect(0, 0, viewW, viewH);

    // Center the room nicely in the viewport (gentle camera follow on small screens)
    const camX = Math.round(input.playerX * 0.18 - viewW * 0.5);
    const camY = Math.round(input.playerY * 0.18 - viewH * 0.5 + 16);

    ctx.save();
    ctx.translate(-camX, -camY);

    // Soft outer ambient room drop shadow
    ctx.fillStyle = 'rgba(0,0,0,0.65)';
    ctx.fillRect(-hw - 18, -hh - 54, layout.width + 36, layout.height + 76);

    // 1. Thick back wall & wooden wainscot
    ctx.fillStyle = layout.wallColor;
    ctx.fillRect(-hw - 14, -hh - 48, layout.width + 28, 62);
    // Stone/timber wall brick seams
    ctx.fillStyle = 'rgba(0,0,0,0.22)';
    for (let wx = -hw - 12; wx < hw + 12; wx += 28) {
      ctx.fillRect(wx, -hh - 44, 1, 56);
    }
    ctx.fillStyle = 'rgba(255,255,255,0.05)';
    ctx.fillRect(-hw - 14, -hh - 48, layout.width + 28, 3);
    ctx.fillStyle = layout.wallTrim;
    ctx.fillRect(-hw - 14, -hh - 48, layout.width + 28, 5);
    ctx.fillRect(-hw - 14, -hh + 10, layout.width + 28, 5);

    // Side walls
    ctx.fillStyle = layout.wallColor;
    ctx.fillRect(-hw - 14, -hh, 14, layout.height + 12);
    ctx.fillRect(hw, -hh, 14, layout.height + 12);
    ctx.fillStyle = layout.wallTrim;
    ctx.fillRect(-hw - 14, -hh, 3, layout.height + 12);
    ctx.fillRect(hw + 11, -hh, 3, layout.height + 12);

    // 2. Floor (wooden planks or dressed flagstones)
    ctx.fillStyle = layout.floorBase;
    ctx.fillRect(-hw, -hh + 14, layout.width, layout.height - 14);
    if (layout.isStoneFloor) {
      for (let fy = -hh + 14; fy < hh; fy += 24) {
        const off = (Math.floor((fy + hh) / 24) & 1) * 16;
        for (let fx = -hw; fx < hw; fx += 32) {
          ctx.fillStyle = ((fx * 3 + fy * 5) & 1) === 0 ? layout.floorBase : layout.floorAlt;
          ctx.fillRect(fx + off + 1, fy + 1, 30, 22);
          ctx.fillStyle = 'rgba(255,255,255,0.03)';
          ctx.fillRect(fx + off + 1, fy + 1, 30, 1);
        }
      }
    } else {
      for (let fy = -hh + 14; fy < hh; fy += 14) {
        ctx.fillStyle = (Math.floor((fy + hh) / 14) & 1) === 0 ? layout.floorBase : layout.floorAlt;
        ctx.fillRect(-hw, fy, layout.width, 13);
        ctx.fillStyle = 'rgba(0,0,0,0.28)';
        ctx.fillRect(-hw, fy + 13, layout.width, 1);
        // Subtle plank joints
        const joint = ((Math.floor((fy + hh) / 14) * 47) % 80) + 40;
        for (let jx = -hw + joint; jx < hw; jx += 120) {
          ctx.fillRect(jx, fy, 1, 13);
        }
      }
    }

    // Bottom wall frame leaving an open glowing doorway exit in the middle!
    const doorHW = 40;
    ctx.fillStyle = layout.wallColor;
    ctx.fillRect(-hw - 14, hh, hw - doorHW + 14, 14);
    ctx.fillRect(doorHW, hh, hw - doorHW + 14, 14);
    ctx.fillStyle = layout.wallTrim;
    ctx.fillRect(-hw - 14, hh + 11, hw - doorHW + 14, 3);
    ctx.fillRect(doorHW, hh + 11, hw - doorHW + 14, 3);
    // Doorway exit mat with gentle pulse
    const pulse = 0.25 + Math.sin(this.time * 3.5) * 0.08;
    ctx.fillStyle = '#5a3a22';
    ctx.fillRect(-doorHW + 4, hh - 16, doorHW * 2 - 8, 22);
    ctx.fillStyle = `rgba(253, 224, 71, ${pulse.toFixed(2)})`;
    ctx.fillRect(-doorHW + 8, hh - 12, doorHW * 2 - 16, 14);
    ctx.font = 'bold 10px "Manrope", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillStyle = '#fde68a';
    ctx.fillText('▼ 밖으로 나가기', 0, hh + 29);

    // Flat floor decor (rugs, rune circles)
    for (const p of layout.props) {
      if (p.flat) this.drawProp(ctx, p, false);
    }

    // 3. Y-sorted entities (furniture props, NPC, Player)
    type DrawItem = { sortY: number; draw: () => void };
    const queue: DrawItem[] = [];

    for (const p of layout.props) {
      if (p.flat) continue;
      const chestOpened =
        p.interact?.kind === 'chest' &&
        rpg.data.openedChests.includes(`int_${input.interior.buildingId}_${p.interact.chestIdSuffix ?? 'c'}`);
      queue.push({
        sortY: p.y + (p.kind === 'lantern' || p.kind === 'banner' ? -180 : 0),
        draw: () => this.drawProp(ctx, p, Boolean(chestOpened)),
      });
    }

    // Interior NPC
    const npcSlot = layout.npcSlot;
    const realNpc = this.getInteriorNpc(input.interior, rpg);
    if (npcSlot) {
      queue.push({
        sortY: npcSlot.y,
        draw: () => {
          const fakeNpc: NpcDef = realNpc ?? {
            id: `int_${input.interior.facility}`,
            regionId: rpg.data.regionId,
            name: npcSlot.fallbackName,
            role: npcSlot.fallbackRole,
            cloakColor: npcSlot.cloakColor,
            hairColor: npcSlot.hairColor,
            accentColor: npcSlot.accentColor,
            schedule: { dawn: { x: 0, y: 0, activity: '' }, day: { x: 0, y: 0, activity: '' }, dusk: { x: 0, y: 0, activity: '' }, night: { x: 0, y: 0, activity: '' } },
            dialogueRootId: '',
            dialogueNodes: {},
            personalStory: [],
          };
          const frames = getNpcSpriteFrames(fakeNpc);
          const idx = Math.floor(this.time * 4) % frames.length;
          ctx.fillStyle = 'rgba(0,0,0,0.42)';
          ctx.beginPath();
          ctx.ellipse(npcSlot.x, npcSlot.y + 3, 14, 5.5, 0, 0, Math.PI * 2);
          ctx.fill();
          ctx.drawImage(frames[idx], Math.round(npcSlot.x - NPC_PIVOT_X), Math.round(npcSlot.y - NPC_PIVOT_Y));
          ctx.font = 'bold 10px "Manrope", sans-serif';
          ctx.textAlign = 'center';
          ctx.fillStyle = '#090a10';
          ctx.fillText(fakeNpc.name, npcSlot.x + 1, npcSlot.y - 55);
          ctx.fillStyle = '#f8fafc';
          ctx.fillText(fakeNpc.name, npcSlot.x, npcSlot.y - 56);
        },
      });
    }

    // Player (with distinct class silhouette & equipped weapon/tool!)
    queue.push({
      sortY: input.playerY,
      draw: () => {
        const px = Math.round(input.playerX);
        const py = Math.round(input.playerY);
        ctx.fillStyle = 'rgba(0,0,0,0.48)';
        ctx.beginPath();
        ctx.ellipse(px, py + 3, 17, 6.5, 0, 0, Math.PI * 2);
        ctx.fill();
        const facingLeft =
          input.playerDir === Direction8.W ||
          input.playerDir === Direction8.NW ||
          input.playerDir === Direction8.SW;
        const isMoving =
          input.playerState === AnimState.WALK ||
          input.playerState === AnimState.RUN ||
          input.playerState === AnimState.SPRINT;
        const isRunning =
          input.playerState === AnimState.RUN ||
          input.playerState === AnimState.SPRINT;
        const eqWep = rpg.data.equipment.weapon;
        const wepDef = eqWep ? ITEMS[eqWep.itemId] : null;
        drawHdCharacterWithWeapon(ctx, {
          x: px,
          y: py,
          targetHeight: 78,
          classId: rpg.data.playerClass,
          state: input.playerState,
          dir: input.playerDir,
          frame: input.playerFrame,
          facingLeft,
          moving: isMoving,
          running: isRunning,
          swimming: false,
          swinging: false,
          swingPhase: 0,
          tripProgress: 0,
          time: this.time,
          hitFlash: input.playerFlash,
          weaponItemId: wepDef?.id,
          weaponStyle: wepDef?.weaponStyle,
        });
        void loader;
      },
    });

    queue.sort((a, b) => a.sortY - b.sortY);
    for (const q of queue) q.draw();

    vfx.renderAirEffects(ctx);

    // Warm interior ambient light wash
    const rg = ctx.createRadialGradient(0, -40, 20, 0, 0, Math.max(layout.width, layout.height) * 0.72);
    rg.addColorStop(0, layout.ambientGlow);
    rg.addColorStop(1, 'rgba(0,0,0,0.28)');
    ctx.fillStyle = rg;
    ctx.fillRect(-hw, -hh - 48, layout.width, layout.height + 60);

    // Building name title carved cleanly above back wall
    ctx.font = 'bold 12px "Manrope", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillStyle = 'rgba(248, 250, 252, 0.85)';
    ctx.fillText(input.interior.buildingName, 0, -hh - 60);

    ctx.restore();
  }

  private drawProp(ctx: CanvasRenderingContext2D, p: InteriorProp, chestOpened: boolean): void {
    const x = Math.round(p.x);
    const y = Math.round(p.y);
    const hw = Math.round(p.w * 0.5);
    const hh = Math.round(p.h * 0.5);

    if (p.kind === 'rug') {
      ctx.fillStyle = p.color ?? '#6b1e26';
      ctx.fillRect(x - hw, y - hh, p.w, p.h);
      ctx.strokeStyle = p.accent ?? '#c9a96e';
      ctx.lineWidth = 2;
      ctx.strokeRect(x - hw + 5, y - hh + 5, p.w - 10, p.h - 10);
      return;
    }
    if (p.kind === 'rune_circle') {
      const a = 0.28 + Math.sin(this.time * 2.5) * 0.1;
      ctx.strokeStyle = `rgba(192, 132, 252, ${a.toFixed(2)})`;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.ellipse(x, y, hw, hh, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.beginPath();
      ctx.ellipse(x, y, hw * 0.65, hh * 0.65, 0, 0, Math.PI * 2);
      ctx.stroke();
      return;
    }
    if (p.kind === 'counter') {
      ctx.fillStyle = 'rgba(0,0,0,0.45)';
      ctx.fillRect(x - hw + 2, y + 6, p.w, hh);
      ctx.fillStyle = '#4e311d';
      ctx.fillRect(x - hw, y - hh - 10, p.w, p.h + 10);
      ctx.fillStyle = '#7c5132';
      ctx.fillRect(x - hw - 3, y - hh - 14, p.w + 6, 12);
      ctx.fillStyle = 'rgba(255,255,255,0.1)';
      ctx.fillRect(x - hw - 2, y - hh - 14, p.w + 4, 2);
      // Display trinkets along counter top
      ctx.fillStyle = '#cbd5e1';
      ctx.fillRect(x - 36, y - hh - 11, 16, 4);
      ctx.fillStyle = '#fbbf24';
      ctx.fillRect(x + 28, y - hh - 12, 8, 6);
    } else if (p.kind === 'table') {
      ctx.fillStyle = 'rgba(0,0,0,0.4)';
      ctx.fillRect(x - hw + 2, y + hh - 6, p.w, 8);
      ctx.fillStyle = '#3b2416';
      ctx.fillRect(x - hw + 6, y + 2, 6, hh);
      ctx.fillRect(x + hw - 12, y + 2, 6, hh);
      ctx.fillStyle = '#6c4529';
      ctx.fillRect(x - hw, y - hh, p.w, p.h - 10);
      ctx.fillStyle = 'rgba(255,255,255,0.08)';
      ctx.fillRect(x - hw + 2, y - hh + 2, p.w - 4, 2);
      // Candle & mug
      ctx.fillStyle = '#fef08a';
      ctx.fillRect(x - 4, y - hh + 4, 4, 7);
      ctx.fillStyle = '#f97316';
      ctx.fillRect(x - 3, y - hh + 1, 2, 3);
    } else if (p.kind === 'bed') {
      ctx.fillStyle = 'rgba(0,0,0,0.42)';
      ctx.fillRect(x - hw + 2, y + hh - 2, p.w, 6);
      ctx.fillStyle = '#4a311f';
      ctx.fillRect(x - hw, y - hh, p.w, p.h);
      // Cream pillow
      ctx.fillStyle = '#e2e8f0';
      ctx.fillRect(x - hw + 8, y - hh + 6, p.w - 16, 16);
      // Warm crimson quilt blanket
      ctx.fillStyle = '#7f1d1d';
      ctx.fillRect(x - hw + 4, y - hh + 24, p.w - 8, p.h - 28);
      ctx.fillStyle = '#b91c1c';
      ctx.fillRect(x - hw + 6, y - hh + 26, p.w - 12, 10);
    } else if (p.kind === 'fireplace' || p.kind === 'forge') {
      ctx.fillStyle = '#333642';
      ctx.fillRect(x - hw, y - hh - 24, p.w, p.h + 24);
      ctx.fillStyle = '#4b5060';
      ctx.fillRect(x - hw - 4, y - hh - 28, p.w + 8, 8);
      ctx.fillStyle = '#090a10';
      ctx.fillRect(x - hw + 12, y - hh, p.w - 24, p.h - 6);
      const flick = Math.sin(this.time * 12 + x) * 3;
      const g = ctx.createRadialGradient(x, y, 4, x, y, 86);
      g.addColorStop(0, 'rgba(249, 115, 22, 0.34)');
      g.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(x, y, 86, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#ea580c';
      ctx.fillRect(x - 14, y - 4 + flick * 0.4, 28, 16 - flick * 0.4);
      ctx.fillStyle = '#fde047';
      ctx.fillRect(x - 8, y + flick * 0.6, 16, 11 - flick * 0.5);
    } else if (p.kind === 'anvil') {
      ctx.fillStyle = 'rgba(0,0,0,0.45)';
      ctx.beginPath();
      ctx.ellipse(x, y + 6, 20, 8, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#2d323e';
      ctx.fillRect(x - 12, y - 4, 24, 12);
      ctx.fillStyle = '#64748b';
      ctx.fillRect(x - 18, y - 12, 36, 9);
      ctx.fillRect(x - 22, y - 12, 6, 5);
      ctx.fillStyle = '#cbd5e1';
      ctx.fillRect(x - 16, y - 12, 30, 2);
    } else if (p.kind === 'cauldron') {
      ctx.fillStyle = 'rgba(0,0,0,0.45)';
      ctx.beginPath();
      ctx.ellipse(x, y + 8, 22, 9, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#1e202a';
      ctx.fillRect(x - 18, y - 12, 36, 22);
      ctx.fillStyle = '#33384a';
      ctx.beginPath();
      ctx.ellipse(x, y - 12, 18, 8, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#c084fc';
      ctx.beginPath();
      ctx.ellipse(x, y - 12, 14, 5, 0, 0, Math.PI * 2);
      ctx.fill();
      // Rising bubbles
      const bY = (this.time * 16) % 24;
      ctx.fillStyle = '#e9d5ff';
      ctx.fillRect(x - 4 + Math.round(Math.sin(this.time * 5) * 4), Math.round(y - 16 - bY), 3, 3);
    } else if (p.kind === 'shelf' || p.kind === 'bookshelf') {
      ctx.fillStyle = '#3f291c';
      ctx.fillRect(x - hw, y - hh - 28, p.w, p.h + 28);
      ctx.fillStyle = '#613f2b';
      ctx.fillRect(x - hw + 3, y - hh - 24, p.w - 6, 12);
      ctx.fillRect(x - hw + 3, y - hh - 8, p.w - 6, 12);
      // Colored bottles / books
      const cols = p.kind === 'bookshelf' ? ['#991b1b', '#1e40af', '#166534', '#d97706'] : ['#ef4444', '#38bdf8', '#4ade80', '#c084fc'];
      for (let i = 0; i < Math.floor((p.w - 10) / 8); i++) {
        ctx.fillStyle = cols[i % cols.length];
        ctx.fillRect(x - hw + 6 + i * 8, y - hh - 22, 5, 9);
        ctx.fillStyle = cols[(i + 2) % cols.length];
        ctx.fillRect(x - hw + 6 + i * 8, y - hh - 6, 5, 9);
      }
    } else if (p.kind === 'weapon_rack') {
      ctx.fillStyle = '#4f3321';
      ctx.fillRect(x - hw, y - hh - 22, p.w, 6);
      ctx.fillRect(x - hw, y - hh, p.w, 6);
      for (let bx = x - hw + 10; bx < x + hw - 8; bx += 16) {
        ctx.fillStyle = '#cbd5e1';
        ctx.fillRect(bx, y - hh - 32, 3, 36);
        ctx.fillStyle = '#d97706';
        ctx.fillRect(bx - 3, y - hh - 6, 9, 2);
      }
    } else if (p.kind === 'armor_stand') {
      ctx.fillStyle = '#4a311f';
      ctx.fillRect(x - 10, y - 4, 20, 10);
      ctx.fillStyle = '#64748b';
      ctx.fillRect(x - 10, y - 28, 20, 24);
      ctx.fillStyle = '#cbd5e1';
      ctx.fillRect(x - 6, y - 40, 12, 12);
    } else if (p.kind === 'quest_board') {
      ctx.fillStyle = '#5c3c24';
      ctx.fillRect(x - hw, y - hh - 28, p.w, p.h + 20);
      ctx.fillStyle = '#3b2416';
      ctx.fillRect(x - hw + 4, y - hh - 24, p.w - 8, p.h + 12);
      // Pinned quest parchments
      const notes = [[-24, -20], [-4, -18], [18, -22], [-14, -4], [10, -2]];
      for (const [nx, ny] of notes) {
        ctx.fillStyle = '#e7d7b8';
        ctx.fillRect(x + nx, y - hh + ny, 14, 15);
        ctx.fillStyle = '#991b1b';
        ctx.fillRect(x + nx + 6, y - hh + ny + 1, 2, 2);
      }
    } else if (p.kind === 'trough') {
      ctx.fillStyle = '#473021';
      ctx.fillRect(x - hw, y - hh, p.w, p.h);
      ctx.fillStyle = '#256c85';
      ctx.fillRect(x - hw + 4, y - hh + 4, p.w - 8, p.h - 8);
    } else if (p.kind === 'crate') {
      ctx.fillStyle = '#5c3c24';
      ctx.fillRect(x - hw, y - hh - 8, p.w, p.h + 6);
      ctx.strokeStyle = '#311e10';
      ctx.lineWidth = 2;
      ctx.strokeRect(x - hw, y - hh - 8, p.w, p.h + 6);
    } else if (p.kind === 'barrel') {
      ctx.fillStyle = '#5c3c24';
      ctx.beginPath();
      ctx.ellipse(x, y, hw, hh, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#334155';
      ctx.fillRect(x - hw + 2, y - 4, p.w - 4, 3);
      ctx.fillRect(x - hw + 2, y + 3, p.w - 4, 3);
    } else if (p.kind === 'chest') {
      ctx.fillStyle = chestOpened ? '#3b2b20' : '#6c4223';
      ctx.fillRect(x - hw, y - hh - 6, p.w, p.h + 6);
      ctx.fillStyle = chestOpened ? '#475569' : '#d4a33b';
      ctx.fillRect(x - hw, y - hh + 4, p.w, 3);
      ctx.fillRect(x - 3, y - hh + 2, 6, 7);
    } else if (p.kind === 'banner') {
      ctx.fillStyle = p.color ?? '#991b1b';
      ctx.fillRect(x - hw, y - hh, p.w, p.h);
      ctx.fillStyle = '#c9a96e';
      ctx.fillRect(x - hw + 3, y - hh + 4, p.w - 6, 3);
      ctx.fillRect(x - 2, y - hh + 12, 4, 20);
    } else if (p.kind === 'lantern') {
      const flick = 0.28 + Math.sin(this.time * 8 + x) * 0.05;
      const g = ctx.createRadialGradient(x, y, 2, x, y, 52);
      g.addColorStop(0, `rgba(253, 224, 71, ${flick.toFixed(2)})`);
      g.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(x, y, 52, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#fde047';
      ctx.fillRect(x - 3, y - 4, 6, 8);
    }

    if (p.label) {
      ctx.font = '10px "Manrope", sans-serif';
      ctx.textAlign = 'center';
      ctx.fillStyle = 'rgba(226, 232, 240, 0.72)';
      ctx.fillText(p.label, x, y + hh + 12);
    }
  }
}
