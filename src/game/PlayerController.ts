/**
 * PROJECT ECLIPSE — PlayerController
 * Connects keyboard & mouse input directly to AnimationController & CombatController:
 *   WASD       : 8-direction quarter-view movement
 *   Shift      : Run -> Sprint escalation
 *   Space      : Dodge phantom dash (i-frames + afterimages)
 *   Left Click : 3-hit combo (Attack_01 -> Attack_02 -> Attack_03) / Hold for Heavy/Charged
 *   Right Click: Block stance (tap near enemy strike for timed Parry!)
 *   Q          : Special Skill (Cast_Skill crimson nova)
 *   E          : Interact with shrine / Pickup Ember Relic
 *   1          : Heavy Attack (Crimson Cleave)
 *   2          : Dodge Dash Burst
 *   3          : Drink Crimson Potion Flask
 *   4          : Charged Attack (Eclipse Tempest)
 *   J          : Jump -> Fall -> Landing arc
 *   V          : Victory pose
 */

import { AnimationController } from './AnimationController.ts';
import { CombatController, DamagePlayerResult } from './CombatController.ts';
import {
  ANIMATION_DEFS,
  AnimState,
  DIRECTION_META,
  Direction8,
  vectorToDirection8,
} from './data/namelessCharacterData.ts';
import { SoundEngine } from './SoundEngine.ts';
import { VfxSystem } from './VfxSystem.ts';

export interface PlayerHudSnapshot {
  hp: number;
  maxHp: number;
  stamina: number;
  maxStamina: number;
  mana: number;
  maxMana: number;
  potions: number;
  state: AnimState;
  direction: Direction8;
  frame: number;
  totalFrames: number;
  isSprinting: boolean;
  isBlocking: boolean;
  kills: number;
  relics: number;
  parries: number;
  comboStep: number;
  interactPrompt: string | null;
  cooldowns: { q: number; s1: number; s2: number; s3: number; s4: number };
  dead: boolean;
}

export class PlayerController {
  x = 0;
  y = 10;
  z = 0; // vertical jump height
  vz = 0;
  vx = 0;
  vy = 0;

  hp = 140;
  maxHp = 140;
  stamina = 100;
  maxStamina = 100;
  mana = 80;
  maxMana = 100;
  potions = 3;

  readonly anim = new AnimationController();
  private keys = new Set<string>();
  private mouseLeftDown = false;
  private mouseLeftHoldSec = 0;
  private mouseRightDown = false;
  private parryWindowSec = 0;
  private invulnSec = 0;
  private hitFlash = 0;

  private sprintHoldSec = 0;
  private comboStep = 0;
  private comboResetTimer = 0;
  private queuedAttack = false;
  private activeAttackId = -1;
  private afterimageTimer = 0;

  private cooldowns = { q: 0, s1: 0, s2: 0, s3: 0, s4: 0 };
  private arenaHalfW: number;
  private arenaHalfH: number;

  private sound: SoundEngine;
  private vfx: VfxSystem;
  private combat: CombatController;

