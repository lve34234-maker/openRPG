/**
 * PROJECT ECLIPSE — CombatController
 * Manages:
 * - Frame-accurate active hitbox collision checks against enemies
 * - Hollow Sentinel enemy AI (approach, telegraph, parryable swing, stagger, death)
 * - Directional hit reaction selection (HIT_FRONT vs HIT_BACK vs KNOCKBACK)
 * - Block damage mitigation & timed Parry counter-deflection
 * - Dropped Ember Relics (E to pickup) & Eclipse Brazier Shrine (E to interact)
 */

import { DIRECTION_META, Direction8, HitboxSpec } from './data/namelessCharacterData.ts';
import { SoundEngine } from './SoundEngine.ts';
import { VfxSystem } from './VfxSystem.ts';

export type EnemyState = 'idle' | 'chase' | 'windup' | 'attack' | 'stagger' | 'dead';

export interface EnemyEntity {
  id: number;
  name: string;
  x: number;
  y: number;
  vx: number;
  vy: number;
  hp: number;
  maxHp: number;
  state: EnemyState;
  stateTimer: number;
  hitFlash: number;
  facingX: number;
  facingY: number;
  hitByAttackId: number;
  attackDelivered: boolean;
  respawnTimer: number;
}

export interface LootRelic {
  id: number;
  x: number;
  y: number;
  kind: 'ember' | 'flask';
  bobPhase: number;
}

export interface ShrineProp {
  x: number;
  y: number;
  lit: boolean;
  cooldown: number;
}

export interface DamagePlayerResult {
  outcome: 'hit_front' | 'hit_back' | 'knockback' | 'blocked' | 'parried' | 'dodged';
  damage: number;
}

export class CombatController {
  enemies: EnemyEntity[] = [];
  relics: LootRelic[] = [];
  shrine: ShrineProp = { x: 0, y: -135, lit: false, cooldown: 0 };
  totalKills = 0;
  totalRelics = 0;
  totalParries = 0;

  private nextEnemyId = 1;
  private nextRelicId = 1;
  private currentAttackInstanceId = 1;
  private arenaHalfW: number;
  private arenaHalfH: number;

  constructor(arenaHalfW: number, arenaHalfH: number) {
    this.arenaHalfW = arenaHalfW;
    this.arenaHalfH = arenaHalfH;
    this.spawnInitialWave();
  }

  resetArena(): void {
    this.enemies = [];
    this.relics = [];
    this.shrine = { x: 0, y: -135, lit: false, cooldown: 0 };
    this.totalKills = 0;
    this.totalRelics = 0;
    this.totalParries = 0;
    this.spawnInitialWave();
  }

  private spawnInitialWave(): void {
    this.spawnEnemy(-165, -40, 'Hollow Sentinel');
    this.spawnEnemy(170, -25, 'Hollow Sentinel');
    this.spawnEnemy(0, 125, 'Eclipse Vanguard');
  }

  spawnEnemy(x: number, y: number, name = 'Hollow Sentinel'): void {
    const isVanguard = name.includes('Vanguard');
    this.enemies.push({
      id: this.nextEnemyId++,
      name,
      x,
      y,
      vx: 0,
      vy: 0,
      hp: isVanguard ? 140 : 95,
      maxHp: isVanguard ? 140 : 95,
      state: 'idle',
      stateTimer: 0.4 + Math.random() * 0.4,
      hitFlash: 0,
      facingX: 0,
      facingY: 1,
      hitByAttackId: -1,
      attackDelivered: false,
      respawnTimer: 0,
    });
  }

  beginNewAttack(): number {
    this.currentAttackInstanceId++;
    return this.currentAttackInstanceId;
  }

  /** Evaluate player's active hitbox against living enemies */
  resolvePlayerHitbox(
    px: number,
    py: number,
    dir: Direction8,
    hitbox: HitboxSpec,
    attackInstanceId: number,
    vfx: VfxSystem,
    sound: SoundEngine
  ): { hits: number; killed: number; manaGain: number } {
    const dVec = DIRECTION_META[dir];
    const centerX = px + dVec.vx * hitbox.forwardOffset;
    const centerY = py + dVec.vy * hitbox.forwardOffset;
    const aimAngle = Math.atan2(dVec.vy, dVec.vx);

    let hits = 0;
    let killed = 0;

    for (const enemy of this.enemies) {
      if (enemy.state === 'dead' || enemy.hitByAttackId === attackInstanceId) continue;
      const distToCenter = Math.hypot(enemy.x - centerX, enemy.y - centerY);
      const distToPlayer = Math.hypot(enemy.x - px, enemy.y - py);
      const withinCircle = distToCenter <= hitbox.radius + 18;
      const toEnemyAngle = Math.atan2(enemy.y - py, enemy.x - px);
      let diff = toEnemyAngle - aimAngle;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;
      const withinArc = Math.abs(diff) <= hitbox.arcHalfAngle && distToPlayer <= hitbox.forwardOffset + hitbox.radius + 16;

      if (!withinCircle && !withinArc) continue;

      enemy.hitByAttackId = attackInstanceId;
      enemy.hp -= hitbox.damage;
      enemy.hitFlash = 0.14;
      hits++;

      const pushLen = Math.max(1, Math.hypot(enemy.x - px, enemy.y - py));
      const nx = (enemy.x - px) / pushLen;
      const ny = (enemy.y - py) / pushLen;
      enemy.vx = nx * hitbox.knockback;
      enemy.vy = ny * hitbox.knockback * 0.72;
      enemy.state = 'stagger';
      enemy.stateTimer = 0.36;

      const isHeavy = hitbox.damage >= 45;
      vfx.emitHitSparks(enemy.x, enemy.y, isHeavy ? 18 : 11, false);
      vfx.emitText(enemy.x, enemy.y, `${hitbox.damage}`, isHeavy ? '#ff4a5e' : '#f1f5f9');
      sound.playHit(isHeavy);

      if (enemy.hp <= 0) {
        enemy.hp = 0;
        enemy.state = 'dead';
        enemy.respawnTimer = 4.2;
        killed++;
        this.totalKills++;
        vfx.emitDeathAsh(enemy.x, enemy.y);
        // Drop relic or flask
        this.relics.push({
          id: this.nextRelicId++,
          x: enemy.x,
          y: enemy.y,
          kind: Math.random() > 0.65 ? 'flask' : 'ember',
          bobPhase: Math.random() * Math.PI * 2,
        });
      }
    }

    return {
      hits,
      killed,
      manaGain: hits > 0 ? Math.max(0, hitbox.manaGain) * hits : 0,
    };
  }

