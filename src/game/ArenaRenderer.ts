/**
 * PROJECT ECLIPSE — ArenaRenderer
 * Draws the atmospheric 2D quarter-view ruined cathedral courtyard using crisp
 * pixel geometry: cracked slate flagstones, flickering iron braziers, gothic
 * broken pillars, the Eclipse Shrine, Hollow Sentinel dark-knight enemies,
 * dropped Ember Relics, and Y-sorted THE NAMELESS player sprite.
 */

import { CombatController, EnemyEntity, LootRelic } from './CombatController.ts';
import { CHARACTER_PIVOT_X, CHARACTER_PIVOT_Y } from './data/namelessCharacterData.ts';
import { PlayerController } from './PlayerController.ts';
import { SpriteSheetLoader } from './SpriteSheetLoader.ts';
import { VfxSystem } from './VfxSystem.ts';

interface PillarPos {
  x: number;
  y: number;
  h: number;
}

const PILLARS: PillarPos[] = [
  { x: -255, y: -135, h: 68 },
  { x: 255, y: -135, h: 62 },
  { x: -255, y: 125, h: 52 },
  { x: 255, y: 125, h: 48 },
];

const BRAZIERS = [
  { x: -132, y: -148 },
  { x: 132, y: -148 },
  { x: -185, y: 95 },
  { x: 185, y: 95 },
];

export class ArenaRenderer {
  private time = 0;

  update(dt: number): void {
    this.time += dt;
  }

