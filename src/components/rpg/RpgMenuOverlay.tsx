import { useEffect, useRef, useState } from 'react';
import { X } from 'lucide-react';
import { AnimState, CHARACTER_PIVOT_X, CHARACTER_PIVOT_Y, Direction8 } from '../../game/data/namelessCharacterData.ts';
import { SpriteSheetLoader } from '../../game/SpriteSheetLoader.ts';
import { ACHIEVEMENTS, CLASSES, RELIC_CODEX, SKILL_TREE } from '../../rpg/data/codexAndSkills.ts';
import { ITEMS, RARITY_COLOR, RARITY_LABEL, RECIPES } from '../../rpg/data/itemsAndRecipes.ts';
import { NPCS, QUESTS, QUEST_TYPE_COLOR, QUEST_TYPE_LABEL } from '../../rpg/data/npcsAndQuests.ts';
import { DUNGEONS, REGION_ORDER, REGIONS } from '../../rpg/data/worldData.ts';
import { drawHdCharacterWithWeapon } from '../../rpg/pixel/HdSpriteAssets.ts';
import { RpgStateManager } from '../../rpg/RpgStateManager.ts';
import { EquipSlot, PlayerClassId, RecipeCategory, RpgMenuTab, StatBlock } from '../../rpg/types.ts';

interface RpgMenuOverlayProps {
  tab: RpgMenuTab;
  rpg: RpgStateManager;
  loader: SpriteSheetLoader;
  muted: boolean;
  onChangeTab: (tab: RpgMenuTab) => void;
  onClose: () => void;
  onToggleMute: () => void;
}

const MENU_TABS: Array<{ id: RpgMenuTab; label: string }> = [
  { id: 'character', label: '캐릭터' },
  { id: 'inventory', label: '인벤토리' },
  { id: 'equipment', label: '장비' },
  { id: 'skills', label: '스킬' },
  { id: 'quests', label: '퀘스트' },
  { id: 'worldmap', label: '월드맵' },
  { id: 'codex', label: '도감' },
  { id: 'crafting', label: '제작' },
  { id: 'achievements', label: '업적' },
  { id: 'settings', label: '설정' },
];

const EQUIP_SLOTS: Array<{ key: EquipSlot; label: string }> = [
  { key: 'weapon', label: '무기' },
  { key: 'armor', label: '갑옷' },
  { key: 'helm', label: '투구' },
  { key: 'boots', label: '신발' },
  { key: 'ring', label: '반지' },
  { key: 'amulet', label: '목걸이' },
];

