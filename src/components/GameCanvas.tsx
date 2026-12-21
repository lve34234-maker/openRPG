import { useEffect, useRef } from 'react';
import { ArenaRenderer } from '../game/ArenaRenderer.ts';
import { CombatController } from '../game/CombatController.ts';
import { PlayerController, PlayerHudSnapshot } from '../game/PlayerController.ts';
import { SoundEngine } from '../game/SoundEngine.ts';
import { SpriteSheetLoader } from '../game/SpriteSheetLoader.ts';
import { VfxSystem } from '../game/VfxSystem.ts';

export interface GameHandle {
  respawn: () => void;
  resetArena: () => void;
  triggerSkill: (slot: 'q' | '1' | '2' | '3' | '4' | 'e' | 'j' | 'v' | 'h' | 'dodge') => void;
}

interface GameCanvasProps {
  loader: SpriteSheetLoader;
  sound: SoundEngine;
  showHitbox: boolean;
  onHudUpdate: (snap: PlayerHudSnapshot) => void;
  onReadyHandle: (handle: GameHandle) => void;
}

const ARENA_HALF_W = 320;
const ARENA_HALF_H = 196;

export function GameCanvas({
  loader,
  sound,
  showHitbox,
  onHudUpdate,
  onReadyHandle,
}: GameCanvasProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const showHitboxRef = useRef(showHitbox);
  showHitboxRef.current = showHitbox;

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const vfx = new VfxSystem();
    const combat = new CombatController(ARENA_HALF_W, ARENA_HALF_H);
    const player = new PlayerController(ARENA_HALF_W, ARENA_HALF_H, combat, vfx, sound);
    const arena = new ArenaRenderer();

    onReadyHandle({
      respawn: () => player.respawn(),
      resetArena: () => {
        combat.resetArena();
        player.respawn();
      },
      triggerSkill: (slot) => {
        sound.unlock();
        if (slot === 'q') player.tryCastSkill();
        else if (slot === '1') player.tryHeavyAttack();
        else if (slot === '2') player.tryDodge(true);
        else if (slot === '3') player.tryDrinkPotion();
        else if (slot === '4') player.tryChargedAttack();
        else if (slot === 'e') player.tryInteract();
        else if (slot === 'j') player.tryJump();
        else if (slot === 'v') player.handleKeyDown('KeyV');
        else if (slot === 'h') player.handleKeyDown('KeyH');
        else if (slot === 'dodge') player.tryDodge(false);
        if (slot === 'v') player.handleKeyUp('KeyV');
        if (slot === 'h') player.handleKeyUp('KeyH');
      },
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
      if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.code)) {
        e.preventDefault();
      }
      player.handleKeyDown(e.code);
    };
    const onKeyUp = (e: KeyboardEvent) => player.handleKeyUp(e.code);
    const onMouseDown = (e: MouseEvent) => {
      if (e.target !== canvas) return;
      player.handleMouseDown(e.button);
    };
    const onMouseUp = (e: MouseEvent) => player.handleMouseUp(e.button);
    const onContextMenu = (e: MouseEvent) => {
      if (e.target === canvas) e.preventDefault();
    };
    const onBlur = () => {
      player.handleMouseUp(0);
      player.handleMouseUp(2);
    };

    window.addEventListener('keydown', onKeyDown, { passive: false });
    window.addEventListener('keyup', onKeyUp);
    window.addEventListener('mousedown', onMouseDown);
    window.addEventListener('mouseup', onMouseUp);
    window.addEventListener('contextmenu', onContextMenu);
    window.addEventListener('blur', onBlur);

    let rafId = 0;
    let lastTime = performance.now();
    let hudAccum = 0;

    const tick = (now: number) => {
      const dt = Math.min(0.05, Math.max(0.001, (now - lastTime) / 1000));
      lastTime = now;

      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const viewW = canvas.width / dpr;
      const viewH = canvas.height / dpr;

      arena.update(dt);
      player.update(dt);
      combat.update(dt, player.x, player.y, player.isDead, vfx, (ex, ey, dmg) =>
        player.receiveDamage(ex, ey, dmg)
      );
      vfx.update(dt);

      arena.render(ctx, viewW, viewH, player, combat, vfx, loader, showHitboxRef.current);

      hudAccum += dt;
      if (hudAccum >= 0.05) {
        hudAccum = 0;
        onHudUpdate(player.getHudSnapshot());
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
      window.removeEventListener('contextmenu', onContextMenu);
      window.removeEventListener('blur', onBlur);
    };
  }, [loader, sound]);

  return (
    <canvas
      ref={canvasRef}
      className="w-full h-full block cursor-crosshair pixelated select-none"
      aria-label="Project Eclipse playable combat arena"
    />
  );
}
