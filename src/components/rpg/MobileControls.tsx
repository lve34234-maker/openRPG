/**
 * PROJECT ECLIPSE — Multi-Touch Mobile Controls
 * Provides a silky left-thumb floating analog joystick (with auto-sprint on full tilt)
 * and ergonomic right-thumb action buttons (Attack, Block hold, Dodge, Skill, Potion,
 * and context-sensitive Interact) with safe-area support and full multi-touch isolation.
 */

import { useEffect, useRef, useState } from 'react';
import { Flame, Hand, Shield, Sparkles, Sword, Wind } from 'lucide-react';
import { InteractTarget } from './RpgWorldCanvas.tsx';

interface MobileControlsProps {
  mp: number;
  potionCount: number;
  interactTarget: InteractTarget | null;
  tablet?: boolean;
  onMove: (dx: number, dy: number) => void;
  onAttack: () => void;
  onBlockChange: (active: boolean) => void;
  onDodge: () => void;
  onSkill: () => void;
  onPotion: () => void;
  onInteract: () => void;
  onUnlockAudio: () => void;
}

export function MobileControls({
  mp,
  potionCount,
  interactTarget,
  tablet = false,
  onMove,
  onAttack,
  onBlockChange,
  onDodge,
  onSkill,
  onPotion,
  onInteract,
  onUnlockAudio,
}: MobileControlsProps) {
  const maxRadius = tablet ? 52 : 44;
  const padRef = useRef<HTMLDivElement | null>(null);
  const pointerIdRef = useRef<number | null>(null);
  const attackTimerRef = useRef<number | null>(null);
  const [knob, setKnob] = useState({ x: 0, y: 0, active: false, sprinting: false });

  const updateStick = (clientX: number, clientY: number) => {
    const el = padRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const cx = rect.left + rect.width * 0.5;
    const cy = rect.top + rect.height * 0.5;
    let dx = clientX - cx;
    let dy = clientY - cy;
    const dist = Math.hypot(dx, dy);
    if (dist > maxRadius) {
      dx = (dx / dist) * maxRadius;
      dy = (dy / dist) * maxRadius;
    }
    const nx = dx / maxRadius;
    const ny = dy / maxRadius;
    const mag = Math.hypot(nx, ny);
    setKnob({ x: dx, y: dy, active: true, sprinting: mag > 0.88 });
    onMove(mag < 0.1 ? 0 : nx, mag < 0.1 ? 0 : ny);
  };

  const resetStick = () => {
    pointerIdRef.current = null;
    setKnob({ x: 0, y: 0, active: false, sprinting: false });
    onMove(0, 0);
  };

  const startAttackHold = (e: React.PointerEvent<HTMLButtonElement>) => {
    e.preventDefault();
    e.stopPropagation();
    onUnlockAudio();
    onAttack();
    if (attackTimerRef.current !== null) window.clearInterval(attackTimerRef.current);
    attackTimerRef.current = window.setInterval(() => {
      onAttack();
    }, 280);
  };

  const stopAttackHold = () => {
    if (attackTimerRef.current !== null) {
      window.clearInterval(attackTimerRef.current);
      attackTimerRef.current = null;
    }
  };

  useEffect(() => {
    return () => {
      if (attackTimerRef.current !== null) {
        window.clearInterval(attackTimerRef.current);
        attackTimerRef.current = null;
      }
      onMove(0, 0);
      onBlockChange(false);
    };
  }, []);

  return (
    <div className="pointer-events-none fixed inset-0 z-20 select-none">
      {/* Left-thumb Virtual Analog Joystick */}
      <div
        ref={padRef}
        onPointerDown={(e) => {
          if (pointerIdRef.current !== null) return;
          e.preventDefault();
          e.stopPropagation();
          onUnlockAudio();
          pointerIdRef.current = e.pointerId;
          e.currentTarget.setPointerCapture(e.pointerId);
          updateStick(e.clientX, e.clientY);
        }}
        onPointerMove={(e) => {
          if (pointerIdRef.current !== e.pointerId) return;
          e.preventDefault();
          updateStick(e.clientX, e.clientY);
        }}
        onPointerUp={(e) => {
          if (pointerIdRef.current !== e.pointerId) return;
          e.preventDefault();
          resetStick();
        }}
        onPointerCancel={(e) => {
          if (pointerIdRef.current !== e.pointerId) return;
          resetStick();
        }}
        style={{
          bottom: tablet ? 'max(2rem, env(safe-area-inset-bottom))' : 'max(1.25rem, env(safe-area-inset-bottom))',
          left: tablet ? 'max(2rem, env(safe-area-inset-left))' : 'max(1.25rem, env(safe-area-inset-left))',
          touchAction: 'none',
        }}
        className={`pointer-events-auto absolute ${tablet ? 'w-38 h-38' : 'w-32 h-32'} rounded-full flex items-center justify-center border backdrop-blur-sm transition-colors ${
          knob.sprinting
            ? 'bg-amber-950/28 border-amber-300/45 shadow-[0_0_24px_rgba(251,191,36,0.18)]'
            : knob.active
            ? 'bg-black/38 border-white/30'
            : 'bg-black/26 border-white/16'
        }`}
        aria-label="이동 조이스틱"
      >
        {/* Subtle cardinal direction ticks */}
        <span className="absolute top-2.5 w-1 h-1 rounded-full bg-white/25" />
        <span className="absolute bottom-2.5 w-1 h-1 rounded-full bg-white/25" />
        <span className="absolute left-2.5 w-1 h-1 rounded-full bg-white/25" />
        <span className="absolute right-2.5 w-1 h-1 rounded-full bg-white/25" />

        {/* Thumb knob */}
        <div
          className={`${tablet ? 'w-14 h-14' : 'w-12 h-12'} rounded-full border shadow-lg transition-transform duration-75 ${
            knob.sprinting
              ? 'bg-amber-200/80 border-amber-100'
              : knob.active
              ? 'bg-white/75 border-white/90'
              : 'bg-white/32 border-white/45'
          }`}
          style={{
            transform: `translate3d(${knob.x}px, ${knob.y}px, 0)`,
          }}
        />
        {knob.sprinting && (
          <span className="absolute -top-5 text-[9px] font-mono tracking-wider text-amber-200/90 drop-shadow">
            질주
          </span>
        )}
      </div>

      {/* Right-thumb Ergonomic Combat & Interact Pad */}
      <div
        style={{
          bottom: tablet ? 'max(2rem, env(safe-area-inset-bottom))' : 'max(1.25rem, env(safe-area-inset-bottom))',
          right: tablet ? 'max(2rem, env(safe-area-inset-right))' : 'max(1.25rem, env(safe-area-inset-right))',
          touchAction: 'none',
        }}
        className={`pointer-events-none absolute ${tablet ? 'w-56 h-52' : 'w-48 h-44'}`}
      >
        {/* Context Interact floating button when near NPC/door/node/chest */}
        {interactTarget && (
          <button
            type="button"
            onPointerDown={(e) => {
              e.preventDefault();
              e.stopPropagation();
              onUnlockAudio();
              onInteract();
            }}
            className={`pointer-events-auto absolute -top-13 right-0 flex items-center gap-1.5 rounded-full bg-amber-400/92 active:bg-amber-300 text-[#0c0e14] border border-amber-100/70 shadow-xl font-semibold ${
              tablet ? 'px-4 py-2.5 text-xs max-w-[240px]' : 'px-3.5 py-2 text-[11px] max-w-[190px]'
            }`}
          >
            <Hand className="w-3.5 h-3.5 shrink-0" />
            <span className="truncate">{interactTarget.label.replace(/^\[E\]\s*/, '')}</span>
          </button>
        )}

        {/* Primary Attack Button (press or hold for combo) */}
        <button
          type="button"
          onPointerDown={startAttackHold}
          onPointerUp={stopAttackHold}
          onPointerCancel={stopAttackHold}
          onPointerLeave={stopAttackHold}
          style={{ touchAction: 'none' }}
          aria-label="공격"
          className={`pointer-events-auto absolute right-0 bottom-0 ${
            tablet ? 'w-[84px] h-[84px]' : 'w-[72px] h-[72px]'
          } rounded-full bg-rose-950/68 active:bg-rose-600/85 border-2 border-rose-300/60 backdrop-blur-md text-white shadow-[0_8px_24px_rgba(0,0,0,0.55)] flex flex-col items-center justify-center gap-0.5 active:scale-95 transition-transform`}
        >
          <Sword className={tablet ? 'w-7 h-7' : 'w-6 h-6'} />
          <span className={`${tablet ? 'text-[11px]' : 'text-[10px]'} font-semibold leading-none`}>공격</span>
        </button>

        {/* Skill (Dark Wave) */}
        <button
          type="button"
          onPointerDown={(e) => {
            e.preventDefault();
            e.stopPropagation();
            onUnlockAudio();
            onSkill();
          }}
          style={{ touchAction: 'none' }}
          aria-label="암흑파"
          className={`pointer-events-auto absolute ${
            tablet ? 'right-2 bottom-[98px] w-15 h-15' : 'right-1.5 bottom-[84px] w-13 h-13'
          } rounded-full border backdrop-blur-md flex flex-col items-center justify-center gap-0.5 active:scale-95 transition-transform shadow-lg ${
            mp >= 24
              ? 'bg-sky-950/68 border-sky-300/65 text-sky-100 active:bg-sky-600/80'
              : 'bg-black/38 border-white/15 text-white/40'
          }`}
        >
          <Sparkles className={tablet ? 'w-5 h-5' : 'w-4 h-4'} />
          <span className="text-[9px] leading-none">스킬</span>
        </button>

        {/* Block (Hold) */}
        <button
          type="button"
          onPointerDown={(e) => {
            e.preventDefault();
            e.stopPropagation();
            onUnlockAudio();
            e.currentTarget.setPointerCapture(e.pointerId);
            onBlockChange(true);
          }}
          onPointerUp={(e) => {
            e.preventDefault();
            onBlockChange(false);
          }}
          onPointerCancel={() => onBlockChange(false)}
          style={{ touchAction: 'none' }}
          aria-label="방어"
          className={`pointer-events-auto absolute ${
            tablet ? 'right-[98px] bottom-1.5 w-15 h-15' : 'right-[84px] bottom-1 w-13 h-13'
          } rounded-full bg-black/52 active:bg-slate-600/80 border border-white/30 backdrop-blur-md text-white/90 flex flex-col items-center justify-center gap-0.5 active:scale-95 transition-transform shadow-lg`}
        >
          <Shield className={tablet ? 'w-5 h-5' : 'w-4 h-4'} />
          <span className="text-[9px] leading-none">방어</span>
        </button>

        {/* Dodge Roll */}
        <button
          type="button"
          onPointerDown={(e) => {
            e.preventDefault();
            e.stopPropagation();
            onUnlockAudio();
            onDodge();
          }}
          style={{ touchAction: 'none' }}
          aria-label="회피"
          className={`pointer-events-auto absolute ${
            tablet ? 'right-[84px] bottom-[80px] w-14 h-14' : 'right-[72px] bottom-[68px] w-12 h-12'
          } rounded-full bg-black/52 active:bg-white/25 border border-white/28 backdrop-blur-md text-white/90 flex flex-col items-center justify-center gap-0.5 active:scale-95 transition-transform shadow-lg`}
        >
          <Wind className={tablet ? 'w-5 h-5' : 'w-4 h-4'} />
          <span className="text-[9px] leading-none">회피</span>
        </button>

        {/* Quick Potion */}
        <button
          type="button"
          onPointerDown={(e) => {
            e.preventDefault();
            e.stopPropagation();
            onUnlockAudio();
            onPotion();
          }}
          style={{ touchAction: 'none' }}
          aria-label="물약 사용"
          className={`pointer-events-auto absolute ${
            tablet ? 'right-[154px] bottom-[52px] w-13 h-13' : 'right-[132px] bottom-[44px] w-11 h-11'
          } rounded-full border backdrop-blur-md flex flex-col items-center justify-center active:scale-95 transition-transform shadow-lg ${
            potionCount > 0
              ? 'bg-emerald-950/62 border-emerald-300/55 text-emerald-100 active:bg-emerald-600/75'
              : 'bg-black/38 border-white/15 text-white/35'
          }`}
        >
          <Flame className={tablet ? 'w-4 h-4' : 'w-3.5 h-3.5'} />
          <span className="text-[9px] font-mono leading-none">{potionCount}</span>
        </button>
      </div>
    </div>
  );
}
