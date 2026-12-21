import { useEffect, useRef, useState } from 'react';
import { Download, Pause, Play, SkipBack, SkipForward } from 'lucide-react';
import {
  ALL_ANIMATION_STATES,
  ANIMATION_CATEGORIES,
  ANIMATION_DEFS,
  AnimCategory,
  AnimState,
  CHARACTER_PIVOT_X,
  CHARACTER_PIVOT_Y,
  DIRECTION_LIST,
  DIRECTION_META,
  Direction8,
  FRAME_SIZE,
} from '../game/data/namelessCharacterData.ts';
import { SpriteSheetLoader } from '../game/SpriteSheetLoader.ts';
import { AssetTab, WorldAssetGallery } from './WorldAssetGallery.tsx';

type LabTab = 'player' | AssetTab;

interface SpriteSheetLabProps {
  loader: SpriteSheetLoader;
}

export function SpriteSheetLab({ loader }: SpriteSheetLabProps) {
  const [labTab, setLabTab] = useState<LabTab>('player');
  const [category, setCategory] = useState<'All' | AnimCategory>('All');
  const [selectedState, setSelectedState] = useState<AnimState>(AnimState.ATTACK_01);
  const [selectedDir, setSelectedDir] = useState<Direction8>(Direction8.S);
  const [playing, setPlaying] = useState(true);
  const [speed, setSpeed] = useState(1);
  const [zoom, setZoom] = useState(2.5);
  const [frame, setFrame] = useState(0);
  const [showGuides, setShowGuides] = useState(true);

  const previewRef = useRef<HTMLCanvasElement | null>(null);
  const def = ANIMATION_DEFS[selectedState];
  const sheet = loader.getSheet(selectedState);

  const filteredStates =
    category === 'All'
      ? ALL_ANIMATION_STATES
      : ALL_ANIMATION_STATES.filter((st) => ANIMATION_DEFS[st].category === category);

  useEffect(() => {
    setFrame(0);
  }, [selectedState]);

  useEffect(() => {
    if (!playing) return;
    const ms = 1000 / (def.fps * speed);
    const timer = window.setInterval(() => {
      setFrame((prev) => (prev + 1) % def.frames);
    }, ms);
    return () => window.clearInterval(timer);
  }, [playing, def.fps, def.frames, speed, selectedState]);

  useEffect(() => {
    const canvas = previewRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const size = Math.round(FRAME_SIZE * zoom);
    canvas.width = size;
    canvas.height = size;
    ctx.clearRect(0, 0, size, size);
    ctx.imageSmoothingEnabled = false;

    if (showGuides) {
      // Subtle pivot crosshairs and frame boundary
      ctx.strokeStyle = 'rgba(148, 163, 184, 0.25)';
      ctx.lineWidth = 1;
      ctx.setLineDash([4, 4]);
      ctx.beginPath();
      ctx.moveTo(CHARACTER_PIVOT_X * zoom, 0);
      ctx.lineTo(CHARACTER_PIVOT_X * zoom, size);
      ctx.moveTo(0, CHARACTER_PIVOT_Y * zoom);
      ctx.lineTo(size, CHARACTER_PIVOT_Y * zoom);
      ctx.stroke();
      ctx.setLineDash([]);

      // Ground contact ellipse
      ctx.fillStyle = 'rgba(0, 0, 0, 0.45)';
      ctx.beginPath();
      ctx.ellipse(CHARACTER_PIVOT_X * zoom, CHARACTER_PIVOT_Y * zoom, 16 * zoom * 0.8, 6 * zoom * 0.8, 0, 0, Math.PI * 2);
      ctx.fill();
    }

    loader.drawFrame(ctx, selectedState, selectedDir, frame, 0, 0, zoom);

    if (showGuides && def.hitbox && frame >= def.hitbox.startFrame && frame <= def.hitbox.endFrame) {
      ctx.strokeStyle = 'rgba(244, 63, 94, 0.9)';
      ctx.fillStyle = 'rgba(220, 38, 38, 0.16)';
      ctx.lineWidth = 2;
      const v = DIRECTION_META[selectedDir];
      const hx = (CHARACTER_PIVOT_X + v.vx * 24) * zoom;
      const hy = (CHARACTER_PIVOT_Y - 14 + v.vy * 14) * zoom;
      ctx.beginPath();
      ctx.ellipse(hx, hy, def.hitbox.radius * zoom * 0.65, def.hitbox.radius * zoom * 0.42, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }
  }, [loader, selectedState, selectedDir, frame, zoom, showGuides, def]);

  const handleDownloadFrame = () => {
    const url = loader.exportFrameDataUrl(selectedState, selectedDir, frame);
    if (!url) return;
    const a = document.createElement('a');
    a.href = url;
    a.download = `nameless_${def.key}_${DIRECTION_META[selectedDir].code.toLowerCase()}_f${frame}.png`;
    a.click();
  };

  return (
    <div className="h-full flex flex-col bg-[#0b0c10] text-[#e6e8ef] overflow-hidden">
      {/* Top asset category switch */}
      <div className="px-4 py-2 border-b border-[#1f2330] bg-[#0a0c11] flex items-center gap-1 shrink-0 overflow-x-auto">
        {([
          { id: 'player', label: 'Player (25)' },
          { id: 'npcs', label: 'NPCs (10)' },
          { id: 'buildings', label: 'Buildings (9)' },
          { id: 'monsters', label: 'Monsters' },
          { id: 'props', label: 'Props' },
        ] as Array<{ id: LabTab; label: string }>).map((t) => (
          <button
            key={t.id}
            onClick={() => setLabTab(t.id)}
            className={`px-3 py-1.5 text-xs transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              labTab === t.id
                ? 'bg-[#b91c1c] text-white'
                : 'bg-[#141720] text-slate-400 hover:text-slate-200'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {labTab !== 'player' ? (
        <WorldAssetGallery tab={labTab} />
      ) : (
        <div className="flex-1 flex flex-col lg:flex-row overflow-hidden">
          {/* Left sidebar: 25 animations list */}
          <aside className="w-full lg:w-72 border-b lg:border-b-0 lg:border-r border-[#1f2330] bg-[#0e1017] flex flex-col shrink-0 max-h-[34vh] lg:max-h-full">
        <div className="p-4 border-b border-[#1f2330]">
          <h2 className="font-[var(--font-display)] text-sm tracking-wide text-slate-200 mb-3">
            Animation Sheets · 25
          </h2>
          <div className="flex flex-wrap gap-1">
            {(['All', ...ANIMATION_CATEGORIES] as const).map((cat) => (
              <button
                key={cat}
                onClick={() => setCategory(cat)}
                className={`px-2.5 py-1 text-xs transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  category === cat
                    ? 'bg-[#b91c1c] text-white'
                    : 'bg-[#171a24] text-slate-400 hover:text-slate-200'
                }`}
              >
                {cat}
              </button>
            ))}
          </div>
        </div>

        <div className="flex-1 overflow-y-auto eclipse-scrollbar divide-y divide-[#171a24]">
          {filteredStates.map((st) => {
            const d = ANIMATION_DEFS[st];
            const active = st === selectedState;
            return (
              <button
                key={st}
                onClick={() => setSelectedState(st)}
                className={`w-full text-left px-4 py-2.5 flex items-center justify-between gap-2 transition-colors cursor-pointer ${
                  active ? 'bg-[#1c131a] text-white' : 'hover:bg-[#141720] text-slate-300'
                }`}
              >
                <div className="min-w-0">
                  <div className="text-sm font-medium truncate">
                    {d.labelEn}
                  </div>
                  <div className="text-xs text-slate-500 truncate">
                    {d.labelKo} · {d.frames}f · {d.fps} fps
                  </div>
                </div>
                <span className="text-[11px] font-mono tabular-nums text-slate-500 shrink-0">
                  {d.key}.png
                </span>
              </button>
            );
          })}
        </div>
      </aside>

      {/* Center + Right: Live frame stage + actual PNG sprite sheet */}
      <div className="flex-1 flex flex-col overflow-y-auto eclipse-scrollbar">
        {/* Top stage toolbar */}
        <div className="px-6 py-4 border-b border-[#1f2330] flex flex-wrap items-center justify-between gap-4 bg-[#0d0f15]">
          <div>
            <h1 className="text-lg font-semibold text-white">
              {def.labelEn} <span className="text-slate-400 font-normal">/ {def.labelKo}</span>
            </h1>
            <p className="text-xs text-slate-400 mt-0.5 max-w-xl">{def.description}</p>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <button
              onClick={handleDownloadFrame}
              className="flex items-center gap-1.5 px-3 py-1.5 text-xs bg-[#181b25] hover:bg-[#232735] text-slate-200 border border-[#282d3d] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" />
              Frame PNG
            </button>
            <a
              href={def.sheetUrl}
              download={`${def.key}.png`}
              className="flex items-center gap-1.5 px-3 py-1.5 text-xs bg-[#b91c1c] hover:bg-[#dc2626] text-white transition-colors whitespace-nowrap shrink-0"
            >
              <Download className="w-3.5 h-3.5" />
              Sheet PNG
            </a>
          </div>
        </div>

        {/* Preview Stage */}
        <div className="p-6 grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
          {/* Left 5 cols: Zoomed live animation preview */}
          <div className="xl:col-span-5 flex flex-col gap-4">
            <div className="checker-bg border border-[#232736] flex items-center justify-center min-h-[340px] relative overflow-hidden p-4">
              <canvas ref={previewRef} className="pixelated max-w-full" />
              <div className="absolute bottom-2.5 left-3 right-3 flex items-center justify-between text-[11px] font-mono tabular-nums text-slate-400 pointer-events-none">
                <span>
                  {DIRECTION_META[selectedDir].code} · {DIRECTION_META[selectedDir].labelKo}
                </span>
                <span>
                  Frame {frame + 1} / {def.frames}
                  {def.hitbox && frame >= def.hitbox.startFrame && frame <= def.hitbox.endFrame
                    ? ' · HITBOX ACTIVE'
                    : ''}
                </span>
              </div>
            </div>

            {/* Playback Controls */}
            <div className="flex flex-wrap items-center justify-between gap-3 bg-[#101219] border border-[#1f2330] p-3">
              <div className="flex items-center gap-1.5">
                <button
                  onClick={() => {
                    setPlaying(false);
                    setFrame((p) => (p - 1 + def.frames) % def.frames);
                  }}
                  aria-label="Previous frame"
                  className="p-2 bg-[#1a1d28] hover:bg-[#252938] text-slate-200 cursor-pointer"
                >
                  <SkipBack className="w-4 h-4" />
                </button>
                <button
                  onClick={() => setPlaying((p) => !p)}
                  aria-label={playing ? 'Pause animation' : 'Play animation'}
                  className="px-3 py-2 bg-[#b91c1c] hover:bg-[#dc2626] text-white flex items-center gap-1.5 text-xs font-medium cursor-pointer"
                >
                  {playing ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
                  {playing ? 'Pause' : 'Play'}
                </button>
                <button
                  onClick={() => {
                    setPlaying(false);
                    setFrame((p) => (p + 1) % def.frames);
                  }}
                  aria-label="Next frame"
                  className="p-2 bg-[#1a1d28] hover:bg-[#252938] text-slate-200 cursor-pointer"
                >
                  <SkipForward className="w-4 h-4" />
                </button>
              </div>

              <div className="flex items-center gap-3 text-xs text-slate-400">
                <label className="flex items-center gap-1.5 cursor-pointer select-none">
                  <input
                    type="checkbox"
                    checked={showGuides}
                    onChange={(e) => setShowGuides(e.target.checked)}
                    className="accent-[#dc2626]"
                  />
                  Guides
                </label>
                <select
                  value={speed}
                  onChange={(e) => setSpeed(Number(e.target.value))}
                  aria-label="Playback speed"
                  className="bg-[#181b25] border border-[#282d3d] px-2 py-1 text-xs font-mono text-slate-200"
                >
                  <option value={0.25}>0.25x</option>
                  <option value={0.5}>0.5x</option>
                  <option value={1}>1.0x</option>
                  <option value={1.5}>1.5x</option>
                  <option value={2}>2.0x</option>
                </select>
                <select
                  value={zoom}
                  onChange={(e) => setZoom(Number(e.target.value))}
                  aria-label="Zoom scale"
                  className="bg-[#181b25] border border-[#282d3d] px-2 py-1 text-xs font-mono text-slate-200"
                >
                  <option value={1.5}>1.5x</option>
                  <option value={2}>2x</option>
                  <option value={2.5}>2.5x</option>
                  <option value={3}>3x</option>
                </select>
              </div>
            </div>

            {/* 8-Direction selector */}
            <div className="grid grid-cols-4 gap-1.5">
              {DIRECTION_LIST.map((d) => {
                const meta = DIRECTION_META[d];
                const active = d === selectedDir;
                return (
                  <button
                    key={d}
                    onClick={() => setSelectedDir(d)}
                    className={`py-2 px-2 text-xs transition-colors border cursor-pointer ${
                      active
                        ? 'bg-[#2a1419] border-[#b91c1c] text-white'
                        : 'bg-[#12141c] border-[#1f2330] text-slate-400 hover:text-slate-200'
                    }`}
                  >
                    <span className="font-mono">{meta.code}</span> · {meta.labelKo}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Right 7 cols: Full raw PNG sprite sheet + metadata */}
          <div className="xl:col-span-7 flex flex-col gap-4 min-w-0">
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-400">
              <span className="font-mono text-slate-200">{def.sheetUrl}</span>
              <span className="font-mono tabular-nums">
                {sheet ? `${sheet.width}×${sheet.height}px` : '—'} · Cell {FRAME_SIZE}×{FRAME_SIZE}px · {def.frames} cols × 8 rows
              </span>
            </div>

            <div className="checker-bg border border-[#232736] overflow-auto eclipse-scrollbar max-h-[540px] p-2">
              <img
                src={def.sheetUrl}
                alt={`THE NAMELESS ${def.labelEn} 8-direction sprite sheet`}
                className="pixelated max-w-none"
                style={{ width: sheet ? `${Math.min(sheet.width, 960)}px` : 'auto' }}
              />
            </div>

            {/* Frame specs row */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 border-t border-[#1f2330] pt-4 text-xs">
              <div>
                <div className="text-slate-500 mb-0.5">Loop Mode</div>
                <div className="font-mono text-slate-200">{def.loop ? 'Continuous' : def.holdLastFrame ? 'Hold Last' : 'One-Shot'}</div>
              </div>
              <div>
                <div className="text-slate-500 mb-0.5">Active Hit Frames</div>
                <div className="font-mono tabular-nums text-slate-200">
                  {def.hitbox ? `F${def.hitbox.startFrame + 1} – F${def.hitbox.endFrame + 1}` : 'None'}
                </div>
              </div>
              <div>
                <div className="text-slate-500 mb-0.5">Cancel Window</div>
                <div className="font-mono tabular-nums text-slate-200">
                  {def.cancelFromFrame !== undefined ? `From F${def.cancelFromFrame + 1}` : 'Free'}
                </div>
              </div>
              <div>
                <div className="text-slate-500 mb-0.5">Damage / Knockback</div>
                <div className="font-mono tabular-nums text-slate-200">
                  {def.hitbox ? `${def.hitbox.damage} / ${def.hitbox.knockback}` : '—'}
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
        </div>
      )}
    </div>
  );
}
