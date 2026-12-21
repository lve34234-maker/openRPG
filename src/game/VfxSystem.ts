/**
 * PROJECT ECLIPSE — Pixel VFX System
 * Renders crisp pixel-art visual effects aligned to integer coordinates:
 * 1. Sword attack trails (crimson & silver arcs)
 * 2. Sword clash & parry sparks
 * 3. Crimson dark magic runes & floating embers
 * 4. Black armor-leak smoke wisps
 * 5. Hit impact slashes & white flashes
 * 6. Death ash dissipation
 * 7. Dodge afterimages (ghosted silhouette snapshots)
 * 8. Skill activation expanding rings & pillars
 */

import { AnimState, Direction8 } from './data/namelessCharacterData.ts';
import { SpriteSheetLoader } from './SpriteSheetLoader.ts';

export interface PixelParticle {
  x: number;
  y: number;
  z: number; // height above ground
  vx: number;
  vy: number;
  vz: number;
  gravity: number;
  size: number;
  color: string;
  life: number;
  maxLife: number;
  kind: 'spark' | 'smoke' | 'ember' | 'ash' | 'heal' | 'dust';
}

export interface Afterimage {
  x: number;
  y: number;
  state: AnimState;
  direction: Direction8;
  frame: number;
  life: number;
  maxLife: number;
  color: string;
}

export interface SlashRing {
  x: number;
  y: number;
  angle: number;
  arcSpan: number;
  radius: number;
  color: string;
  life: number;
  maxLife: number;
  thickness: number;
  isFullCircle?: boolean;
}

export interface FloatingText {
  x: number;
  y: number;
  text: string;
  color: string;
  life: number;
  maxLife: number;
}

export interface PillarBurst {
  x: number;
  y: number;
  radius: number;
  height: number;
  color: string;
  life: number;
  maxLife: number;
}

export class VfxSystem {
  particles: PixelParticle[] = [];
  afterimages: Afterimage[] = [];
  rings: SlashRing[] = [];
  texts: FloatingText[] = [];
  pillars: PillarBurst[] = [];
  screenShake = 0;
  private shakeX = 0;
  private shakeY = 0;

  get offsetX(): number {
    return this.shakeX;
  }

  get offsetY(): number {
    return this.shakeY;
  }

  addShake(amount: number): void {
    this.screenShake = Math.max(this.screenShake, amount);
  }

  /** Black leaking armor smoke wisps */
  emitArmorSmoke(x: number, y: number, intensity = 1): void {
    const count = Math.random() < 0.45 * intensity ? 1 : 0;
    for (let i = 0; i < count; i++) {
      this.particles.push({
        x: x + (Math.random() - 0.5) * 18,
        y: y + (Math.random() - 0.5) * 8,
        z: 8 + Math.random() * 28,
        vx: (Math.random() - 0.5) * 16,
        vy: (Math.random() - 0.5) * 8,
        vz: 14 + Math.random() * 18,
        gravity: -4,
        size: Math.random() > 0.65 ? 3 : 2,
        color: Math.random() > 0.8 ? '#8b1220' : '#14111c',
        life: 0.45 + Math.random() * 0.35,
        maxLife: 0.8,
        kind: 'smoke',
      });
    }
  }

  emitFootstepDust(x: number, y: number): void {
    for (let i = 0; i < 4; i++) {
      this.particles.push({
        x: x + (Math.random() - 0.5) * 14,
        y: y + (Math.random() - 0.5) * 6,
        z: 1 + Math.random() * 3,
        vx: (Math.random() - 0.5) * 32,
        vy: (Math.random() - 0.5) * 14,
        vz: 10 + Math.random() * 16,
        gravity: 55,
        size: Math.random() > 0.5 ? 2 : 3,
        color: Math.random() > 0.4 ? '#3e424e' : '#252833',
        life: 0.25 + Math.random() * 0.16,
        maxLife: 0.42,
        kind: 'dust',
      });
    }
  }

  emitAfterimage(x: number, y: number, state: AnimState, direction: Direction8, frame: number, color = '#7a1022'): void {
    this.afterimages.push({
      x,
      y,
      state,
      direction,
      frame,
      life: 0.26,
      maxLife: 0.26,
      color,
    });
  }

