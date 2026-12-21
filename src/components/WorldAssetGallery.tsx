import { useEffect, useMemo, useRef, useState } from 'react';
import { NPCS } from '../rpg/data/npcsAndQuests.ts';
import { DUNGEONS, REGIONS } from '../rpg/data/worldData.ts';
import {
  getBuildingSprite,
  getChestSprite,
  getDungeonArchSprite,
  getFountainSprite,
  getLampSprite,
  getSwitchObeliskSprite,
  getTreeSprite,
} from '../rpg/pixel/BuildingAndPropSprites.ts';
import {
  getMonsterSpriteFrames,
  getNpcSpriteFrames,
} from '../rpg/pixel/NpcAndMonsterSprites.ts';

export type AssetTab = 'npcs' | 'buildings' | 'monsters' | 'props';

interface SpriteCanvasProps {
  canvas: HTMLCanvasElement;
  scale: number;
  label?: string;
}

function PixelSpritePreview({ canvas, scale }: SpriteCanvasProps) {
  const ref = useRef<HTMLCanvasElement | null>(null);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    el.width = canvas.width;
    el.height = canvas.height;
    const ctx = el.getContext('2d');
    if (!ctx) return;
    ctx.clearRect(0, 0, el.width, el.height);
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(canvas, 0, 0);
  }, [canvas]);

  return (
    <canvas
      ref={ref}
      className="pixelated block"
      style={{
        width: `${Math.round(canvas.width * scale)}px`,
        height: `${Math.round(canvas.height * scale)}px`,
      }}
    />
  );
}

interface WorldAssetGalleryProps {
  tab: AssetTab;
}

