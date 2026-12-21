/**
 * PROJECT ECLIPSE — AnimationController
 * State machine driving all 25 animations of THE NAMELESS with:
 * - Hitstop freeze support
 * - Smooth direction changes with optional TURN transition
 * - Frame-accurate combat hitbox active window events
 * - Step, parry, heal, interact, pickup, and skill burst events
 * - Attack cancel windows for responsive 3-hit combos & dodge cancels
 * - Seamless transition back to IDLE/WALK/RUN/SPRINT after action completion
 */

import {
  ANIMATION_DEFS,
  AnimState,
  AnimationDef,
  Direction8,
  HitboxSpec,
} from './data/namelessCharacterData.ts';

export type AnimationEventType =
  | 'hitbox_enter'
  | 'step'
  | 'special'
  | 'complete'
  | 'state_change';

export interface AnimationEvent {
  type: AnimationEventType;
  state: AnimState;
  frame: number;
  direction: Direction8;
  hitbox?: HitboxSpec;
}

export class AnimationController {
  private currentState: AnimState = AnimState.IDLE;
  private direction: Direction8 = Direction8.S;
  private frameTimer = 0;
  private currentFrame = 0;
  private finished = false;
  private hitstopTimer = 0;
  private speedMultiplier = 1;
  private lastTriggeredHitboxState: AnimState | null = null;
  private lastSpecialFrame = -1;
  private lastStepFrame = -1;
  private listeners: Array<(e: AnimationEvent) => void> = [];

  get state(): AnimState {
    return this.currentState;
  }

  get def(): AnimationDef {
    return ANIMATION_DEFS[this.currentState];
  }

  get dir(): Direction8 {
    return this.direction;
  }

  get frame(): number {
    return this.currentFrame;
  }

  get isFinished(): boolean {
    return this.finished;
  }

  get inHitstop(): boolean {
    return this.hitstopTimer > 0;
  }

  onEvent(cb: (e: AnimationEvent) => void): () => void {
    this.listeners.push(cb);
    return () => {
      this.listeners = this.listeners.filter((x) => x !== cb);
    };
  }

  private emit(event: AnimationEvent): void {
    for (const cb of this.listeners) cb(event);
  }

  setDirection(dir: Direction8): void {
    this.direction = dir;
  }

  setSpeedMultiplier(mult: number): void {
    this.speedMultiplier = Math.max(0.1, Math.min(3.0, mult));
  }

  triggerHitstop(seconds: number): void {
    this.hitstopTimer = Math.max(this.hitstopTimer, seconds);
  }

  /** Force a state transition, resetting frame timers */
  play(next: AnimState, forceRestart = false): boolean {
    if (this.currentState === AnimState.DEATH && next !== AnimState.IDLE && !forceRestart) {
      return false;
    }
    if (this.currentState === next && !forceRestart) {
      return false;
    }

    this.currentState = next;
    this.currentFrame = 0;
    this.frameTimer = 0;
    this.finished = false;
    this.lastTriggeredHitboxState = null;
    this.lastSpecialFrame = -1;
    this.lastStepFrame = -1;

    this.emit({
      type: 'state_change',
      state: next,
      frame: 0,
      direction: this.direction,
    });
    this.checkFrameEvents();
    return true;
  }

  /** True if player can cancel current animation into combo/dodge */
  canCancel(): boolean {
    const d = this.def;
    if (this.finished) return true;
    if (!d.locksMovement) return true;
    if (d.cancelFromFrame !== undefined && this.currentFrame >= d.cancelFromFrame) return true;
    return false;
  }

  /** True if current animation locks manual locomotion */
  isMovementLocked(): boolean {
    return this.def.locksMovement && !this.finished;
  }

  /** True when the current frame falls inside an active attack hitbox window */
  isHitboxActive(): boolean {
    const hb = this.def.hitbox;
    if (!hb) return false;
    return this.currentFrame >= hb.startFrame && this.currentFrame <= hb.endFrame;
  }

  /** Current root-motion lunge speed if active */
  getLungeSpeed(): number {
    const d = this.def;
    if (
      d.lungeSpeed &&
      d.lungeStartFrame !== undefined &&
      d.lungeEndFrame !== undefined &&
      this.currentFrame >= d.lungeStartFrame &&
      this.currentFrame <= d.lungeEndFrame
    ) {
      return d.lungeSpeed;
    }
    return 0;
  }

  /** Advance animation clock */
  update(dt: number): void {
    if (this.hitstopTimer > 0) {
      this.hitstopTimer = Math.max(0, this.hitstopTimer - dt);
      return;
    }
    if (this.finished) return;

    const d = this.def;
    const frameDur = 1 / (d.fps * this.speedMultiplier);
    this.frameTimer += dt;

    while (this.frameTimer >= frameDur) {
      this.frameTimer -= frameDur;
      if (this.currentFrame + 1 < d.frames) {
        this.currentFrame++;
        this.checkFrameEvents();
      } else if (d.loop) {
        this.currentFrame = 0;
        this.lastStepFrame = -1;
        this.lastSpecialFrame = -1;
        this.checkFrameEvents();
      } else {
        this.currentFrame = d.holdLastFrame ? d.frames - 1 : d.frames - 1;
        this.finished = true;
        this.emit({
          type: 'complete',
          state: this.currentState,
          frame: this.currentFrame,
          direction: this.direction,
        });
        break;
      }
    }
  }

  private checkFrameEvents(): void {
    const d = this.def;
    const f = this.currentFrame;

    if (d.hitbox && f >= d.hitbox.startFrame && f <= d.hitbox.endFrame) {
      if (this.lastTriggeredHitboxState !== this.currentState) {
        this.lastTriggeredHitboxState = this.currentState;
        this.emit({
          type: 'hitbox_enter',
          state: this.currentState,
          frame: f,
          direction: this.direction,
          hitbox: d.hitbox,
        });
      }
    }

    if (d.stepFrames?.includes(f) && this.lastStepFrame !== f) {
      this.lastStepFrame = f;
      this.emit({
        type: 'step',
        state: this.currentState,
        frame: f,
        direction: this.direction,
      });
    }

    if (d.eventFrame !== undefined && f === d.eventFrame && this.lastSpecialFrame !== f) {
      this.lastSpecialFrame = f;
      this.emit({
        type: 'special',
        state: this.currentState,
        frame: f,
        direction: this.direction,
      });
    }
  }
}