  /** Sword slash crescent trail effect */
  emitSlashTrail(
    x: number,
    y: number,
    angle: number,
    radius: number,
    type: 'slash_right' | 'slash_up' | 'slash_down' | 'slash_heavy' | 'slash_charge' | 'shockwave'
  ): void {
    const isFull = type === 'slash_charge' || type === 'shockwave';
    this.rings.push({
      x,
      y,
      angle,
      arcSpan: isFull ? Math.PI * 2 : type === 'slash_heavy' ? 2.8 : 2.1,
      radius,
      color: type === 'shockwave' ? '#ff2a46' : '#dc2626',
      life: isFull ? 0.34 : 0.20,
      maxLife: isFull ? 0.34 : 0.20,
      thickness: type === 'slash_heavy' || isFull ? 7 : 5,
      isFullCircle: isFull,
    });

    // Scatter glowing embers along arc
    const count = isFull ? 22 : 10;
    for (let i = 0; i < count; i++) {
      const a = isFull ? (i / count) * Math.PI * 2 : angle + (Math.random() - 0.5) * 1.9;
      this.particles.push({
        x: x + Math.cos(a) * (radius * 0.8),
        y: y + Math.sin(a) * (radius * 0.48),
        z: 16 + Math.random() * 14,
        vx: Math.cos(a) * (45 + Math.random() * 60),
        vy: Math.sin(a) * (25 + Math.random() * 32),
        vz: 20 + Math.random() * 45,
        gravity: 90,
        size: Math.random() > 0.4 ? 2 : 3,
        color: Math.random() > 0.35 ? '#ff3b52' : '#f8d7da',
        life: 0.24 + Math.random() * 0.2,
        maxLife: 0.44,
        kind: 'ember',
      });
    }
  }

  /** Sword clash & metallic hit sparks */
  emitHitSparks(x: number, y: number, count = 14, parry = false): void {
    for (let i = 0; i < count; i++) {
      const a = Math.random() * Math.PI * 2;
      const spd = parry ? 95 + Math.random() * 120 : 65 + Math.random() * 95;
      this.particles.push({
        x,
        y,
        z: 22 + Math.random() * 12,
        vx: Math.cos(a) * spd,
        vy: Math.sin(a) * spd * 0.55,
        vz: 40 + Math.random() * 85,
        gravity: 260,
        size: parry && i % 3 === 0 ? 3 : 2,
        color: parry
          ? i % 2 === 0 ? '#ffffff' : '#ffcf99'
          : i % 3 === 0 ? '#ffe4e6' : '#f43f5e',
        life: 0.22 + Math.random() * 0.24,
        maxLife: 0.46,
        kind: 'spark',
      });
    }
    this.addShake(parry ? 6 : 4);
  }

  emitDeathAsh(x: number, y: number): void {
    for (let i = 0; i < 36; i++) {
      this.particles.push({
        x: x + (Math.random() - 0.5) * 26,
        y: y + (Math.random() - 0.5) * 14,
        z: 2 + Math.random() * 34,
        vx: (Math.random() - 0.5) * 48,
        vy: (Math.random() - 0.5) * 24,
        vz: 24 + Math.random() * 58,
        gravity: -18,
        size: Math.random() > 0.5 ? 3 : 2,
        color: i % 4 === 0 ? '#ff334b' : i % 2 === 0 ? '#4b5063' : '#1b1d26',
        life: 0.75 + Math.random() * 0.75,
        maxLife: 1.5,
        kind: 'ash',
      });
    }
  }

  emitHealAura(x: number, y: number): void {
    for (let i = 0; i < 20; i++) {
      const a = Math.random() * Math.PI * 2;
      const r = Math.random() * 20;
      this.particles.push({
        x: x + Math.cos(a) * r,
        y: y + Math.sin(a) * r * 0.5,
        z: 4 + Math.random() * 14,
        vx: (Math.random() - 0.5) * 14,
        vy: (Math.random() - 0.5) * 8,
        vz: 38 + Math.random() * 36,
        gravity: -20,
        size: Math.random() > 0.45 ? 2 : 3,
        color: i % 2 === 0 ? '#ff4757' : '#ffd1d6',
        life: 0.45 + Math.random() * 0.35,
        maxLife: 0.8,
        kind: 'heal',
      });
    }
  }

  emitSkillBurst(x: number, y: number, color = '#dc2626'): void {
    this.pillars.push({
      x,
      y,
      radius: 42,
      height: 110,
      color,
      life: 0.42,
      maxLife: 0.42,
    });
    this.rings.push({
      x,
      y,
      angle: 0,
      arcSpan: Math.PI * 2,
      radius: 78,
      color,
      life: 0.44,
      maxLife: 0.44,
      thickness: 6,
      isFullCircle: true,
    });
    this.emitHitSparks(x, y, 22, false);
    this.addShake(7);
  }

  emitText(x: number, y: number, text: string, color = '#f8fafc'): void {
    this.texts.push({
      x: x + (Math.random() - 0.5) * 14,
      y: y - 48,
      text,
      color,
      life: 0.72,
      maxLife: 0.72,
    });
  }

  update(dt: number): void {
    if (this.screenShake > 0.05) {
      this.shakeX = Math.round((Math.random() - 0.5) * this.screenShake * 2);
      this.shakeY = Math.round((Math.random() - 0.5) * this.screenShake * 2);
      this.screenShake = Math.max(0, this.screenShake - dt * 26);
    } else {
      this.shakeX = 0;
      this.shakeY = 0;
    }

    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.life -= dt;
      if (p.life <= 0) {
        this.particles.splice(i, 1);
        continue;
      }
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.z += p.vz * dt;
      p.vz -= p.gravity * dt;
      if (p.z < 0 && p.kind !== 'smoke') {
        p.z = 0;
        p.vz *= -0.3;
        p.vx *= 0.65;
        p.vy *= 0.65;
      }
    }

