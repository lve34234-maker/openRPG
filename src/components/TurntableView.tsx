import { useEffect, useRef, useState } from 'react';
import {
  ALL_ANIMATION_STATES,
  ANIMATION_DEFS,
  AnimState,
  CHARACTER_PIVOT_X,
  CHARACTER_PIVOT_Y,
  DIRECTION_LIST,
  DIRECTION_META,
  FRAME_SIZE,
} from '../game/data/namelessCharacterData.ts';
import { SpriteSheetLoader } from '../game/SpriteSheetLoader.ts';

interface TurntableViewProps {
  loader: SpriteSheetLoader;
}

export function TurntableView({ loader }: TurntableViewProps) {
  const [state, setState] = useState<AnimState>(AnimState.IDLE);
  const [frame, setFrame] = useState(0);
  const canvasRefs = useRef<(HTMLCanvasElement | null)[]>([]);
  const def = ANIMATION_DEFS[state];

  useEffect(() => {
    setFrame(0);
    const id = window.setInterval(() => {
      setFrame((p) => (p + 1) % def.frames);
    }, 1000 / def.fps);
    return () => window.clearInterval(id);
  }, [state, def.frames, def.fps]);

  useEffect(() => {
    const zoom = 1.65;
    const size = Math.round(FRAME_SIZE * zoom);
    DIRECTION_LIST.forEach((dir, idx) => {
      const c = canvasRefs.current[idx];
      if (!c) return;
      const ctx = c.getContext('2d');
      if (!ctx) return;
      if (c.width !== size || c.height !== size) {
        c.width = size;
        c.height = size;
      }
      ctx.clearRect(0, 0, size, size);
      ctx.imageSmoothingEnabled = false;
      // Contact shadow
      ctx.fillStyle = 'rgba(0,0,0,0.5)';
      ctx.beginPath();
      ctx.ellipse(CHARACTER_PIVOT_X * zoom, CHARACTER_PIVOT_Y * zoom, 18 * zoom * 0.72, 6 * zoom * 0.72, 0, 0, Math.PI * 2);
      ctx.fill();
      loader.drawFrame(ctx, state, dir, frame, 0, 0, zoom);
    });
  }, [loader, state, frame]);

  return (
    <div className="h-full flex flex-col bg-[#0b0c10] overflow-y-auto eclipse-scrollbar">
      <div className="px-6 py-4 border-b border-[#1f2330] bg-[#0d0f15] flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-[var(--font-display)] text-lg text-white">
            8-Direction Consistency Matrix
          </h1>
          <p className="text-xs text-slate-400 mt-0.5">
            Verify armor silhouette, crimson visor eyes, tattered cloak, and black-iron greatsword across every facing angle in lockstep.
          </p>
        </div>

        <select
          value={state}
          onChange={(e) => setState(e.target.value as AnimState)}
          aria-label="Select animation for 8-direction turntable"
          className="bg-[#181b25] border border-[#2c3142] text-sm text-slate-100 px-3 py-1.5 cursor-pointer"
        >
          {ALL_ANIMATION_STATES.map((st) => (
            <option key={st} value={st}>
              {ANIMATION_DEFS[st].labelEn} — {ANIMATION_DEFS[st].labelKo}
            </option>
          ))}
        </select>
      </div>

      <div className="flex-1 p-6 grid grid-cols-2 md:grid-cols-4 gap-4 max-w-[1320px] w-full mx-auto content-start">
        {DIRECTION_LIST.map((dir, idx) => {
          const meta = DIRECTION_META[dir];
          return (
            <div
              key={dir}
              className="border border-[#1f2330] bg-[#101219] flex flex-col overflow-hidden"
            >
              <div className="checker-bg flex items-center justify-center p-2 aspect-square">
                <canvas
                  ref={(el) => {
                    canvasRefs.current[idx] = el;
                  }}
                  className="pixelated max-w-full max-h-full"
                />
              </div>
              <div className="px-3 py-2 border-t border-[#1f2330] flex items-center justify-between text-xs">
                <span className="font-mono text-white font-medium">{meta.code}</span>
                <span className="text-slate-400">{meta.labelKo}</span>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
