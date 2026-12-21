import { useState } from 'react';
import { Heart, X } from 'lucide-react';
import { RpgStateManager } from '../../rpg/RpgStateManager.ts';
import { DialogueChoice, FacilityType, NpcDef } from '../../rpg/types.ts';

interface DialogueModalProps {
  npc: NpcDef;
  rpg: RpgStateManager;
  onClose: () => void;
  onOpenFacility: (facility: FacilityType) => void;
}

export function DialogueModal({ npc, rpg, onClose, onOpenFacility }: DialogueModalProps) {
  const [nodeId, setNodeId] = useState(npc.dialogueRootId);
  const [showStory, setShowStory] = useState(false);

  const node = npc.dialogueNodes[nodeId] ?? npc.dialogueNodes[npc.dialogueRootId];
  const affinity = rpg.data.npcAffinity[npc.id] ?? 0;
  const schedule = npc.schedule[rpg.timeOfDay];

  const isChoiceVisible = (c: DialogueChoice) => {
    if (c.requireQuestState) {
      const st = rpg.getQuestStatus(c.requireQuestState.questId);
      if (st !== c.requireQuestState.status) return false;
    }
    if (c.requireAffinity !== undefined && affinity < c.requireAffinity) return false;
    return true;
  };

  const handleChoice = (c: DialogueChoice) => {
    if (c.affinityDelta) {
      rpg.addAffinity(npc.id, c.affinityDelta);
    }
    if (c.action) {
      if (c.action.type === 'close') {
        onClose();
        return;
      }
      if (c.action.type === 'open_facility') {
        onOpenFacility(c.action.facility);
        onClose();
        return;
      }
      if (c.action.type === 'accept_quest') {
        rpg.acceptQuest(c.action.questId);
      }
      if (c.action.type === 'turnin_quest') {
        rpg.claimQuest(c.action.questId);
      }
    }
    if (c.nextNodeId) {
      setNodeId(c.nextNodeId);
    } else {
      onClose();
    }
  };

  return (
    <div className="fixed inset-0 z-40 bg-black/55 backdrop-blur-[4px] flex items-end justify-center p-4 sm:p-8">
      <div className="w-full max-w-2xl bg-[#0c0e14]/94 border border-white/10 rounded-2xl shadow-2xl overflow-hidden">
        {/* Header with pixel portrait, affinity, and schedule */}
        <div className="px-5 py-3.5 border-b border-white/10 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3.5">
            {/* Pixel portrait */}
            <div
              className="w-11 h-11 border border-[#c9a96e]/45 flex items-center justify-center relative shrink-0"
              style={{ backgroundColor: npc.cloakColor }}
            >
              <div className="w-5 h-5" style={{ backgroundColor: '#e6c2a5' }} />
              <div className="w-6 h-2 absolute top-1.5" style={{ backgroundColor: npc.hairColor }} />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h3 className="font-[var(--font-display)] text-base text-white">{npc.name}</h3>
                <span className="text-xs text-slate-400">{npc.role}</span>
              </div>
              <div className="text-[11px] text-slate-400 mt-0.5 flex items-center gap-3">
                <span className="flex items-center gap-1 text-rose-300 font-mono tabular-nums">
                  <Heart className="w-3 h-3 fill-rose-400 text-rose-400" />
                  호감도 {affinity}/100
                </span>
                <span aria-hidden="true">·</span>
                <span>{schedule.activity}</span>
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2">
            {npc.personalStory.length > 0 && (
              <button
                onClick={() => setShowStory((s) => !s)}
                className="px-2.5 py-1 text-xs border border-[#333a4f] bg-[#1a1e2b] hover:bg-[#252b3d] text-slate-200 cursor-pointer"
              >
                {showStory ? '대화 보기' : '개인 스토리'}
              </button>
            )}
            <button onClick={onClose} aria-label="Close dialogue" className="p-1.5 text-slate-400 hover:text-white cursor-pointer">
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Body */}
        <div className="p-5">
          {showStory ? (
            <div className="space-y-3">
              {npc.personalStory.map((st, idx) => {
                const unlocked = affinity >= st.affinity;
                return (
                  <div key={idx} className={`p-3 border ${unlocked ? 'border-[#3b2630] bg-[#19141c]' : 'border-[#202433] bg-[#11131a] opacity-60'}`}>
                    <div className="flex items-center justify-between text-xs mb-1">
                      <span className="font-semibold text-amber-200">{unlocked ? st.title : '잠긴 이야기'}</span>
                      <span className="font-mono text-slate-400">필요 호감도 {st.affinity}</span>
                    </div>
                    <p className="text-xs text-slate-300 leading-relaxed">
                      {unlocked ? st.text : `${npc.name}와(과) 더 많은 대화와 의뢰를 나누면 해금됩니다.`}
                    </p>
                  </div>
                );
              })}
            </div>
          ) : (
            <>
              <p className="text-sm text-slate-100 leading-relaxed mb-4 min-h-[54px]">
                “{node.text}”
              </p>

              <div className="grid grid-cols-1 gap-1.5">
                {node.choices.filter(isChoiceVisible).map((c, idx) => (
                  <button
                    key={idx}
                    onClick={() => handleChoice(c)}
                    className="w-full text-left px-4 py-2.5 text-sm bg-[#131620]/90 hover:bg-[#231419] border border-white/10 hover:border-[#c9a96e]/55 text-[#f0eae0] transition-colors cursor-pointer"
                  >
                    {c.label}
                    {c.affinityDelta ? (
                      <span className="ml-2 text-[11px] font-mono text-rose-300">+{c.affinityDelta} 호감</span>
                    ) : null}
                  </button>
                ))}
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
