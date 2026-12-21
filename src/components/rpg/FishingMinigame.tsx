import { useEffect, useState } from 'react';
import { GatherNodeDef } from '../../rpg/types.ts';

interface FishingMinigameProps {
  node: GatherNodeDef;
  onResult: (success: boolean) => void;
  onCancel: () => void;
}

export function FishingMinigame({ node, onResult, onCancel }: FishingMinigameProps) {
  const [pos, setPos] = useState(10);
  const [target] = useState(() => 34 + Math.random() * 34);

  useEffect(() => {
    let dir = 1;
    let cur = 10;
    const id = window.setInterval(() => {
      cur += dir * 2.8;
      if (cur >= 96) dir = -1;
      if (cur <= 4) dir = 1;
      setPos(cur);
    }, 16);
    return () => window.clearInterval(id);
  }, []);

  const attempt = () => {
    const hit = pos >= target - 11 && pos <= target + 11;
    onResult(hit);
  };

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.code === 'Space' || e.code === 'KeyE') {
        e.preventDefault();
        attempt();
      } else if (e.code === 'Escape') {
        onCancel();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  return (
    <div className="fixed bottom-28 left-1/2 -translate-x-1/2 z-40 w-[340px] bg-[#0e1017]/95 border border-[#38bdf8] p-4 shadow-2xl">
      <div className="flex items-center justify-between text-xs mb-2">
        <span className="font-semibold text-sky-200">{node.name} · 낚시</span>
        <span className="font-mono text-slate-400">Space / 클릭</span>
      </div>
      <div className="h-5 bg-[#1a2232] border border-[#334155] relative overflow-hidden mb-3">
        <div
          className="absolute top-0 bottom-0 bg-[#0284c7]/70 border-x border-sky-200"
          style={{ left: `${target - 11}%`, width: '22%' }}
        />
        <div
          className="absolute top-0 bottom-0 w-1.5 bg-[#fef08a]"
          style={{ left: `${pos}%`, transform: 'translateX(-50%)' }}
        />
      </div>
      <div className="flex gap-2">
        <button
          onClick={attempt}
          className="flex-1 py-1.5 text-xs font-semibold bg-[#0284c7] hover:bg-[#0369a1] text-white cursor-pointer"
        >
          당기기
        </button>
        <button
          onClick={onCancel}
          className="px-3 py-1.5 text-xs bg-[#1d2230] text-slate-300 hover:text-white cursor-pointer"
        >
          취소
        </button>
      </div>
    </div>
  );
}