  render(
    ctx: CanvasRenderingContext2D,
    width: number,
    height: number,
    player: PlayerController,
    combat: CombatController,
    vfx: VfxSystem,
    loader: SpriteSheetLoader,
    showHitboxDebug: boolean
  ): void {
    ctx.imageSmoothingEnabled = false;

    // 1. Deep Eclipse void background
    ctx.fillStyle = '#090a0f';
    ctx.fillRect(0, 0, width, height);

    const cx = Math.round(width * 0.5) + vfx.offsetX;
    const cy = Math.round(height * 0.52) + vfx.offsetY;

    ctx.save();
    ctx.translate(cx, cy);

    // 2. Courtyard slate flagstone arena floor
    this.drawCourtyardFloor(ctx, 320, 196);

    // 3. Eclipse Rune inlay in center stone
    this.drawCenterSeal(ctx);

    // 4. Brazier warm ground pools (drawn before characters)
    for (const b of BRAZIERS) {
      this.drawGlowPool(ctx, b.x, b.y, 68, 'rgba(220, 68, 42, 0.14)');
    }
    if (combat.shrine.lit) {
      this.drawGlowPool(ctx, combat.shrine.x, combat.shrine.y, 115, 'rgba(245, 158, 11, 0.22)');
    } else {
      this.drawGlowPool(ctx, combat.shrine.x, combat.shrine.y, 82, 'rgba(185, 28, 28, 0.16)');
    }

    // 5. Ground-projected slash rings
    vfx.renderGroundEffects(ctx);

    // 6. Optional debug hitbox arc overlay
    if (showHitboxDebug && player.anim.isHitboxActive() && player.anim.def.hitbox) {
      const hb = player.anim.def.hitbox;
      ctx.save();
      ctx.strokeStyle = 'rgba(248, 113, 113, 0.85)';
      ctx.fillStyle = 'rgba(220, 38, 38, 0.22)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.ellipse(player.x, player.y, hb.radius + hb.forwardOffset * 0.3, (hb.radius + hb.forwardOffset * 0.3) * 0.55, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }

    // 7. Build Y-sorted render list (pillars, braziers, shrine, relics, enemies, player)
    type DrawItem = { sortY: number; draw: () => void };
    const queue: DrawItem[] = [];

    for (const p of PILLARS) {
      queue.push({ sortY: p.y, draw: () => this.drawPillar(ctx, p.x, p.y, p.h) });
    }
    for (const b of BRAZIERS) {
      queue.push({ sortY: b.y, draw: () => this.drawBrazier(ctx, b.x, b.y) });
    }
    queue.push({ sortY: combat.shrine.y, draw: () => this.drawShrine(ctx, combat.shrine.x, combat.shrine.y, combat.shrine.lit) });

    for (const r of combat.relics) {
      queue.push({ sortY: r.y, draw: () => this.drawRelic(ctx, r) });
    }
    for (const e of combat.enemies) {
      if (e.state === 'dead') continue;
      queue.push({ sortY: e.y, draw: () => this.drawEnemy(ctx, e) });
    }

    // Player entity (THE NAMELESS)
    const playerScale = 1.6;
    queue.push({
      sortY: player.y,
      draw: () => {
        // Grounded crisp contact shadow
        const shadowScale = Math.max(0.45, 1 - player.z / 110);
        ctx.fillStyle = 'rgba(4, 4, 8, 0.62)';
        ctx.beginPath();
        ctx.ellipse(Math.round(player.x), Math.round(player.y + 4), Math.round(22 * shadowScale), Math.round(9 * shadowScale), 0, 0, Math.PI * 2);
        ctx.fill();

        // Dodge & sprint pixel afterimages
        vfx.renderAfterimages(ctx, loader, playerScale, CHARACTER_PIVOT_X, CHARACTER_PIVOT_Y);

        const drawX = player.x - CHARACTER_PIVOT_X * playerScale;
        const drawY = player.y - player.z - CHARACTER_PIVOT_Y * playerScale;

        loader.drawFrame(ctx, player.anim.state, player.anim.dir, player.anim.frame, drawX, drawY, playerScale);

        if (player.flashIntensity > 0) {
          loader.drawTintedFrame(
            ctx,
            player.anim.state,
            player.anim.dir,
            player.anim.frame,
            drawX,
            drawY,
            playerScale,
            '#ffffff',
            player.flashIntensity * 3.8
          );
        }
      },
    });

    queue.sort((a, b) => a.sortY - b.sortY);
    for (const item of queue) item.draw();

    // 8. Air particles, spell pillars, floating damage text
    vfx.renderAirEffects(ctx);

    ctx.restore();

    // 9. Subtle moody dark fantasy eclipse vignette around arena border
    const grad = ctx.createRadialGradient(
      width * 0.5,
      height * 0.5,
      Math.min(width, height) * 0.28,
      width * 0.5,
      height * 0.5,
      Math.max(width, height) * 0.72
    );
    grad.addColorStop(0, 'rgba(0,0,0,0)');
    grad.addColorStop(1, 'rgba(4, 4, 8, 0.78)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, width, height);
  }

  private drawCourtyardFloor(ctx: CanvasRenderingContext2D, hw: number, hh: number): void {
    // Raised gothic perimeter curb
    ctx.fillStyle = '#0e1018';
    ctx.fillRect(-hw - 12, -hh - 14, (hw + 12) * 2, (hh + 14) * 2 + 12);

    ctx.fillStyle = '#1d202b';
    ctx.fillRect(-hw - 6, -hh - 6, (hw + 6) * 2, (hh + 6) * 2);

    // Individual cracked stone flagstones
    const tileW = 40;
    const tileH = 28;
    for (let y = -hh; y < hh; y += tileH) {
      for (let x = -hw; x < hw; x += tileW) {
        const hash = Math.abs(Math.sin(x * 12.9898 + y * 78.233) * 43758.5453) % 1;
        const shade = hash > 0.75 ? '#1b1e28' : hash > 0.35 ? '#161922' : '#13151d';
        ctx.fillStyle = shade;
        ctx.fillRect(x + 1, y + 1, tileW - 2, tileH - 2);
        // Subtle top bevel highlight
        ctx.fillStyle = '#242836';
        ctx.fillRect(x + 1, y + 1, tileW - 2, 1);
        // Occasional hairline crack
        if (hash > 0.82) {
          ctx.fillStyle = '#0d0f15';
          ctx.fillRect(x + 10, y + 8, 12, 1);
          ctx.fillRect(x + 21, y + 9, 1, 8);
        }
      }
    }

    // Perimeter low balustrade border
    ctx.strokeStyle = '#333849';
    ctx.lineWidth = 2;
    ctx.strokeRect(-hw - 1, -hh - 1, hw * 2 + 2, hh * 2 + 2);
  }

  private drawCenterSeal(ctx: CanvasRenderingContext2D): void {
    ctx.save();
    ctx.translate(0, 8);
    ctx.scale(1, 0.52);
    ctx.strokeStyle = 'rgba(139, 18, 32, 0.28)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(0, 0, 92, 0, Math.PI * 2);
    ctx.stroke();

    ctx.strokeStyle = 'rgba(148, 163, 184, 0.16)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(0, 0, 68, 0, Math.PI * 2);
    ctx.stroke();

    // Eclipse crescent motif inside ring
    ctx.fillStyle = 'rgba(9, 10, 15, 0.72)';
    ctx.beginPath();
    ctx.arc(0, 0, 42, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(185, 28, 28, 0.25)';
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.restore();
  }

  private drawGlowPool(ctx: CanvasRenderingContext2D, x: number, y: number, r: number, color: string): void {
    const pulse = 1 + Math.sin(this.time * 4 + x) * 0.06;
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(1, 0.55);
    const g = ctx.createRadialGradient(0, 0, 4, 0, 0, r * pulse);
    g.addColorStop(0, color);
    g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(0, 0, r * pulse, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  private drawPillar(ctx: CanvasRenderingContext2D, x: number, y: number, h: number): void {
    ctx.fillStyle = 'rgba(0,0,0,0.5)';
    ctx.beginPath();
    ctx.ellipse(x, y + 6, 20, 8, 0, 0, Math.PI * 2);
    ctx.fill();
    // Base
    ctx.fillStyle = '#252936';
    ctx.fillRect(x - 16, y - 6, 32, 12);
    // Shaft
    ctx.fillStyle = '#1b1f2b';
    ctx.fillRect(x - 12, y - h, 24, h);
    ctx.fillStyle = '#2b3042';
    ctx.fillRect(x - 10, y - h, 5, h);
    ctx.fillStyle = '#11131b';
    ctx.fillRect(x + 6, y - h, 6, h);
    // Cracked top
    ctx.fillStyle = '#383e52';
    ctx.fillRect(x - 14, y - h - 4, 28, 6);
  }

  private drawBrazier(ctx: CanvasRenderingContext2D, x: number, y: number): void {
    const flicker = Math.sin(this.time * 14 + x * 0.2) * 2;
    ctx.fillStyle = 'rgba(0,0,0,0.5)';
    ctx.beginPath();
    ctx.ellipse(x, y + 4, 14, 6, 0, 0, Math.PI * 2);
    ctx.fill();
    // Iron bowl & legs
    ctx.fillStyle = '#1c1f28';
    ctx.fillRect(x - 4, y - 16, 8, 18);
    ctx.fillStyle = '#2f3444';
    ctx.fillRect(x - 11, y - 22, 22, 7);
    // Pixel fire
    ctx.fillStyle = '#b91c1c';
    ctx.fillRect(x - 7, y - 30 - flicker * 0.4, 14, 10 + flicker * 0.4);
    ctx.fillStyle = '#ea580c';
    ctx.fillRect(x - 5, y - 34 - flicker * 0.7, 10, 12 + flicker * 0.7);
    ctx.fillStyle = '#fde68a';
    ctx.fillRect(x - 2, y - 29 - flicker * 0.4, 4, 6);
  }

  private drawShrine(ctx: CanvasRenderingContext2D, x: number, y: number, lit: boolean): void {
    ctx.fillStyle = 'rgba(0,0,0,0.55)';
    ctx.beginPath();
    ctx.ellipse(x, y + 6, 28, 11, 0, 0, Math.PI * 2);
    ctx.fill();

    // Stepped stone dais
    ctx.fillStyle = '#222633';
    ctx.fillRect(x - 22, y - 8, 44, 14);
    ctx.fillStyle = '#33394c';
    ctx.fillRect(x - 16, y - 14, 32, 8);
    // Coiled ritual sword thrust into ashes
    ctx.fillStyle = '#475569';
    ctx.fillRect(x - 2, y - 48, 4, 36);
    ctx.fillStyle = '#94a3b8';
    ctx.fillRect(x - 9, y - 38, 18, 3);
    // Flame
    const f = Math.sin(this.time * 10) * 2;
    ctx.fillStyle = lit ? '#f59e0b' : '#991b1b';
    ctx.fillRect(x - 8, y - 28 - f, 16, 16 + f);
    ctx.fillStyle = lit ? '#fef3c7' : '#ff4d6d';
    ctx.fillRect(x - 4, y - 24 - f, 8, 10 + f);
  }

  private drawRelic(ctx: CanvasRenderingContext2D, r: LootRelic): void {
    const bob = Math.sin(r.bobPhase) * 4;
    ctx.fillStyle = 'rgba(0,0,0,0.45)';
    ctx.beginPath();
    ctx.ellipse(r.x, r.y + 3, 9, 4, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = r.kind === 'flask' ? '#dc2626' : '#f59e0b';
    ctx.fillRect(Math.round(r.x - 4), Math.round(r.y - 16 + bob), 8, 8);
    ctx.fillStyle = '#fff1f2';
    ctx.fillRect(Math.round(r.x - 2), Math.round(r.y - 14 + bob), 4, 4);
  }

  private drawEnemy(ctx: CanvasRenderingContext2D, e: EnemyEntity): void {
    const isVanguard = e.name.includes('Vanguard');
    const s = isVanguard ? 1.18 : 1.0;
    const x = Math.round(e.x);
    const y = Math.round(e.y);
    const bob = Math.sin(this.time * (e.state === 'chase' ? 10 : 3.5) + e.id) * 2;

    // Ground shadow
    ctx.fillStyle = 'rgba(0,0,0,0.58)';
    ctx.beginPath();
    ctx.ellipse(x, y + 4, Math.round(18 * s), Math.round(7 * s), 0, 0, Math.PI * 2);
    ctx.fill();

    // Attack telegraph ring (so players can time PARRY!)
    if (e.state === 'windup') {
      ctx.save();
      ctx.strokeStyle = '#fb7185';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.ellipse(x, y + 2, 34, 17, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    const flash = e.hitFlash > 0;
    const armor = flash ? '#f8fafc' : isVanguard ? '#2c222e' : '#252936';
    const trim = flash ? '#ffffff' : isVanguard ? '#b91c1c' : '#64748b';
    const cape = flash ? '#e2e8f0' : isVanguard ? '#3f0f17' : '#181a24';

    // Cape
    ctx.fillStyle = cape;
    ctx.fillRect(x - Math.round(12 * s), y - Math.round((34 - bob) * s), Math.round(24 * s), Math.round(28 * s));
    // Legs
    ctx.fillStyle = '#11131a';
    ctx.fillRect(x - Math.round(7 * s), y - Math.round(16 * s), Math.round(5 * s), Math.round(16 * s));
    ctx.fillRect(x + Math.round(2 * s), y - Math.round(16 * s), Math.round(5 * s), Math.round(16 * s));
    // Torso
    ctx.fillStyle = armor;
    ctx.fillRect(x - Math.round(11 * s), y - Math.round((38 - bob) * s), Math.round(22 * s), Math.round(24 * s));
    // Shoulders
    ctx.fillStyle = trim;
    ctx.fillRect(x - Math.round(15 * s), y - Math.round((38 - bob) * s), Math.round(6 * s), Math.round(8 * s));
    ctx.fillRect(x + Math.round(9 * s), y - Math.round((38 - bob) * s), Math.round(6 * s), Math.round(8 * s));
    // Helm
    ctx.fillStyle = armor;
    ctx.fillRect(x - Math.round(7 * s), y - Math.round((50 - bob) * s), Math.round(14 * s), Math.round(13 * s));
    // Visor & glowing amber-red eye
    ctx.fillStyle = '#09090d';
    ctx.fillRect(x - Math.round(5 * s), y - Math.round((45 - bob) * s), Math.round(10 * s), 3);
    ctx.fillStyle = e.state === 'windup' ? '#fef08a' : '#ff4d4d';
    ctx.fillRect(x - 2, y - Math.round((44 - bob) * s), 4, 2);

    // Weapon pose
    const swingOff = e.state === 'windup' ? -12 : e.state === 'attack' ? 16 : 4;
    ctx.fillStyle = '#94a3b8';
    ctx.fillRect(x + Math.round((12 + swingOff * 0.5) * s), y - Math.round((42 - swingOff * 0.8 - bob) * s), 4, 28);

    // Overhead compact HP bar
    const bw = 32;
    const ratio = Math.max(0, e.hp / e.maxHp);
    ctx.fillStyle = 'rgba(0,0,0,0.75)';
    ctx.fillRect(x - bw / 2 - 1, y - Math.round(60 * s), bw + 2, 5);
    ctx.fillStyle = isVanguard ? '#dc2626' : '#ef4444';
    ctx.fillRect(x - bw / 2, y - Math.round(60 * s) + 1, Math.round(bw * ratio), 3);
  }
}