  /** Find nearest interactable object (shrine or dropped relic) */
  getNearbyInteractable(px: number, py: number): { type: 'relic' | 'shrine'; label: string; relic?: LootRelic } | null {
    for (const r of this.relics) {
      if (Math.hypot(r.x - px, r.y - py) < 52) {
        return {
          type: 'relic',
          label: r.kind === 'flask' ? '[E] Crimson Flask' : '[E] Ember Relic',
          relic: r,
        };
      }
    }
    if (Math.hypot(this.shrine.x - px, this.shrine.y - py) < 68 && this.shrine.cooldown <= 0) {
      return {
        type: 'shrine',
        label: this.shrine.lit ? '[E] Rest at Brazier' : '[E] Ignite Eclipse Brazier',
      };
    }
    return null;
  }

  consumeRelic(id: number): LootRelic | null {
    const idx = this.relics.findIndex((r) => r.id === id);
    if (idx === -1) return null;
    const [relic] = this.relics.splice(idx, 1);
    this.totalRelics++;
    return relic;
  }

  /** Update enemy AI & deliver attacks to player callback */
  update(
    dt: number,
    px: number,
    py: number,
    playerDead: boolean,
    vfx: VfxSystem,
    onEnemyAttack: (ex: number, ey: number, damage: number) => DamagePlayerResult
  ): void {
    if (this.shrine.cooldown > 0) this.shrine.cooldown = Math.max(0, this.shrine.cooldown - dt);

    for (const r of this.relics) {
      r.bobPhase += dt * 3.8;
    }

    for (const e of this.enemies) {
      if (e.hitFlash > 0) e.hitFlash = Math.max(0, e.hitFlash - dt);

      if (e.state === 'dead') {
        e.respawnTimer -= dt;
        if (e.respawnTimer <= 0) {
          // Respawn fresh Hollow Sentinel at edge of arena
          const angle = Math.random() * Math.PI * 2;
          e.x = Math.cos(angle) * (this.arenaHalfW * 0.68);
          e.y = Math.sin(angle) * (this.arenaHalfH * 0.62);
          e.hp = e.maxHp;
          e.state = 'idle';
          e.stateTimer = 0.7;
          e.vx = 0;
          e.vy = 0;
        }
        continue;
      }

      // Apply knockback friction
      e.x += e.vx * dt;
      e.y += e.vy * dt;
      e.vx *= Math.pow(0.06, dt);
      e.vy *= Math.pow(0.06, dt);
      e.x = Math.max(-this.arenaHalfW + 24, Math.min(this.arenaHalfW - 24, e.x));
      e.y = Math.max(-this.arenaHalfH + 24, Math.min(this.arenaHalfH - 24, e.y));

      if (playerDead) {
        e.state = 'idle';
        continue;
      }

      const dx = px - e.x;
      const dy = py - e.y;
      const dist = Math.hypot(dx, dy);

      e.stateTimer -= dt;

      switch (e.state) {
        case 'stagger':
          if (e.stateTimer <= 0) {
            e.state = 'chase';
            e.stateTimer = 0.2;
          }
          break;

        case 'idle':
          if (dist < 320 && e.stateTimer <= 0) {
            e.state = 'chase';
          }
          break;

        case 'chase':
          if (dist > 1) {
            e.facingX = dx / dist;
            e.facingY = dy / dist;
          }
          if (dist <= 54) {
            e.state = 'windup';
            e.stateTimer = 0.52;
            e.attackDelivered = false;
          } else {
            const spd = e.name.includes('Vanguard') ? 76 : 62;
            e.x += e.facingX * spd * dt;
            e.y += e.facingY * spd * dt * 0.78;
          }
          break;

        case 'windup':
          if (e.stateTimer <= 0) {
            e.state = 'attack';
            e.stateTimer = 0.26;
          }
          break;

        case 'attack':
          if (!e.attackDelivered && e.stateTimer <= 0.16) {
            e.attackDelivered = true;
            if (dist <= 76) {
              const dmg = e.name.includes('Vanguard') ? 22 : 14;
              const res = onEnemyAttack(e.x, e.y, dmg);
              if (res.outcome === 'parried') {
                e.state = 'stagger';
                e.stateTimer = 1.45;
                e.vx = -e.facingX * 190;
                e.vy = -e.facingY * 140;
                this.totalParries++;
                vfx.emitHitSparks(px, py, 22, true);
                vfx.emitText(px, py - 12, 'PARRY!', '#ffffff');
              } else if (res.outcome === 'blocked') {
                e.vx = -e.facingX * 85;
                e.vy = -e.facingY * 60;
                vfx.emitHitSparks(px, py, 8, true);
                vfx.emitText(px, py - 10, `BLOCKED -${res.damage}`, '#cbd5e1');
              }
            }
          }
          if (e.stateTimer <= 0) {
            e.state = 'chase';
            e.stateTimer = 0.5;
          }
          break;
      }
    }
  }
}