  constructor(
    arenaHalfW: number,
    arenaHalfH: number,
    combat: CombatController,
    vfx: VfxSystem,
    sound: SoundEngine
  ) {
    this.arenaHalfW = arenaHalfW;
    this.arenaHalfH = arenaHalfH;
    this.combat = combat;
    this.vfx = vfx;
    this.sound = sound;

    this.anim.onEvent((e) => {
      if (e.type === 'step') {
        this.sound.playStep();
        this.vfx.emitFootstepDust(this.x, this.y);
      } else if (e.type === 'hitbox_enter' && e.hitbox) {
        const heavy = e.hitbox.damage >= 45;
        this.sound.playSwing(heavy);
        const dirVec = DIRECTION_META[this.anim.dir];
        const aimAngle = Math.atan2(dirVec.vy, dirVec.vx);
        this.vfx.emitSlashTrail(this.x, this.y, aimAngle, e.hitbox.radius + 10, e.hitbox.vfxType);
        if (e.hitbox.vfxType === 'shockwave') {
          this.sound.playCast();
          this.vfx.emitSkillBurst(this.x, this.y, '#dc2626');
        }
      } else if (e.type === 'special') {
        if (e.state === AnimState.DRINK_POTION) {
          this.hp = Math.min(this.maxHp, this.hp + 58);
          this.sound.playHeal();
          this.vfx.emitHealAura(this.x, this.y);
          this.vfx.emitText(this.x, this.y, '+58 HP', '#ff6b7d');
        } else if (e.state === AnimState.INTERACT) {
          this.combat.shrine.lit = true;
          this.combat.shrine.cooldown = 3.0;
          this.hp = this.maxHp;
          this.mana = this.maxMana;
          this.potions = Math.max(this.potions, 3);
          this.sound.playHeal();
          this.vfx.emitSkillBurst(this.combat.shrine.x, this.combat.shrine.y, '#f59e0b');
          this.vfx.emitText(this.x, this.y, 'RESTORED', '#fde68a');
        } else if (e.state === AnimState.PICKUP) {
          const nearby = this.combat.getNearbyInteractable(this.x, this.y);
          if (nearby?.type === 'relic' && nearby.relic) {
            const relic = this.combat.consumeRelic(nearby.relic.id);
            if (relic?.kind === 'flask') {
              this.potions++;
              this.vfx.emitText(this.x, this.y, '+1 FLASK', '#fca5a5');
            } else {
              this.mana = Math.min(this.maxMana, this.mana + 35);
              this.vfx.emitText(this.x, this.y, '+35 MANA', '#fca5a5');
            }
            this.sound.playHeal();
          }
        }
      } else if (e.type === 'complete') {
        if (e.state === AnimState.LANDING || e.state === AnimState.ATTACK_01 || e.state === AnimState.ATTACK_02 || e.state === AnimState.ATTACK_03 || e.state === AnimState.HEAVY_ATTACK || e.state === AnimState.CHARGED_ATTACK || e.state === AnimState.PARRY || e.state === AnimState.DODGE || e.state === AnimState.HIT || e.state === AnimState.HIT_BACK || e.state === AnimState.KNOCKBACK || e.state === AnimState.INTERACT || e.state === AnimState.PICKUP || e.state === AnimState.DRINK_POTION || e.state === AnimState.CAST_SKILL || e.state === AnimState.TURN) {
          if (this.queuedAttack && (e.state === AnimState.ATTACK_01 || e.state === AnimState.ATTACK_02)) {
            this.queuedAttack = false;
            this.startLightCombo();
          } else {
            this.returnToLocomotion();
          }
        }
      }
    });
  }

  get flashIntensity(): number {
    return this.hitFlash;
  }

  get isDead(): boolean {
    return this.anim.state === AnimState.DEATH;
  }

  respawn(): void {
    this.x = 0;
    this.y = 10;
    this.z = 0;
    this.vz = 0;
    this.hp = this.maxHp;
    this.stamina = this.maxStamina;
    this.mana = 80;
    this.potions = 3;
    this.invulnSec = 1.0;
    this.comboStep = 0;
    this.anim.play(AnimState.IDLE, true);
  }

  handleKeyDown(code: string): void {
    this.sound.unlock();
    const isNew = !this.keys.has(code);
    this.keys.add(code);
    if (!isNew || this.isDead) return;

    if (code === 'Space') {
      this.tryDodge();
    } else if (code === 'KeyJ') {
      this.tryJump();
    } else if (code === 'KeyQ') {
      this.tryCastSkill();
    } else if (code === 'KeyE') {
      this.tryInteract();
    } else if (code === 'Digit1') {
      this.tryHeavyAttack();
    } else if (code === 'Digit2') {
      this.tryDodge(true);
    } else if (code === 'Digit3') {
      this.tryDrinkPotion();
    } else if (code === 'Digit4') {
      this.tryChargedAttack();
    } else if (code === 'KeyV') {
      this.anim.play(AnimState.VICTORY, true);
    } else if (code === 'KeyH') {
      // Quick manual hit test trigger
      this.receiveDamage(this.x + DIRECTION_META[this.anim.dir].vx * 40, this.y + DIRECTION_META[this.anim.dir].vy * 40, 12);
    }
  }