export function RpgMenuOverlay({
  tab,
  rpg,
  loader,
  muted,
  onChangeTab,
  onClose,
  onToggleMute,
}: RpgMenuOverlayProps) {
  const [, bump] = useState(0);
  const refresh = () => bump((n) => n + 1);
  const [craftCat, setCraftCat] = useState<RecipeCategory>('smithing');
  const [questFilter, setQuestFilter] = useState<'all' | 'active' | 'ready' | 'completed'>('all');
  const { stats, derived } = rpg.getTotalStats();
  const previewRef = useRef<HTMLCanvasElement | null>(null);

  // Live animated knight preview reflecting active class palette & equipped weapon/tool
  useEffect(() => {
    if (tab !== 'character') return;
    const canvas = previewRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let raf = 0;
    const renderPreview = (now: number) => {
      const w = canvas.width;
      const h = canvas.height;
      ctx.clearRect(0, 0, w, h);
      // Soft ground shadow ellipse
      ctx.fillStyle = 'rgba(0,0,0,0.42)';
      ctx.beginPath();
      ctx.ellipse(w * 0.5, h * 0.78, 30, 10, 0, 0, Math.PI * 2);
      ctx.fill();

      const eqWep = rpg.data.equipment.weapon;
      const wepDef = eqWep ? ITEMS[eqWep.itemId] : null;
      drawHdCharacterWithWeapon(ctx, {
        x: w * 0.46,
        y: h * 0.88,
        targetHeight: 112,
        classId: rpg.data.playerClass,
        state: AnimState.IDLE,
        dir: Direction8.S,
        frame: 0,
        facingLeft: false,
        moving: false,
        running: false,
        swimming: false,
        swinging: false,
        swingPhase: 0,
        tripProgress: 0,
        time: now * 0.001,
        hitFlash: 0,
        weaponItemId: wepDef?.id,
        weaponStyle: wepDef?.weaponStyle,
      });
      void loader;
      void CHARACTER_PIVOT_X;
      void CHARACTER_PIVOT_Y;
      raf = requestAnimationFrame(renderPreview);
    };
    raf = requestAnimationFrame(renderPreview);
    return () => cancelAnimationFrame(raf);
  }, [tab, loader, rpg, rpg.data.playerClass, rpg.data.equipment.weapon?.itemId]);

  return (
    <div className="fixed inset-0 z-40 bg-black/62 backdrop-blur-[4px] flex items-center justify-center p-3 sm:p-6">
      <div className="w-full max-w-5xl h-[86dvh] flex flex-col bg-[#0c0e14]/94 border border-white/10 rounded-2xl shadow-[0_24px_60px_rgba(0,0,0,0.65)] overflow-hidden">
        {/* Menu header */}
        <div className="px-4 sm:px-5 py-3 border-b border-white/10 flex items-center justify-between gap-3 sm:gap-4 shrink-0">
          <div className="flex items-center gap-1 overflow-x-auto eclipse-scrollbar">
            {MENU_TABS.map((t) => (
              <button
                key={t.id}
                onClick={() => onChangeTab(t.id)}
                className={`px-3 sm:px-3.5 py-1.5 rounded-full text-xs font-medium whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                  tab === t.id
                    ? 'bg-white text-[#0b0d14]'
                    : 'text-white/55 hover:text-white hover:bg-white/8'
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>
          <button onClick={onClose} aria-label="Close menu" className="p-1.5 rounded-full text-white/55 hover:text-white hover:bg-white/10 shrink-0 cursor-pointer transition-colors">
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-6 eclipse-scrollbar">
          {/* 1. CHARACTER */}
          {tab === 'character' && (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <div className="space-y-4">
                <div className="flex items-center gap-4 pb-4 border-b border-white/10">
                  <div className="w-32 h-36 rounded-2xl bg-gradient-to-b from-white/[0.06] to-transparent border border-white/10 flex items-center justify-center shrink-0 overflow-hidden">
                    <canvas
                      ref={previewRef}
                      width={128}
                      height={144}
                      className="block pixelated"
                    />
                  </div>
                  <div className="flex-1 min-w-0">
                    <h2 className="font-[var(--font-display)] text-2xl tracking-wider text-white">THE NAMELESS</h2>
                    <div className="text-xs text-white/60 mt-1 font-mono tabular-nums">
                      Lv.{rpg.data.level} · {CLASSES[rpg.data.playerClass].name} · {rpg.data.gold.toLocaleString()} G
                    </div>
                    <div className="text-[11px] text-amber-200/85 mt-1 truncate">
                      장착 무기: {rpg.data.equipment.weapon ? ITEMS[rpg.data.equipment.weapon.itemId]?.name ?? '없음' : '없음'}
                    </div>
                    <div className="mt-3">
                      <div className="flex justify-between text-[10px] font-mono text-white/50 mb-1">
                        <span>경험치</span>
                        <span>{rpg.data.xp} / {rpg.xpForNextLevel}</span>
                      </div>
                      <div className="h-1.5 rounded-full bg-white/10 overflow-hidden">
                        <div className="h-full bg-amber-300 rounded-full" style={{ width: `${Math.min(100, (rpg.data.xp / rpg.xpForNextLevel) * 100)}%` }} />
                      </div>
                    </div>
                  </div>
                </div>

                <div>
                  <div className="flex items-center justify-between mb-2">
                    <h3 className="text-xs font-semibold text-slate-300">기본 능력치</h3>
                    <span className="text-xs font-mono text-amber-300">잔여 포인트 {rpg.data.statPoints}</span>
                  </div>
                  <div className="space-y-1.5">
                    {(['str', 'vit', 'dex', 'int', 'luk'] as Array<keyof StatBlock>).map((key) => {
                      const labels: Record<keyof StatBlock, string> = { str: '힘 (STR)', vit: '체력 (VIT)', dex: '민첩 (DEX)', int: '지능 (INT)', luk: '행운 (LUK)' };
                      return (
                        <div key={key} className="px-3 py-2 bg-[#131620] border border-[#1f2433] flex items-center justify-between text-xs">
                          <span className="text-slate-300">{labels[key]}</span>
                          <div className="flex items-center gap-3">
                            <span className="font-mono tabular-nums text-white font-semibold">{stats[key]}</span>
                            <button
                              disabled={rpg.data.statPoints <= 0}
                              onClick={() => {
                                rpg.allocateStat(key);
                                refresh();
                              }}
                              className="px-2 py-0.5 bg-[#b91c1c] disabled:bg-[#232735] disabled:text-slate-500 text-white cursor-pointer disabled:cursor-not-allowed"
                            >
                              +
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              </div>

              <div className="space-y-5">
                <div>
                  <h3 className="text-xs font-semibold text-slate-300 mb-2">전투 및 탐험 지표</h3>
                  <div className="grid grid-cols-2 gap-2.5 text-xs font-mono tabular-nums">
                    <StatRow label="최대 HP" value={derived.maxHp} />
                    <StatRow label="최대 MP" value={derived.maxMp} />
                    <StatRow label="공격력" value={derived.atk} />
                    <StatRow label="방어력" value={derived.def} />
                    <StatRow label="마법력" value={derived.magic} />
                    <StatRow label="치명타율" value={`${derived.critChance.toFixed(1)}%`} />
                    <StatRow label="이동 속도" value={`${Math.round(derived.moveSpeedMult * 100)}%`} />
                    <StatRow label="완료 퀘스트" value={rpg.data.counters.quests} />
                  </div>
                </div>

                <div>
                  <h3 className="text-xs font-semibold text-slate-300 mb-2">직업 전환</h3>
                  <div className="grid grid-cols-2 gap-2">
                    {(Object.keys(CLASSES) as PlayerClassId[]).map((cid) => {
                      const cls = CLASSES[cid];
                      const active = rpg.data.playerClass === cid;
                      return (
                        <button
                          key={cid}
                          onClick={() => {
                            rpg.changeClass(cid);
                            refresh();
                          }}
                          className={`p-3 text-left border transition-colors cursor-pointer ${
                            active ? 'bg-[#2a151b] border-[#dc2626]' : 'bg-[#12151f] border-[#202433] hover:border-slate-500'
                          }`}
                        >
                          <div className="text-xs font-semibold text-white">{cls.name}</div>
                          <div className="text-[11px] text-slate-400 mt-0.5">{cls.passiveText}</div>
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* 2. INVENTORY */}
          {tab === 'inventory' && (
            <div className="space-y-4">
              <div className="flex items-center justify-between text-xs text-slate-400">
                <span>보유 아이템 {rpg.data.inventory.length}종</span>
                <span className="font-mono text-amber-300">{rpg.data.gold.toLocaleString()} G</span>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
                {rpg.data.inventory.map((inv, idx) => {
                  const def = ITEMS[inv.itemId];
                  if (!def) return null;
                  const canUse = Boolean(def.equipSlot || def.healHp || def.healMp || def.healStamina);
                  return (
                    <div key={`${inv.itemId}_${idx}`} className="p-3 border border-[#202433] bg-[#12151f] flex flex-col justify-between gap-2">
                      <div className="flex items-start gap-2.5">
                        <div
                          className="w-8 h-8 border border-[#3a4156] shrink-0 flex items-center justify-center"
                          style={{ backgroundColor: def.iconColor }}
                        >
                          <div className="w-3 h-3" style={{ backgroundColor: def.iconAccent }} />
                        </div>
                        <div className="min-w-0">
                          <div className="text-sm font-medium truncate" style={{ color: RARITY_COLOR[def.rarity] }}>
                            {def.name} {inv.enhanceLevel ? `+${inv.enhanceLevel}` : ''}
                          </div>
                          <div className="text-[11px] text-slate-400">
                            {RARITY_LABEL[def.rarity]} · ×{inv.qty} · {def.price}G
                          </div>
                        </div>
                      </div>
                      <p className="text-[11px] text-slate-400 leading-snug">{def.description}</p>
                      {canUse && (
                        <button
                          onClick={() => {
                            rpg.useItem(idx);
                            refresh();
                          }}
                          className="w-full py-1 text-xs bg-[#1e2433] hover:bg-[#b91c1c] text-white transition-colors cursor-pointer"
                        >
                          {def.equipSlot ? '장착' : '사용'}
                        </button>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* 3. EQUIPMENT */}
          {tab === 'equipment' && (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
              {EQUIP_SLOTS.map(({ key, label }) => {
                const eq = rpg.data.equipment[key];
                const def = eq ? ITEMS[eq.itemId] : null;
                return (
                  <div key={key} className="p-4 border border-[#232838] bg-[#12151f] flex flex-col gap-2">
                    <div className="flex items-center justify-between text-xs text-slate-400">
                      <span>{label}</span>
                      {eq?.enhanceLevel ? <span className="font-mono text-amber-300">+{eq.enhanceLevel}</span> : null}
                    </div>
                    {def ? (
                      <>
                        <div className="text-sm font-semibold" style={{ color: RARITY_COLOR[def.rarity] }}>
                          {def.name}
                        </div>
                        <p className="text-[11px] text-slate-400">{def.description}</p>
                        <button
                          onClick={() => {
                            rpg.unequipSlot(key);
                            refresh();
                          }}
                          className="mt-auto py-1 text-xs bg-[#1f2433] hover:bg-[#2f364d] text-slate-200 cursor-pointer"
                        >
                          해제
                        </button>
                      </>
                    ) : (
                      <div className="text-xs text-slate-500 py-4">장착된 장비 없음</div>
                    )}
                  </div>
                );
              })}
            </div>
          )}

          {/* 4. SKILLS */}
          {tab === 'skills' && (
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <h2 className="text-sm font-semibold text-white">스킬 트리</h2>
                <span className="text-xs font-mono text-amber-300">사용 가능 포인트 {rpg.data.skillPoints}</span>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                {SKILL_TREE.map((node) => {
                  const rank = rpg.data.unlockedSkills[node.id] ?? 0;
                  const reqOk = !node.requiresId || (rpg.data.unlockedSkills[node.requiresId] ?? 0) > 0;
                  const maxed = rank >= node.maxRank;
                  return (
                    <div key={node.id} className={`p-3.5 border ${rank > 0 ? 'border-[#b91c1c] bg-[#1c1318]' : 'border-[#202433] bg-[#12151f]'}`}>
                      <div className="flex items-center justify-between text-xs mb-1">
                        <span className="font-semibold text-white">{node.name}</span>
                        <span className="font-mono text-amber-300">{rank}/{node.maxRank}</span>
                      </div>
                      <p className="text-[11px] text-slate-400 mb-1.5">{node.description}</p>
                      <div className="text-[11px] font-mono text-emerald-300 mb-3">{node.bonusText}</div>
                      <button
                        disabled={maxed || !reqOk || rpg.data.skillPoints < node.cost}
                        onClick={() => {
                          rpg.unlockSkill(node.id);
                          refresh();
                        }}
                        className="w-full py-1.5 text-xs bg-[#b91c1c] hover:bg-[#dc2626] disabled:bg-[#232735] disabled:text-slate-500 text-white cursor-pointer disabled:cursor-not-allowed"
                      >
                        {maxed ? '마스터' : !reqOk ? '선행 스킬 필요' : `습득 (SP ${node.cost})`}
                      </button>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* 5. QUESTS */}
          {tab === 'quests' && (
            <div className="space-y-4">
              <div className="flex gap-1.5">
                {(['all', 'active', 'ready', 'completed'] as const).map((f) => (
                  <button
                    key={f}
                    onClick={() => setQuestFilter(f)}
                    className={`px-3 py-1 text-xs cursor-pointer ${questFilter === f ? 'bg-[#b91c1c] text-white' : 'bg-[#171a24] text-slate-400'}`}
                  >
                    {f === 'all' ? '전체' : f === 'active' ? '진행 중' : f === 'ready' ? '완료 가능' : '완료'}
                  </button>
                ))}
              </div>
              <div className="space-y-2.5">
                {Object.values(QUESTS).map((q) => {
                  const st = rpg.getQuestStatus(q.id);
                  const prog = rpg.data.quests[q.id];
                  if (q.hiddenUntilDiscovered && st === 'available') return null;
                  if (questFilter !== 'all' && st !== questFilter) return null;
                  return (
                    <div key={q.id} className="p-4 border border-[#202433] bg-[#12151f] flex flex-col gap-2">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex items-center gap-2">
                          <span className="text-xs font-mono font-semibold" style={{ color: QUEST_TYPE_COLOR[q.type] }}>
                            [{QUEST_TYPE_LABEL[q.type]}]
                          </span>
                          <span className="text-sm font-semibold text-white">{q.title}</span>
                          <span className="text-[11px] text-slate-500">· {REGIONS[q.regionId].name}</span>
                        </div>
                        <div className="flex items-center gap-2">
                          {st === 'active' && (
                            <button
                              onClick={() => {
                                rpg.data.trackedQuestId = q.id;
                                refresh();
                              }}
                              className={`px-2 py-1 text-[11px] border cursor-pointer ${rpg.data.trackedQuestId === q.id ? 'border-amber-400 text-amber-200' : 'border-[#2c3347] text-slate-400'}`}
                            >
                              {rpg.data.trackedQuestId === q.id ? '추적 중' : '추적'}
                            </button>
                          )}
                          {st === 'ready' && (
                            <button
                              onClick={() => {
                                rpg.claimQuest(q.id);
                                refresh();
                              }}
                              className="px-3 py-1 text-xs bg-amber-600 hover:bg-amber-500 text-white cursor-pointer"
                            >
                              보상 수령
                            </button>
                          )}
                          {st === 'available' && (
                            <button
                              onClick={() => {
                                rpg.acceptQuest(q.id);
                                refresh();
                              }}
                              className="px-3 py-1 text-xs bg-[#b91c1c] hover:bg-[#dc2626] text-white cursor-pointer"
                            >
                              수락
                            </button>
                          )}
                        </div>
                      </div>
                      <p className="text-xs text-slate-400">{q.description}</p>
                      <div className="space-y-1">
                        {q.objectives.map((o) => {
                          const cnt = prog?.counts[o.id] ?? 0;
                          return (
                            <div key={o.id} className="text-xs font-mono text-slate-300 flex justify-between">
                              <span>· {o.label}</span>
                              <span>{Math.min(cnt, o.required)} / {o.required}</span>
                            </div>
                          );
                        })}
                      </div>
                      <div className="text-[11px] font-mono text-amber-200">
                        보상: {q.rewards.gold}G · {q.rewards.xp} XP
                        {q.rewards.unlockRegion ? ` · ${REGIONS[q.rewards.unlockRegion].name} 해금` : ''}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* 6. WORLD MAP (8 Regions interactive fast travel!) */}
          {tab === 'worldmap' && (
            <div className="space-y-4">
              <div className="text-xs text-slate-400">
                해금된 지역 {rpg.data.unlockedRegions.length} / 8 · 클릭하여 빠른 이동 (마을 귀환)
              </div>
              <div className="relative w-full h-[380px] border border-[#283044] bg-[#090d14] overflow-hidden">
                {/* Connecting trade routes */}
                <svg className="absolute inset-0 w-full h-full pointer-events-none">
                  {[
                    ['arden', 'eldrion'],
                    ['arden', 'frostheim'],
                    ['eldrion', 'draconia'],
                    ['frostheim', 'necropolis'],
                    ['necropolis', 'abyss'],
                    ['draconia', 'solaris'],
                    ['solaris', 'eclipse'],
                    ['abyss', 'eclipse'],
                  ].map(([a, b]) => {
                    const ra = REGIONS[a as keyof typeof REGIONS];
                    const rb = REGIONS[b as keyof typeof REGIONS];
                    return (
                      <line
                        key={`${a}_${b}`}
                        x1={`${ra.mapX}%`}
                        y1={`${ra.mapY}%`}
                        x2={`${rb.mapX}%`}
                        y2={`${rb.mapY}%`}
                        stroke="#334155"
                        strokeWidth="2"
                        strokeDasharray="4 4"
                      />
                    );
                  })}
                </svg>

                {REGION_ORDER.map((rid) => {
                  const r = REGIONS[rid];
                  const unlocked = rpg.data.unlockedRegions.includes(rid);
                  const current = rpg.data.regionId === rid && !rpg.data.dungeonId;
                  return (
                    <button
                      key={rid}
                      style={{ left: `${r.mapX}%`, top: `${r.mapY}%` }}
                      onClick={() => {
                        if (rpg.travelToRegion(rid)) onClose();
                      }}
                      className={`absolute -translate-x-1/2 -translate-y-1/2 px-3 py-1.5 text-xs border transition-transform hover:scale-105 cursor-pointer whitespace-nowrap ${
                        current
                          ? 'bg-[#b91c1c] border-amber-300 text-white'
                          : unlocked
                          ? 'bg-[#171c28] border-[#64748b] text-slate-100 hover:border-amber-300'
                          : 'bg-[#101218] border-[#252936] text-slate-500'
                      }`}
                    >
                      {r.name} <span className="font-mono text-[10px]">Lv.{r.recommendedLevel}</span>
                    </button>
                  );
                })}
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5 text-xs">
                {REGION_ORDER.map((rid) => {
                  const r = REGIONS[rid];
                  const unlocked = rpg.data.unlockedRegions.includes(rid);
                  return (
                    <div key={rid} className="p-2.5 border border-[#1f2433] bg-[#12151f]">
                      <div className="flex justify-between">
                        <span className="font-semibold text-white">{r.name}</span>
                        <span className="font-mono text-[10px] text-slate-400">{unlocked ? '해금' : '잠김'}</span>
                      </div>
                      <div className="text-[11px] text-slate-400 mt-1 line-clamp-2">{r.description}</div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* 7. CODEX */}
          {tab === 'codex' && (
            <div className="space-y-6">
              <div>
                <h3 className="text-xs font-semibold text-slate-300 mb-2">유물 도감 ({rpg.data.discoveredRelics.length}/{RELIC_CODEX.length})</h3>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
                  {RELIC_CODEX.map((rel) => {
                    const found = rpg.data.discoveredRelics.includes(rel.id);
                    return (
                      <div key={rel.id} className={`p-3 border ${found ? 'border-amber-500/40 bg-[#1a1712]' : 'border-[#1f2433] bg-[#11131a] opacity-60'}`}>
                        <div className="text-sm font-semibold text-amber-200">{found ? rel.name : '미발견 유물'}</div>
                        <div className="text-[11px] text-slate-400">{rel.region}</div>
                        {found && <p className="text-xs text-slate-300 mt-1">{rel.lore}</p>}
                      </div>
                    );
                  })}
                </div>
              </div>
              <div>
                <h3 className="text-xs font-semibold text-slate-300 mb-2">인물 도감 (NPC · 호감도)</h3>
                <div className="grid grid-cols-2 md:grid-cols-4 gap-2">
                  {Object.values(NPCS).map((n) => (
                    <div key={n.id} className="p-2.5 border border-[#1f2433] bg-[#12151f] text-xs">
                      <div className="font-semibold text-white">{n.name}</div>
                      <div className="text-[11px] text-slate-400">{n.role}</div>
                      <div className="font-mono text-rose-300 mt-1">호감 {rpg.data.npcAffinity[n.id] ?? 0}/100</div>
                    </div>
                  ))}
                </div>
              </div>
              <div>
                <h3 className="text-xs font-semibold text-slate-300 mb-2">던전 기록 ({rpg.data.clearedDungeons.length}/{Object.keys(DUNGEONS).length})</h3>
                <div className="grid grid-cols-2 md:grid-cols-4 gap-2 text-xs">
                  {Object.values(DUNGEONS).map((d) => (
                    <div key={d.id} className="p-2.5 border border-[#1f2433] bg-[#12151f]">
                      <div className="font-semibold text-white">{d.name}</div>
                      <div className="text-[11px] text-slate-400">
                        {rpg.data.clearedDungeons.includes(d.id) ? '정복 완료' : `권장 Lv.${d.recommendedLevel}`}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}

          {/* 8. CRAFTING */}
          {tab === 'crafting' && (
            <div className="space-y-4">
              <div className="flex gap-1.5">
                {(['smithing', 'cooking', 'alchemy'] as RecipeCategory[]).map((cat) => (
                  <button
                    key={cat}
                    onClick={() => setCraftCat(cat)}
                    className={`px-3 py-1.5 text-xs cursor-pointer ${craftCat === cat ? 'bg-[#b91c1c] text-white' : 'bg-[#171a24] text-slate-300'}`}
                  >
                    {cat === 'smithing' ? '대장간 제작' : cat === 'cooking' ? '요리' : '연금술'}
                  </button>
                ))}
              </div>
              <div className="space-y-2.5">
                {RECIPES.filter((r) => r.category === craftCat).map((r) => {
                  const res = ITEMS[r.resultItemId];
                  return (
                    <div key={r.id} className="p-3.5 border border-[#202433] bg-[#12151f] flex flex-wrap items-center justify-between gap-3">
                      <div>
                        <div className="text-sm font-semibold" style={{ color: RARITY_COLOR[res.rarity] }}>
                          {res.name} ×{r.resultQty} <span className="text-xs font-mono text-slate-500">Lv.{r.requiredLevel}</span>
                        </div>
                        <p className="text-[11px] text-slate-400">{r.description}</p>
                        <div className="text-[11px] font-mono text-slate-300 mt-1">
                          {r.ingredients.map((i) => `${ITEMS[i.itemId]?.name} ${rpg.getItemQty(i.itemId)}/${i.qty}`).join(' · ')} · {r.goldCost}G
                        </div>
                      </div>
                      <button
                        onClick={() => {
                          rpg.craftRecipe(r.id);
                          refresh();
                        }}
                        className="px-4 py-1.5 text-xs bg-[#b91c1c] hover:bg-[#dc2626] text-white cursor-pointer"
                      >
                        제작
                      </button>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* 9. ACHIEVEMENTS */}
          {tab === 'achievements' && (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
              {ACHIEVEMENTS.map((ach) => {
                const done = rpg.data.achievements.includes(ach.id);
                return (
                  <div key={ach.id} className={`p-3.5 border ${done ? 'border-amber-500/50 bg-[#1a1610]' : 'border-[#202433] bg-[#12151f]'}`}>
                    <div className="flex items-center justify-between text-xs mb-1">
                      <span className="font-semibold text-white">{ach.title}</span>
                      <span className="font-mono text-amber-300">{done ? '달성' : `보상 ${ach.rewardGold}G`}</span>
                    </div>
                    <p className="text-[11px] text-slate-400">{ach.description}</p>
                  </div>
                );
              })}
            </div>
          )}

          {/* 10. SETTINGS + SPRITE ARCHIVE */}
          {tab === 'settings' && (
            <div className="space-y-6 max-w-lg">
              <div className="space-y-2.5">
                <h3 className="text-xs font-semibold text-[#e5d2a7] tracking-wider uppercase">게임 저장 및 환경 설정</h3>
                <div className="flex flex-wrap gap-2">
                  <button onClick={() => rpg.saveToStorage()} className="px-4 py-2 text-xs bg-[#8c1d1d] hover:bg-[#a82424] border border-[#c9a96e]/40 text-[#faf0d8] cursor-pointer">
                    저장하기
                  </button>
                  <button onClick={() => { rpg.reloadSave(); refresh(); }} className="px-4 py-2 text-xs bg-[#181b26] hover:bg-[#232838] border border-white/10 text-slate-100 cursor-pointer">
                    불러오기
                  </button>
                  <button onClick={onToggleMute} className="px-4 py-2 text-xs bg-[#181b26] hover:bg-[#232838] border border-white/10 text-slate-100 cursor-pointer">
                    오디오: {muted ? '꺼짐' : '켜짐'}
                  </button>
                  <button onClick={() => { rpg.resetAll(); refresh(); }} className="px-4 py-2 text-xs border border-red-900/70 text-red-300 hover:bg-red-950/60 cursor-pointer">
                    처음부터 초기화
                  </button>
                </div>
              </div>

              <div className="space-y-1.5 pt-4 border-t border-[#c9a96e]/15 text-xs text-slate-400">
                <div className="text-[#e5d2a7] font-medium mb-1">조작 안내</div>
                <div>이동: WASD / 방향키 · 달리기: Shift · 회피: Space</div>
                <div>공격: 좌클릭 · 방어: 우클릭 · 스킬(암흑파): Q · 회복약: 1</div>
                <div>상호작용(대화/채집/낚시/상자/던전): E</div>
                <div>단축 메뉴: C 캐릭터 · I 가방 · K 퀘스트 · B 제작 · M 월드맵</div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

function StatRow({ label, value }: { label: string; value: string | number }) {
  return (
    <div className="px-3 py-2 bg-[#12151f] border border-[#1f2433] flex items-center justify-between">
      <span className="text-slate-400">{label}</span>
      <span className="text-white font-semibold">{value}</span>
    </div>
  );
}