export function WorldAssetGallery({ tab }: WorldAssetGalleryProps) {
  const [frame, setFrame] = useState(0);
  const [litNight, setLitNight] = useState(true);
  const [zoom, setZoom] = useState<number>(tab === 'buildings' ? 1.5 : 2);

  useEffect(() => {
    setZoom(tab === 'buildings' ? 1.5 : 2);
  }, [tab]);

  useEffect(() => {
    if (tab !== 'npcs' && tab !== 'monsters') return;
    const timer = window.setInterval(() => {
      setFrame((p) => (p + 1) % 4);
    }, 240);
    return () => window.clearInterval(timer);
  }, [tab]);

  const npcList = useMemo(() => Object.values(NPCS), []);

  const buildingList = useMemo(() => {
    const arden = REGIONS.arden;
    return arden ? arden.buildings : [];
  }, []);

  const uniqueMonsters = useMemo(() => {
    const map = new Map<
      string,
      {
        monsterId: string;
        name: string;
        tier: 'normal' | 'elite' | 'boss';
        bodyColor: string;
        accentColor: string;
      }
    >();
    const allSpawns = [
      ...Object.values(REGIONS).flatMap((r) => r.monsters),
      ...Object.values(DUNGEONS).flatMap((d) => d.monsters),
    ];
    for (const sp of allSpawns) {
      if (!map.has(sp.monsterId)) {
        map.set(sp.monsterId, {
          monsterId: sp.monsterId,
          name: sp.name,
          tier: sp.tier,
          bodyColor: sp.bodyColor,
          accentColor: sp.accentColor,
        });
      }
    }
    return Array.from(map.values());
  }, []);

  const propEntries = useMemo(
    () => [
      { id: 'fountain', name: '아르덴 광장 분수대', meta: '88×72px', canvas: getFountainSprite() },
      { id: 'arch', name: '던전 석조 아치 입구', meta: '96×92px', canvas: getDungeonArchSprite() },
      { id: 'tree_oak', name: '고목 참나무', meta: '76×92px', canvas: getTreeSprite('#2d6a3e', 0) },
      { id: 'tree_frost', name: '설원 전나무', meta: '76×92px', canvas: getTreeSprite('#2c7da0', 1) },
      { id: 'chest_closed', name: '보물 상자 (잠김)', meta: '48×44px', canvas: getChestSprite(false, false, false) },
      { id: 'chest_hidden', name: '숨겨진 성유물 상자', meta: '48×44px', canvas: getChestSprite(false, true, false) },
      { id: 'chest_open', name: '보물 상자 (열림)', meta: '48×44px', canvas: getChestSprite(true, false, false) },
      { id: 'lamp_on', name: '주철 가로등 (점등)', meta: '28×56px', canvas: getLampSprite(true) },
      { id: 'obelisk_off', name: '룬 석비 (비활성)', meta: '48×64px', canvas: getSwitchObeliskSprite(false, '#818cf8') },
      { id: 'obelisk_on', name: '룬 석비 (작동)', meta: '48×64px', canvas: getSwitchObeliskSprite(true, '#fbbf24') },
    ],
    []
  );

  return (
    <div className="flex-1 flex flex-col overflow-hidden bg-[#0b0c10] text-[#e6e8ef]">
      {/* Sub-toolbar */}
      <div className="px-6 py-3 border-b border-[#1f2330] bg-[#0d0f15] flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-base font-semibold text-white">
            {tab === 'npcs' && `NPC HD Pixel Sprites (${npcList.length})`}
            {tab === 'buildings' && `Village Buildings (${buildingList.length})`}
            {tab === 'monsters' && `Monsters & Bosses (${uniqueMonsters.length})`}
            {tab === 'props' && `World Architecture & Props (${propEntries.length})`}
          </h1>
          <p className="text-xs text-slate-400">
            플레이어와 동일한 1px 잉크 아웃라인 · 디더링 · 방향성 램프 셰이딩 적용
          </p>
        </div>

        <div className="flex items-center gap-3 text-xs">
          {tab === 'buildings' && (
            <div className="flex border border-[#282d3d] overflow-hidden">
              <button
                onClick={() => setLitNight(false)}
                className={`px-3 py-1 cursor-pointer transition-colors ${
                  !litNight ? 'bg-[#b91c1c] text-white' : 'bg-[#181b25] text-slate-400 hover:text-slate-200'
                }`}
              >
                Day
              </button>
              <button
                onClick={() => setLitNight(true)}
                className={`px-3 py-1 cursor-pointer transition-colors ${
                  litNight ? 'bg-[#b91c1c] text-white' : 'bg-[#181b25] text-slate-400 hover:text-slate-200'
                }`}
              >
                Night Lit
              </button>
            </div>
          )}

          {(tab === 'npcs' || tab === 'monsters') && (
            <span className="font-mono tabular-nums text-slate-400">
              Frame {frame + 1} / 4
            </span>
          )}

          <select
            value={zoom}
            onChange={(e) => setZoom(Number(e.target.value))}
            aria-label="Sprite zoom scale"
            className="bg-[#181b25] border border-[#282d3d] px-2 py-1 font-mono text-slate-200"
          >
            <option value={1}>1x</option>
            <option value={1.5}>1.5x</option>
            <option value={2}>2x</option>
            <option value={2.5}>2.5x</option>
            <option value={3}>3x</option>
          </select>
        </div>
      </div>

      {/* Scrollable grid */}
      <div className="flex-1 overflow-y-auto eclipse-scrollbar p-6">
        {tab === 'npcs' && (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
            {npcList.map((npc) => {
              const frames = getNpcSpriteFrames(npc);
              return (
                <div
                  key={npc.id}
                  className="border border-[#1f2330] bg-[#101219] flex flex-col"
                >
                  <div className="checker-bg min-h-[168px] flex items-center justify-center p-4 overflow-hidden">
                    <PixelSpritePreview canvas={frames[frame]} scale={zoom} />
                  </div>
                  <div className="px-3.5 py-2.5 border-t border-[#1f2330]">
                    <div className="text-sm font-medium text-white">{npc.name}</div>
                    <div className="text-xs text-slate-400">{npc.role}</div>
                  </div>
                </div>
              );
            })}
          </div>
        )}

        {tab === 'buildings' && (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
            {buildingList.map((b) => {
              const spr = getBuildingSprite(b, litNight);
              return (
                <div
                  key={`${b.id}_${litNight ? 'n' : 'd'}`}
                  className="border border-[#1f2330] bg-[#101219] flex flex-col"
                >
                  <div className="checker-bg min-h-[240px] flex items-center justify-center p-5 overflow-auto eclipse-scrollbar">
                    <PixelSpritePreview canvas={spr} scale={zoom} />
                  </div>
                  <div className="px-4 py-2.5 border-t border-[#1f2330] flex items-center justify-between gap-2">
                    <div>
                      <div className="text-sm font-medium text-white">{b.name}</div>
                      <div className="text-xs text-slate-400">{b.facility}</div>
                    </div>
                    <span className="font-mono text-[11px] tabular-nums text-slate-500">
                      {spr.width}×{spr.height}px
                    </span>
                  </div>
                </div>
              );
            })}
          </div>
        )}

        {tab === 'monsters' && (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
            {uniqueMonsters.map((m) => {
              const frames = getMonsterSpriteFrames(
                m.monsterId,
                m.tier,
                m.bodyColor,
                m.accentColor
              );
              return (
                <div
                  key={m.monsterId}
                  className="border border-[#1f2330] bg-[#101219] flex flex-col"
                >
                  <div className="checker-bg min-h-[196px] flex items-center justify-center p-4 overflow-hidden">
                    <PixelSpritePreview canvas={frames[frame]} scale={zoom} />
                  </div>
                  <div className="px-3.5 py-2.5 border-t border-[#1f2330] flex items-center justify-between gap-2">
                    <div>
                      <div className="text-sm font-medium text-white">{m.name}</div>
                      <div className="text-xs text-slate-400">{m.monsterId}</div>
                    </div>
                    <span
                      className={`text-[11px] font-mono uppercase ${
                        m.tier === 'boss'
                          ? 'text-amber-400'
                          : m.tier === 'elite'
                          ? 'text-rose-400'
                          : 'text-slate-500'
                      }`}
                    >
                      {m.tier}
                    </span>
                  </div>
                </div>
              );
            })}
          </div>
        )}

        {tab === 'props' && (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
            {propEntries.map((p) => (
              <div
                key={p.id}
                className="border border-[#1f2330] bg-[#101219] flex flex-col"
              >
                <div className="checker-bg min-h-[196px] flex items-center justify-center p-4 overflow-hidden">
                  <PixelSpritePreview canvas={p.canvas} scale={zoom} />
                </div>
                <div className="px-3.5 py-2.5 border-t border-[#1f2330] flex items-center justify-between gap-2">
                  <div className="text-sm font-medium text-white">{p.name}</div>
                  <span className="font-mono text-[11px] tabular-nums text-slate-500">
                    {p.meta}
                  </span>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