  handleKeyUp(code: string): void {
    this.keys.delete(code);
  }

  handleMouseDown(button: number): void {
    this.sound.unlock();
    if (this.isDead) return;
    if (button === 0) {
      this.mouseLeftDown = true;
      this.mouseLeftHoldSec = 0;
      if (this.anim.state === AnimState.ATTACK_01 || this.anim.state === AnimState.ATTACK_02) {
        if (this.anim.canCancel()) {
          this.startLightCombo();
        } else {
          this.queuedAttack = true;
        }
      } else {
        this.startLightCombo();
      }
    } else if (button === 2) {
      this.mouseRightDown = true;
      // Brief timed parry window when raising guard!
      if (this.anim.canCancel()) {
        this.parryWindowSec = 0.24;
        this.anim.play(AnimState.BLOCK);
      }
    }
  }

  handleMouseUp(button: number): void {
    if (button === 0) {
      if (this.mouseLeftDown && this.mouseLeftHoldSec >= 0.42 && !this.isDead) {
        this.tryChargedAttack();
      }
      this.mouseLeftDown = false;
      this.mouseLeftHoldSec = 0;
    } else if (button === 2) {
      this.mouseRightDown = false;
      if (this.anim.state === AnimState.BLOCK) {
        this.returnToLocomotion();
      }
    }
  }

  private getInputVector(): { dx: number; dy: number } {
    let dx = 0;
    let dy = 0;
    if (this.keys.has('KeyA') || this.keys.has('ArrowLeft')) dx -= 1;
    if (this.keys.has('KeyD') || this.keys.has('ArrowRight')) dx += 1;
    if (this.keys.has('KeyW') || this.keys.has('ArrowUp')) dy -= 1;
    if (this.keys.has('KeyS') || this.keys.has('ArrowDown')) dy += 1;
    const len = Math.hypot(dx, dy);
    if (len > 0) {
      dx /= len;
      dy /= len;
    }
    return { dx, dy };
  }

  private startLightCombo(): void {
    if (this.stamina < 8) return;
    const nextState =
      this.comboStep === 0
        ? AnimState.ATTACK_01
        : this.comboStep === 1
        ? AnimState.ATTACK_02
        : AnimState.ATTACK_03;
    const def = ANIMATION_DEFS[nextState];
    if (this.anim.play(nextState, true)) {
      this.stamina = Math.max(0, this.stamina - (def.hitbox?.staminaCost ?? 12));
      this.activeAttackId = this.combat.beginNewAttack();
      this.comboStep = (this.comboStep + 1) % 3;
      this.comboResetTimer = 0.85;
      // Aim toward held input if moving
      const { dx, dy } = this.getInputVector();
      if (dx !== 0 || dy !== 0) {
        this.anim.setDirection(vectorToDirection8(dx, dy));
      }
    }
  }

  tryHeavyAttack(): void {
    if (this.cooldowns.s1 > 0 || this.stamina < 20) return;
    if (!this.anim.canCancel()) return;
    this.cooldowns.s1 = 2.0;
    this.stamina = Math.max(0, this.stamina - 24);
    this.activeAttackId = this.combat.beginNewAttack();
    this.comboStep = 0;
    this.anim.play(AnimState.HEAVY_ATTACK, true);
  }

  tryChargedAttack(): void {
    if (this.cooldowns.s4 > 0 || this.stamina < 24) return;
    if (!this.anim.canCancel() && this.anim.state !== AnimState.ATTACK_01) return;
    this.cooldowns.s4 = 4.0;
    this.stamina = Math.max(0, this.stamina - 30);
    this.activeAttackId = this.combat.beginNewAttack();
    this.comboStep = 0;
    this.anim.play(AnimState.CHARGED_ATTACK, true);
  }

