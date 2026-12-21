import { useState } from 'react';
import { Hammer, Package, X } from 'lucide-react';
import { ITEMS, RARITY_COLOR, RECIPES } from '../../rpg/data/itemsAndRecipes.ts';
import { QUESTS, QUEST_TYPE_COLOR, QUEST_TYPE_LABEL } from '../../rpg/data/npcsAndQuests.ts';
import { RpgStateManager } from '../../rpg/RpgStateManager.ts';
import { EquipSlot, FacilityType } from '../../rpg/types.ts';

interface FacilityModalProps {
  facility: FacilityType;
  rpg: RpgStateManager;
  onClose: () => void;
}

const FACILITY_TITLE: Record<FacilityType, string> = {
  weapon_shop: '흑철 무기 상점',
  armor_shop: '수호 방어구 상점',
  item_shop: '잡화 상점',
  alchemy_shop: '진홍 연금술 공방',
  blacksmith: '불꽃 대장간 (제작 · 강화)',
  inn: '여명의 여관',
  guild: '모험가 길드 의뢰 게시판',
  storage: '왕립 창고',
  house: '주민 주택',
};

const SHOP_STOCK: Partial<Record<FacilityType, string[]>> = {
  weapon_shop: ['iron_greatsword', 'logging_axe', 'iron_pickaxe', 'explorer_shovel', 'battle_axe', 'silver_claymore', 'shadow_katana', 'frost_halberd'],
  armor_shop: ['nameless_plate', 'ranger_brigandine', 'iron_sallet', 'silver_crest_helm', 'sabatons'],
  item_shop: ['crimson_flask', 'mana_elixir', 'grilled_trout', 'shadow_stew', 'logging_axe', 'iron_pickaxe', 'explorer_shovel', 'iron_ore', 'oak_wood'],
  alchemy_shop: ['crimson_flask', 'mana_elixir', 'greater_blood_potion', 'blood_herb', 'moon_bloom'],
};

const EQUIP_SLOTS: Array<{ key: EquipSlot; label: string }> = [
  { key: 'weapon', label: '무기' },
  { key: 'armor', label: '갑옷' },
  { key: 'helm', label: '투구' },
  { key: 'boots', label: '신발' },
  { key: 'ring', label: '반지' },
  { key: 'amulet', label: '목걸이' },
];