    for (let i = this.afterimages.length - 1; i >= 0; i--) {
      this.afterimages[i].life -= dt;
      if (this.afterimages[i].life <= 0) this.afterimages.splice(i, 1);
    }

    for (let i = this.rings.length - 1; i >= 0; i--) {
      this.rings[i].life -= dt;
      if (this.rings[i].life <= 0) this.rings.splice(i, 1);
    }

    for (let i = this.pillars.length - 1; i >= 0; i--) {
      this.pillars[i].life -= dt;
      if (this.pillars[i].life <= 0) this.pillars.splice(i, 1);
    }

    for (let i = this.texts.length - 1; i >= 0; i--) {
      const t = this.texts[i];
      t.life -= dt;
      t.y -= 32 * dt;
      if (t.life <= 0) this.texts.splice(i, 1);
    }
  }

  renderGroundEffects(ctx: CanvasRenderingContext2D): void {
    // Ground-projected crimson/silver rune slash rings
    for (const r of this.rings) {
      const p = 1 - r.life / r.maxLife;
      const alpha = Math.max(0, 1 - p);
      const rad = r.radius * (r.isFullCircle ? 0.45 + p * 0.8 : 0.78 + p * 0.35);

      ctx.save();
      ctx.translate(Math.round(r.x), Math.round(r.y - 6));
      ctx.scale(1, 0.52); // quarter-view ground ellipse
      ctx.globalAlpha = alpha * 0.85;
      ctx.strokeStyle = r.color;
      ctx.lineWidth = Math.max(2, Math.round(r.thickness * (1 - p * 0.6)));
      ctx.beginPath();
      ctx.arc(0, 0, rad, r.angle - r.arcSpan * 0.5, r.angle + r.arcSpan * 0.5);
      ctx.stroke();

      ctx.strokeStyle = '#ffe4e6';
      ctx.lineWidth = 2;
      ctx.globalAlpha = alpha * 0.9;
      ctx.beginPath();
      ctx.arc(0, 0, rad + 2, r.angle - r.arcSpan * 0.45, r.angle + r.arcSpan * 0.45);
      ctx.stroke();
      ctx.restore();
    }
  }

  renderAfterimages(
    ctx: CanvasRenderingContext2D,
    loader: SpriteSheetLoader,
    scale: number,
    pivotX: number,
    pivotY: number,
    classId = 'eclipse_knight'
  ): void {
    for (const a of this.afterimages) {
      const alpha = (a.life / a.maxLife) * 0.36;
      ctx.save();
      ctx.globalAlpha = alpha;
      loader.drawClassFrame(
        ctx,
        classId,
        a.state,
        a.direction,
        a.frame,
        a.x - pivotX * scale,
        a.y - pivotY * scale,
        scale
      );
      ctx.restore();
    }
  }

  renderAirEffects(ctx: CanvasRenderingContext2D): void {
    // Vertical eclipse spell pillars
    for (const pl of this.pillars) {
      const p = 1 - pl.life / pl.maxLife;
      const w = Math.round(pl.radius * (1 - p * 0.6));
      ctx.save();
      ctx.globalAlpha = (1 - p) * 0.45;
      ctx.fillStyle = pl.color;
      ctx.fillRect(Math.round(pl.x - w), Math.round(pl.y - pl.height), w * 2, pl.height);
      ctx.globalAlpha = (1 - p) * 0.65;
      ctx.fillStyle = '#fecdd3';
      ctx.fillRect(Math.round(pl.x - w * 0.25), Math.round(pl.y - pl.height), Math.max(2, Math.round(w * 0.5)), pl.height);
      ctx.restore();
    }

    // Crisp integer pixel particles
    for (const pt of this.particles) {
      const alpha = Math.max(0, Math.min(1, pt.life / pt.maxLife));
      ctx.save();
      ctx.globalAlpha = pt.kind === 'smoke' ? alpha * 0.55 : alpha;
      ctx.fillStyle = pt.color;
      ctx.fillRect(
        Math.round(pt.x - pt.size * 0.5),
        Math.round(pt.y - pt.z - pt.size * 0.5),
        pt.size,
        pt.size
      );
      ctx.restore();
    }

    // Floating combat numbers
    for (const t of this.texts) {
      const alpha = Math.max(0, Math.min(1, t.life / t.maxLife * 1.3));
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.font = 'bold 12px "IBM Plex Mono", monospace';
      ctx.textAlign = 'center';
      ctx.fillStyle = '#06060a';
      ctx.fillText(t.text, Math.round(t.x) + 1, Math.round(t.y) + 1);
      ctx.fillStyle = t.color;
      ctx.fillText(t.text, Math.round(t.x), Math.round(t.y));
      ctx.restore();
    }
  }
}