  tryDodge(fromSkill = false): void {
    if (fromSkill && this.cooldowns.s2 > 0) return;
    if (this.stamina < 16) return;
    if (!this.anim.canCancel() && this.anim.state !== AnimState.BLOCK) return;
    const { dx, dy } = this.getInputVector();
    if (dx !== 0 || dy !== 0) {
      this.anim.setDirection(vectorToDirection8(dx, dy));
    }
    this.stamina = Math.max(0, this.stamina - 18);
    if (fromSkill) this.cooldowns.s2 = 2.2;
    this.invulnSec = 0.34;
    this.sound.playDodge();
    this.anim.play(AnimState.DODGE, true);
  }

  tryJump(): void {
    if (this.z > 1 || this.anim.isMovementLocked()) return;
    this.vz = 235;
    this.sound.playStep();
    this.vfx.emitFootstepDust(this.x, this.y);
    this.anim.play(AnimState.JUMP, true);
  }

  tryDrinkPotion(): void {
    if (this.potions <= 0 || this.cooldowns.s3 > 0 || !this.anim.canCancel()) return;
    this.potions--;
    this.cooldowns.s3 = 3.0;
    this.anim.play(AnimState.DRINK_POTION, true);
  }

  tryCastSkill(): void {
    if (this.cooldowns.q > 0 || this.mana < 28 || !this.anim.canCancel()) return;
    this.mana -= 28;
    this.cooldowns.q = 3.5;
    this.activeAttackId = this.combat.beginNewAttack();
    this.sound.playCast();
    this.anim.play(AnimState.CAST_SKILL, true);
  }

  tryInteract(): void {
    if (!this.anim.canCancel()) return;
    const nearby = this.combat.getNearbyInteractable(this.x, this.y);
    if (!nearby) {
      this.anim.play(AnimState.INTERACT, true);
      return;
    }
    if (nearby.type === 'relic') {
      this.anim.play(AnimState.PICKUP, true);
    } else {
      this.anim.play(AnimState.INTERACT, true);
    }
  }

  receiveDamage(sourceX: number, sourceY: number, rawDamage: number): DamagePlayerResult {
    if (this.isDead || this.invulnSec > 0) {
      return { outcome: 'dodged', damage: 0 };
    }

    // Check timed parry window!
    if (this.parryWindowSec > 0) {
      this.parryWindowSec = 0;
      this.invulnSec = 0.4;
      this.mana = Math.min(this.maxMana, this.mana + 22);
      this.sound.playParry();
      this.anim.triggerHitstop(0.11);
      this.anim.play(AnimState.PARRY, true);
      return { outcome: 'parried', damage: 0 };
    }

    // Check blocking stance
    if (this.anim.state === AnimState.BLOCK || this.mouseRightDown) {
      const reduced = Math.max(2, Math.round(rawDamage * 0.25));
      this.hp = Math.max(0, this.hp - reduced);
      this.stamina = Math.max(0, this.stamina - 14);
      this.sound.playBlock();
      this.vfx.addShake(3);
      if (this.hp <= 0) {
        this.triggerDeath();
      }
      return { outcome: 'blocked', damage: reduced };
    }

    // Determine front vs back hit relative to player facing direction
    const facing = DIRECTION_META[this.anim.dir];
    const fromX = sourceX - this.x;
    const fromY = sourceY - this.y;
    const len = Math.max(1, Math.hypot(fromX, fromY));
    const dot = (fromX / len) * facing.vx + (fromY / len) * facing.vy;

    this.hp = Math.max(0, this.hp - rawDamage);
    this.hitFlash = 0.16;
    this.invulnSec = 0.35;
    this.vfx.emitHitSparks(this.x, this.y, 12, false);
    this.vfx.emitText(this.x, this.y, `-${rawDamage}`, '#ff4a5e');
    this.sound.playHit(rawDamage >= 20);
    this.anim.triggerHitstop(0.05);

    if (this.hp <= 0) {
      this.triggerDeath();
      return { outcome: 'hit_front', damage: rawDamage };
    }

    if (rawDamage >= 20) {
      this.anim.play(AnimState.KNOCKBACK, true);
      this.vx = (-fromX / len) * 190;
      this.vy = (-fromY / len) * 130;
      return { outcome: 'knockback', damage: rawDamage };
    }
    if (dot < -0.25) {
      this.anim.play(AnimState.HIT_BACK, true);
      return { outcome: 'hit_back', damage: rawDamage };
    }
    this.anim.play(AnimState.HIT, true);
    return { outcome: 'hit_front', damage: rawDamage };
  }