export function FacilityModal({ facility, rpg, onClose }: FacilityModalProps) {
  const [, bump] = useState(0);
  const refresh = () => bump((n) => n + 1);
  const [smithTab, setSmithTab] = useState<'enhance' | 'craft'>('enhance');
  const [lastMsg, setLastMsg] = useState<string | null>(null);

  const isShop = Boolean(SHOP_STOCK[facility]);

  return (
    <div className="fixed inset-0 z-40 bg-black/62 backdrop-blur-[4px] flex items-center justify-center p-4">
      <div className="w-full max-w-3xl max-h-[82vh] flex flex-col bg-[#0c0e14]/94 border border-white/10 rounded-2xl shadow-2xl overflow-hidden">
        <div className="px-5 py-3.5 border-b border-white/10 flex items-center justify-between gap-4">
          <div>
            <h2 className="font-[var(--font-display)] text-lg tracking-wide text-white">{FACILITY_TITLE[facility]}</h2>
            <p className="text-xs font-mono tabular-nums text-amber-200/90">보유 골드 {rpg.data.gold.toLocaleString()} G</p>
          </div>
          <button onClick={onClose} aria-label="Close facility" className="p-1.5 text-slate-400 hover:text-white cursor-pointer">
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-5 eclipse-scrollbar space-y-5">
          {lastMsg && (
            <div className="px-3 py-2 text-xs bg-[#1e1a22] border border-[#4c2832] text-amber-200">{lastMsg}</div>
          )}

          {/* SHOPS (Buy & Sell) */}
          {isShop && (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
              <div>
                <h3 className="text-xs font-semibold text-slate-300 mb-2.5">구매 목록</h3>
                <div className="space-y-1.5">
                  {(SHOP_STOCK[facility] ?? []).map((id) => {
                    const it = ITEMS[id];
                    if (!it) return null;
                    return (
                      <div key={id} className="p-2.5 border border-[#202433] bg-[#131620] flex items-center justify-between gap-3">
                        <div className="min-w-0">
                          <div className="text-sm font-medium truncate" style={{ color: RARITY_COLOR[it.rarity] }}>
                            {it.name}
                          </div>
                          <div className="text-[11px] text-slate-400 truncate">{it.description}</div>
                        </div>
                        <button
                          onClick={() => {
                            rpg.buyItem(id);
                            refresh();
                          }}
                          className="px-3 py-1 text-xs font-mono tabular-nums bg-[#b91c1c] hover:bg-[#dc2626] text-white whitespace-nowrap shrink-0 cursor-pointer"
                        >
                          {it.price}G
                        </button>
                      </div>
                    );
                  })}
                </div>
              </div>

              <div>
                <h3 className="text-xs font-semibold text-slate-300 mb-2.5">보유품 판매 (매입가 55%)</h3>
                <div className="space-y-1.5 max-h-[340px] overflow-y-auto eclipse-scrollbar pr-1">
                  {rpg.data.inventory.length === 0 && (
                    <div className="text-xs text-slate-500 p-4 border border-[#1d212e] text-center">판매할 아이템이 없습니다.</div>
                  )}
                  {rpg.data.inventory.map((inv, idx) => {
                    const it = ITEMS[inv.itemId];
                    if (!it) return null;
                    const sell = Math.max(4, Math.round(it.price * 0.55));
                    return (
                      <div key={`${inv.itemId}_${idx}`} className="p-2.5 border border-[#202433] bg-[#11131b] flex items-center justify-between gap-3">
                        <div className="min-w-0">
                          <div className="text-sm truncate text-slate-200">
                            {it.name} {inv.enhanceLevel ? `+${inv.enhanceLevel}` : ''} ×{inv.qty}
                          </div>
                        </div>
                        <button
                          onClick={() => {
                            rpg.sellItem(idx);
                            refresh();
                          }}
                          className="px-2.5 py-1 text-xs font-mono tabular-nums bg-[#1f2433] hover:bg-[#2f364d] text-amber-200 whitespace-nowrap shrink-0 cursor-pointer"
                        >
                          +{sell}G
                        </button>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          )}

          {/* BLACKSMITH (Enhance & Craft) */}
          {facility === 'blacksmith' && (
            <div className="space-y-4">
              <div className="flex gap-1 border-b border-[#202433] pb-2">
                <button
                  onClick={() => setSmithTab('enhance')}
                  className={`px-3 py-1.5 text-xs flex items-center gap-1.5 cursor-pointer ${smithTab === 'enhance' ? 'bg-[#b91c1c] text-white' : 'bg-[#171b26] text-slate-300'}`}
                >
                  <Hammer className="w-3.5 h-3.5" /> 장비 강화 (+1 ~ +10)
                </button>
                <button
                  onClick={() => setSmithTab('craft')}
                  className={`px-3 py-1.5 text-xs flex items-center gap-1.5 cursor-pointer ${smithTab === 'craft' ? 'bg-[#b91c1c] text-white' : 'bg-[#171b26] text-slate-300'}`}
                >
                  장비 단조 제작
                </button>
              </div>

              {smithTab === 'enhance' ? (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {EQUIP_SLOTS.map(({ key, label }) => {
                    const eq = rpg.data.equipment[key];
                    const def = eq ? ITEMS[eq.itemId] : null;
                    const lvl = eq?.enhanceLevel ?? 0;
                    const oreId = lvl >= 3 ? 'silver_ore' : 'iron_ore';
                    const oreNeed = Math.min(4, 1 + Math.floor(lvl / 2));
                    const cost = 45 + lvl * 55;
                    return (
                      <div key={key} className="p-3 border border-[#202433] bg-[#12151f] flex flex-col gap-2">
                        <div className="flex items-center justify-between text-xs">
                          <span className="text-slate-400">{label}</span>
                          {def && (
                            <span className="font-mono text-amber-300">+{lvl}</span>
                          )}
                        </div>
                        <div className="text-sm font-medium text-white">
                          {def ? def.name : '미장착'}
                        </div>
                        {def && (
                          <div className="flex items-center justify-between gap-2 pt-1">
                            <span className="text-[11px] font-mono text-slate-400">
                              {ITEMS[oreId].name} ×{oreNeed} · {cost}G
                            </span>
                            <button
                              onClick={() => {
                                const res = rpg.enhanceEquipped(key);
                                setLastMsg(res.msg);
                                refresh();
                              }}
                              className="px-3 py-1 text-xs bg-[#b91c1c] hover:bg-[#dc2626] text-white cursor-pointer"
                            >
                              강화
                            </button>
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              ) : (
                <div className="space-y-2">
                  {RECIPES.filter((r) => r.category === 'smithing').map((r) => {
                    const res = ITEMS[r.resultItemId];
                    return (
                      <div key={r.id} className="p-3 border border-[#202433] bg-[#12151f] flex flex-wrap items-center justify-between gap-3">
                        <div>
                          <div className="text-sm font-medium" style={{ color: RARITY_COLOR[res.rarity] }}>
                            {res.name} (Lv.{r.requiredLevel})
                          </div>
                          <div className="text-[11px] text-slate-400">
                            {r.ingredients.map((i) => `${ITEMS[i.itemId]?.name} ${rpg.getItemQty(i.itemId)}/${i.qty}`).join(' · ')} · {r.goldCost}G
                          </div>
                        </div>
                        <button
                          onClick={() => {
                            rpg.craftRecipe(r.id);
                            refresh();
                          }}
                          className="px-3 py-1.5 text-xs bg-[#b91c1c] hover:bg-[#dc2626] text-white cursor-pointer"
                        >
                          단조
                        </button>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}

          {/* INN */}
          {facility === 'inn' && (
            <div className="space-y-4 text-center py-6">
              <p className="text-sm text-slate-200 max-w-md mx-auto leading-relaxed">
                따뜻한 벽난로 옆에서 휴식을 취하면 HP, MP, 스태미나가 모두 회복되고 다음 날 아침 07:00으로 시간이 흐릅니다. 일일 의뢰도 함께 갱신됩니다.
              </p>
              <button
                onClick={() => {
                  rpg.restAtInn();
                  refresh();
                  onClose();
                }}
                className="px-6 py-2.5 text-sm font-medium bg-[#b91c1c] hover:bg-[#dc2626] text-white cursor-pointer"
              >
                하룻밤 휴식하기 (25G)
              </button>
            </div>
          )}

          {/* STORAGE */}
          {facility === 'storage' && (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
              <div>
                <h3 className="text-xs font-semibold text-slate-300 mb-2 flex items-center gap-1.5">
                  <Package className="w-3.5 h-3.5" /> 내 가방 → 보관
                </h3>
                <div className="space-y-1.5 max-h-[340px] overflow-y-auto eclipse-scrollbar pr-1">
                  {rpg.data.inventory.map((inv, idx) => (
                    <div key={`${inv.itemId}_${idx}`} className="p-2 border border-[#202433] bg-[#12151f] flex items-center justify-between text-xs">
                      <span className="text-slate-200 truncate">{ITEMS[inv.itemId]?.name} ×{inv.qty}</span>
                      <button
                        onClick={() => {
                          rpg.moveToStorage(idx);
                          refresh();
                        }}
                        className="px-2 py-1 bg-[#1e2433] hover:bg-[#2d354a] text-slate-200 cursor-pointer"
                      >
                        보관
                      </button>
                    </div>
                  ))}
                </div>
              </div>

              <div>
                <h3 className="text-xs font-semibold text-slate-300 mb-2">창고 보관함 → 인출</h3>
                <div className="space-y-1.5 max-h-[340px] overflow-y-auto eclipse-scrollbar pr-1">
                  {rpg.data.storage.length === 0 && (
                    <div className="text-xs text-slate-500 p-4 border border-[#1d212e] text-center">보관된 아이템이 없습니다.</div>
                  )}
                  {rpg.data.storage.map((inv, idx) => (
                    <div key={`${inv.itemId}_${idx}`} className="p-2 border border-[#202433] bg-[#12151f] flex items-center justify-between text-xs">
                      <span className="text-slate-200 truncate">{ITEMS[inv.itemId]?.name} ×{inv.qty}</span>
                      <button
                        onClick={() => {
                          rpg.withdrawFromStorage(idx);
                          refresh();
                        }}
                        className="px-2 py-1 bg-[#2b151a] hover:bg-[#b91c1c] text-white cursor-pointer"
                      >
                        인출
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}

          {/* GUILD BOARD */}
          {facility === 'guild' && (
            <div className="space-y-2.5">
              {Object.values(QUESTS).map((q) => {
                const st = rpg.getQuestStatus(q.id);
                if (q.hiddenUntilDiscovered && st === 'available') return null;
                return (
                  <div key={q.id} className="p-3.5 border border-[#202433] bg-[#12151f] flex flex-wrap items-center justify-between gap-3">
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2 text-xs mb-0.5">
                        <span className="font-mono font-semibold" style={{ color: QUEST_TYPE_COLOR[q.type] }}>
                          [{QUEST_TYPE_LABEL[q.type]}]
                        </span>
                        <span className="text-sm font-semibold text-white">{q.title}</span>
                      </div>
                      <p className="text-xs text-slate-400">{q.description}</p>
                      <div className="text-[11px] font-mono text-amber-200 mt-1">
                        보상: {q.rewards.gold}G · {q.rewards.xp} XP
                      </div>
                    </div>
                    {st === 'ready' ? (
                      <button
                        onClick={() => {
                          rpg.claimQuest(q.id);
                          refresh();
                        }}
                        className="px-3.5 py-1.5 text-xs font-medium bg-amber-600 hover:bg-amber-500 text-white cursor-pointer"
                      >
                        보상 받기
                      </button>
                    ) : st === 'available' || (st === 'completed' && q.repeatable) ? (
                      <button
                        onClick={() => {
                          rpg.acceptQuest(q.id);
                          refresh();
                        }}
                        className="px-3.5 py-1.5 text-xs font-medium bg-[#b91c1c] hover:bg-[#dc2626] text-white cursor-pointer"
                      >
                        수락
                      </button>
                    ) : (
                      <span className="text-xs font-mono text-slate-400">
                        {st === 'active' ? '진행 중' : '완료'}
                      </span>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