  private triggerDeath(): void {
    this.sound.playDeath();
    this.vfx.emitDeathAsh(this.x, this.y);
    this.vfx.addShake(9);
    this.anim.play(AnimState.DEATH, true);
  }

  private returnToLocomotion(): void {
    if (this.mouseRightDown) {
      this.anim.play(AnimState.BLOCK);
      return;
    }
    const { dx, dy } = this.getInputVector();
    if (dx === 0 && dy === 0) {
      this.anim.play(AnimState.IDLE);
    } else if (this.keys.has('ShiftLeft') || this.keys.has('ShiftRight')) {
      this.anim.play(this.sprintHoldSec > 1.0 ? AnimState.SPRINT : AnimState.RUN);
    } else {
      this.anim.play(AnimState.WALK);
    }
  }

  update(dt: number): void {
    // Tick timers
    this.parryWindowSec = Math.max(0, this.parryWindowSec - dt);
    this.invulnSec = Math.max(0, this.invulnSec - dt);
    this.hitFlash = Math.max(0, this.hitFlash - dt);
    this.comboResetTimer = Math.max(0, this.comboResetTimer - dt);
    if (this.comboResetTimer <= 0 && !this.anim.isMovementLocked()) this.comboStep = 0;

    this.cooldowns.q = Math.max(0, this.cooldowns.q - dt);
    this.cooldowns.s1 = Math.max(0, this.cooldowns.s1 - dt);
    this.cooldowns.s2 = Math.max(0, this.cooldowns.s2 - dt);
    this.cooldowns.s3 = Math.max(0, this.cooldowns.s3 - dt);
    this.cooldowns.s4 = Math.max(0, this.cooldowns.s4 - dt);

    if (this.mouseLeftDown) this.mouseLeftHoldSec += dt;

    // Regenerate stamina slowly when not attacking or dodging
    if (!this.anim.isMovementLocked() && this.anim.state !== AnimState.BLOCK) {
      this.stamina = Math.min(this.maxStamina, this.stamina + 26 * dt);
    }
    this.mana = Math.min(this.maxMana, this.mana + 3.5 * dt);

    // Emit subtle leaking dark armor smoke wisps
    if (!this.isDead) {
      const smokeMult = this.anim.state === AnimState.SPRINT || this.anim.state === AnimState.CAST_SKILL ? 2.4 : 0.8;
      this.vfx.emitArmorSmoke(this.x, this.y, smokeMult);
    }

    // Dodge & Sprint afterimages
    if (this.anim.state === AnimState.DODGE || this.anim.state === AnimState.SPRINT) {
      this.afterimageTimer -= dt;
      if (this.afterimageTimer <= 0) {
        this.afterimageTimer = this.anim.state === AnimState.DODGE ? 0.045 : 0.11;
        this.vfx.emitAfterimage(
          this.x,
          this.y - this.z,
          this.anim.state,
          this.anim.dir,
          this.anim.frame,
          this.anim.state === AnimState.DODGE ? '#b91c1c' : '#26293a'
        );
      }
    }

    // Jump vertical physics
    if (this.z > 0 || this.vz > 0) {
      this.z += this.vz * dt;
      this.vz -= 690 * dt;
      if (this.vz < -10 && this.anim.state === AnimState.JUMP) {
        this.anim.play(AnimState.FALL);
      }
      if (this.z <= 0) {
        this.z = 0;
        this.vz = 0;
        this.sound.playStep();
        this.vfx.emitFootstepDust(this.x, this.y);
        this.anim.play(AnimState.LANDING, true);
      }
    }

    // Horizontal locomotion
    const { dx, dy } = this.getInputVector();
    const shiftHeld = this.keys.has('ShiftLeft') || this.keys.has('ShiftRight');

    if (!this.isDead && !this.anim.inHitstop) {
      const lunge = this.anim.getLungeSpeed();
      if (lunge > 0) {
        const dVec = DIRECTION_META[this.anim.dir];
        this.x += dVec.vx * lunge * dt;
        this.y += dVec.vy * lunge * dt * 0.78;
      } else if (!this.anim.isMovementLocked()) {
        if (dx !== 0 || dy !== 0) {
          this.anim.setDirection(vectorToDirection8(dx, dy));
          if (shiftHeld) this.sprintHoldSec += dt;
          else this.sprintHoldSec = 0;

          const isBlocking = this.mouseRightDown;
          const isSprinting = shiftHeld && this.sprintHoldSec > 1.0 && !isBlocking && this.stamina > 5;
          const isRunning = shiftHeld && !isBlocking && !isSprinting;

          const speed = isBlocking ? 66 : isSprinting ? 235 : isRunning ? 172 : 112;
          if (isSprinting) this.stamina = Math.max(0, this.stamina - 10 * dt);

          this.x += dx * speed * dt;
          this.y += dy * speed * dt * 0.78;

          if (this.z <= 0) {
            if (isBlocking) this.anim.play(AnimState.BLOCK);
            else if (isSprinting) this.anim.play(AnimState.SPRINT);
            else if (isRunning) this.anim.play(AnimState.RUN);
            else this.anim.play(AnimState.WALK);
          }
        } else {
          this.sprintHoldSec = 0;
          if (this.z <= 0 && (this.anim.state === AnimState.WALK || this.anim.state === AnimState.RUN || this.anim.state === AnimState.SPRINT)) {
            this.anim.play(this.mouseRightDown ? AnimState.BLOCK : AnimState.IDLE);
          }
        }
      }
    }

    // Apply residual knockback velocity
    this.x += this.vx * dt;
    this.y += this.vy * dt;
    this.vx *= Math.pow(0.05, dt);
    this.vy *= Math.pow(0.05, dt);

    // Clamp to courtyard walls
    this.x = Math.max(-this.arenaHalfW + 28, Math.min(this.arenaHalfW - 28, this.x));
    this.y = Math.max(-this.arenaHalfH + 28, Math.min(this.arenaHalfH - 28, this.y));

    // Advance animation controller
    this.anim.update(dt);

    // Resolve frame-accurate active combat hitboxes!
    if (this.anim.isHitboxActive() && this.anim.def.hitbox) {
      const res = this.combat.resolvePlayerHitbox(
        this.x,
        this.y,
        this.anim.dir,
        this.anim.def.hitbox,
        this.activeAttackId,
        this.vfx,
        this.sound
      );
      if (res.hits > 0) {
        this.anim.triggerHitstop(this.anim.def.hitbox.hitstopSec);
        this.mana = Math.min(this.maxMana, this.mana + res.manaGain);
      }
    }
  }

  getHudSnapshot(): PlayerHudSnapshot {
    const nearby = this.combat.getNearbyInteractable(this.x, this.y);
    return {
      hp: Math.round(this.hp),
      maxHp: this.maxHp,
      stamina: Math.round(this.stamina),
      maxStamina: this.maxStamina,
      mana: Math.round(this.mana),
      maxMana: this.maxMana,
      potions: this.potions,
      state: this.anim.state,
      direction: this.anim.dir,
      frame: this.anim.frame,
      totalFrames: this.anim.def.frames,
      isSprinting: this.anim.state === AnimState.SPRINT,
      isBlocking: this.anim.state === AnimState.BLOCK,
      kills: this.combat.totalKills,
      relics: this.combat.totalRelics,
      parries: this.combat.totalParries,
      comboStep: this.comboStep,
      interactPrompt: nearby?.label ?? null,
      cooldowns: { ...this.cooldowns },
      dead: this.isDead,
    };
  }
}
