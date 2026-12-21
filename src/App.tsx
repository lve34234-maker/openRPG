/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { onAuthStateChanged, User as FirebaseUser } from 'firebase/auth';
import {
  Backpack,
  BookOpen,
  Cloud,
  Coins,
  Compass,
  Flame,
  Gamepad2,
  Hammer,
  LogIn,
  LogOut,
  Map as MapIcon,
  Menu,
  MessageSquare,
  Moon,
  Save,
  ScrollText,
  Send,
  Settings,
  Shield,
  Skull,
  Sparkles,
  Sun,
  Sunrise,
  Sunset,
  Sword,
  User,
  Users,
  Volume2,
  VolumeX,
  Wind,
  X,
} from 'lucide-react';
import { DialogueModal } from './components/rpg/DialogueModal.tsx';
import { FacilityModal } from './components/rpg/FacilityModal.tsx';
import { FishingMinigame } from './components/rpg/FishingMinigame.tsx';
import { MobileControls } from './components/rpg/MobileControls.tsx';
import { RpgMenuOverlay } from './components/rpg/RpgMenuOverlay.tsx';
import {
  BossBannerInfo,
  InteractTarget,
  RpgCanvasHandle,
  RpgWorldCanvas,
} from './components/rpg/RpgWorldCanvas.tsx';
import { SoundEngine } from './game/SoundEngine.ts';
import { SpriteSheetLoader } from './game/SpriteSheetLoader.ts';
import { auth, signInWithGoogle, signOutAccount } from './lib/firebase.ts';
import { loadPlayerFromCloud, savePlayerToCloud } from './rpg/CloudSaveService.ts';
import { QUESTS, QUEST_TYPE_COLOR, QUEST_TYPE_LABEL } from './rpg/data/npcsAndQuests.ts';
import { RemotePlayerClient, WorldChatMessage } from './rpg/RemotePlayerClient.ts';
import { RpgStateManager } from './rpg/RpgStateManager.ts';
import { FacilityType, GatherNodeDef, NpcDef, RpgMenuTab } from './rpg/types.ts';

interface ToastItem {
  id: number;
  text: string;
  tone: 'info' | 'gold' | 'crimson' | 'good';
}

const TOD_LABEL: Record<string, string> = {
  dawn: '새벽',
  day: '낮',
  dusk: '황혼',
  night: '밤',
};

const QUICK_MENUS: Array<{ id: RpgMenuTab; label: string; keyHint: string; icon: React.ComponentType<{ className?: string }> }> = [
  { id: 'character', label: '캐릭터', keyHint: 'C', icon: User },
  { id: 'inventory', label: '가방', keyHint: 'I', icon: Backpack },
  { id: 'quests', label: '퀘스트', keyHint: 'K', icon: ScrollText },
  { id: 'crafting', label: '제작', keyHint: 'B', icon: Hammer },
  { id: 'worldmap', label: '지도', keyHint: 'M', icon: MapIcon },
  { id: 'codex', label: '도감', keyHint: '', icon: BookOpen },
  { id: 'settings', label: '설정', keyHint: '', icon: Settings },
];

export default function App() {
  const [ready, setReady] = useState(false);
  const [loadProgress, setLoadProgress] = useState({ loaded: 0, total: 25 });
  const [loadErrors, setLoadErrors] = useState<string[]>([]);
  const [started, setStarted] = useState(false);
  const [muted, setMuted] = useState(false);

  const [, setRpgVersion] = useState(0);
  const [openMenu, setOpenMenu] = useState<RpgMenuTab | null>(null);
  const [activeNpc, setActiveNpc] = useState<NpcDef | null>(null);
  const [activeFacility, setActiveFacility] = useState<FacilityType | null>(null);
  const [fishingNode, setFishingNode] = useState<GatherNodeDef | null>(null);
  const [interactTarget, setInteractTarget] = useState<InteractTarget | null>(null);
  const [gatherInfo, setGatherInfo] = useState<{ label: string; progress: number } | null>(null);
  const [zoneName, setZoneName] = useState('아르덴 성곽 마을');
  const [bossBanner, setBossBanner] = useState<BossBannerInfo | null>(null);
  const [toasts, setToasts] = useState<ToastItem[]>([]);
  const [deathState, setDeathState] = useState<{ lostGold: number } | null>(null);

  // Firebase Auth & Cloud Save state
  const [authUser, setAuthUser] = useState<FirebaseUser | null>(null);
  const [authBusy, setAuthBusy] = useState(false);
  const [cloudSaving, setCloudSaving] = useState(false);

  // Shared open-world multiplayer & chat state
  const [onlineCount, setOnlineCount] = useState(0);
  const [wsConnected, setWsConnected] = useState(false);
  const [chatOpen, setChatOpen] = useState(false);
  const [chatFocused, setChatFocused] = useState(false);
  const [chatDraft, setChatDraft] = useState('');
  const [chatMessages, setChatMessages] = useState<WorldChatMessage[]>([]);
  const chatEndRef = useRef<HTMLDivElement | null>(null);

  // Phone / Tablet / Touch-device detection (supports iPadOS, Galaxy Tab, Surface & hybrid keyboards)
  const detectTouchDevice = () => {
    if (typeof window === 'undefined') return { touch: false, tablet: false };
    const w = window.innerWidth;
    const coarse = window.matchMedia('(pointer: coarse)').matches;
    const anyCoarse = window.matchMedia('(any-pointer: coarse)').matches;
    const noHover = window.matchMedia('(hover: none)').matches;
    const touchPoints = navigator.maxTouchPoints ?? 0;
    const iPadDesktopUA =
      /Macintosh/i.test(navigator.userAgent) && touchPoints > 1;
    const touch =
      coarse ||
      iPadDesktopUA ||
      (noHover && touchPoints > 0) ||
      (anyCoarse && w <= 1280) ||
      w <= 900;
    const tablet = touch && w >= 700;
    return { touch, tablet };
  };

  const [deviceInfo, setDeviceInfo] = useState(detectTouchDevice);
  const [touchOverride, setTouchOverride] = useState<'auto' | 'on' | 'off'>(() => {
    try {
      const saved = window.localStorage.getItem('eclipse_touch_mode');
      if (saved === 'on' || saved === 'off') return saved;
    } catch {
      // ignore storage errors
    }
    return 'auto';
  });
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const isMobile = touchOverride === 'on' ? true : touchOverride === 'off' ? false : deviceInfo.touch;
  const isTablet = isMobile && (deviceInfo.tablet || (typeof window !== 'undefined' && window.innerWidth >= 700));

  const toggleTouchControls = () => {
    const next: 'on' | 'off' = isMobile ? 'off' : 'on';
    setTouchOverride(next);
    try {
      window.localStorage.setItem('eclipse_touch_mode', next);
    } catch {
      // ignore
    }
    setMobileMenuOpen(false);
  };

  useEffect(() => {
    const check = () => setDeviceInfo(detectTouchDevice());
    window.addEventListener('resize', check);
    window.addEventListener('orientationchange', check);
    return () => {
      window.removeEventListener('resize', check);
      window.removeEventListener('orientationchange', check);
    };
  }, []);

  const rpgHandleRef = useRef<RpgCanvasHandle | null>(null);
  const minimapRef = useRef<HTMLCanvasElement | null>(null);

  const loader = useMemo(() => new SpriteSheetLoader(), []);
  const sound = useMemo(() => new SoundEngine(), []);
  const rpg = useMemo(() => new RpgStateManager(), []);
  const remoteClient = useMemo(() => new RemotePlayerClient(), []);

  const displayName = useMemo(() => {
    const raw = authUser?.displayName?.trim();
    if (raw) return raw.slice(0, 18);
    return '무명의 기사';
  }, [authUser]);

  const pushToast = useCallback((text: string, tone: ToastItem['tone'] = 'info') => {
    rpg.onToast?.(text, tone);
  }, [rpg]);

  useEffect(() => {
    let nextToastId = 1;
    rpg.onToast = (text, tone = 'info') => {
      const id = nextToastId++;
      setToasts((prev) => [...prev.slice(-3), { id, text, tone }]);
      window.setTimeout(() => {
        setToasts((prev) => prev.filter((t) => t.id !== id));
      }, 3000);
    };
    rpg.onChange = () => setRpgVersion((v) => v + 1);
  }, [rpg]);

  // Real-time shared world WebSocket lifecycle
  useEffect(() => {
    remoteClient.onOnlineCount = (count) => setOnlineCount(count);
    remoteClient.onConnectionChange = (conn) => setWsConnected(conn);
    remoteClient.onChatHistory = (msgs) => setChatMessages(msgs.slice(-30));
    remoteClient.onChatMessage = (msg) => {
      setChatMessages((prev) => [...prev.slice(-29), msg]);
    };
    remoteClient.connect();
    return () => {
      remoteClient.dispose();
    };
  }, [remoteClient]);

  useEffect(() => {
    remoteClient.setAccountUid(authUser?.uid ?? null);
  }, [remoteClient, authUser]);

  useEffect(() => {
    if (chatOpen) {
      chatEndRef.current?.scrollIntoView({ behavior: 'smooth' });
    }
  }, [chatMessages, chatOpen]);

  // Firebase Auth listener + automatic cloud save hydration on login
  const syncCloudSave = useCallback(
    async (user: FirebaseUser | null, silent = false) => {
      if (!user) return;
      setCloudSaving(true);
      try {
        await savePlayerToCloud(user.uid, user.displayName, rpg.data);
        if (!silent) pushToast('클라우드에 저장되었습니다', 'good');
      } catch {
        if (!silent) pushToast('클라우드 저장 실패 (로컬 저장됨)', 'crimson');
      } finally {
        setCloudSaving(false);
      }
    },
    [rpg, pushToast]
  );

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, async (user) => {
      setAuthUser(user);
      if (user) {
        try {
          const cloudSave = await loadPlayerFromCloud(user.uid);
          if (cloudSave) {
            rpg.applyCloudSave(cloudSave);
            if (cloudSave.hp <= 0) {
              setDeathState({ lostGold: 0 });
            }
            pushToast(`클라우드 저장을 불러왔습니다 (${user.displayName || '모험가'})`, 'good');
          } else {
            await savePlayerToCloud(user.uid, user.displayName, rpg.data);
            pushToast('새 계정이 클라우드에 연결되었습니다', 'good');
          }
        } catch {
          pushToast('클라우드 불러오기에 실패했습니다', 'crimson');
        }
      }
    });
    return () => unsub();
  }, [rpg, pushToast]);

  // Safe periodic cloud auto-save every 45s while signed in & actively playing
  useEffect(() => {
    if (!authUser || !started) return;
    const timer = window.setInterval(() => {
      void syncCloudSave(authUser, true);
    }, 45000);
    return () => window.clearInterval(timer);
  }, [authUser, started, syncCloudSave]);

  const handleGoogleLogin = async () => {
    setAuthBusy(true);
    try {
      await signInWithGoogle();
    } catch {
      pushToast('Google 로그인이 취소되었거나 차단되었습니다', 'crimson');
    } finally {
      setAuthBusy(false);
    }
  };

  const handleLogout = async () => {
    try {
      if (authUser) await syncCloudSave(authUser, true);
      await signOutAccount();
      pushToast('로그아웃되었습니다', 'info');
    } catch {
      pushToast('로그아웃 중 오류가 발생했습니다', 'crimson');
    }
  };

  const handleSaveAll = () => {
    rpg.saveToStorage();
    if (authUser) {
      void syncCloudSave(authUser, false);
    }
  };

  const handleRespawn = () => {
    setDeathState(null);
    rpgHandleRef.current?.respawn();
    rpg.saveToStorage();
    if (authUser) {
      void syncCloudSave(authUser, true);
    }
  };

  const handleSendChat = (e: React.FormEvent) => {
    e.preventDefault();
    const text = chatDraft.trim();
    if (!text) return;
    remoteClient.sendChat(text);
    setChatDraft('');
  };

  useEffect(() => {
    let mounted = true;
    loader
      .loadAll((loaded, total) => {
        if (mounted) setLoadProgress({ loaded, total });
      })
      .then(() => {
        if (!mounted) return;
        setLoadErrors(loader.errors);
        setReady(true);
      });
    return () => {
      mounted = false;
    };
  }, [loader]);

  // Global RPG hotkeys (active once adventure started, paused while typing in chat)
  useEffect(() => {
    if (!started) return;
    const onKey = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const typing =
        chatFocused ||
        target?.tagName === 'INPUT' ||
        target?.tagName === 'TEXTAREA';
      if (typing) {
        if (e.code === 'Escape') {
          setChatOpen(false);
          (target as HTMLElement | null)?.blur?.();
        }
        return;
      }
      if (deathState) return;
      if (activeNpc || activeFacility || fishingNode) {
        if (e.code === 'Escape') {
          setActiveNpc(null);
          setActiveFacility(null);
          setFishingNode(null);
          rpgHandleRef.current?.cancelFishing();
        }
        return;
      }
      if (e.code === 'Enter') {
        e.preventDefault();
        setChatOpen(true);
      } else if (e.code === 'Escape') {
        setOpenMenu(null);
        setChatOpen(false);
      } else if (e.code === 'KeyI') setOpenMenu((m) => (m === 'inventory' ? null : 'inventory'));
      else if (e.code === 'KeyM') setOpenMenu((m) => (m === 'worldmap' ? null : 'worldmap'));
      else if (e.code === 'KeyK') setOpenMenu((m) => (m === 'quests' ? null : 'quests'));
      else if (e.code === 'KeyC') setOpenMenu((m) => (m === 'character' ? null : 'character'));
      else if (e.code === 'KeyB') setOpenMenu((m) => (m === 'crafting' ? null : 'crafting'));
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [started, activeNpc, activeFacility, fishingNode, chatFocused, deathState]);

  const handleToggleMute = () => setMuted(sound.toggleMute());

  const { derived } = rpg.getTotalStats();
  const trackedQuest = rpg.data.trackedQuestId ? QUESTS[rpg.data.trackedQuestId] : null;
  const trackedProg = rpg.data.trackedQuestId ? rpg.data.quests[rpg.data.trackedQuestId] : null;
  const rpgPaused =
    !started ||
    chatFocused ||
    Boolean(deathState || openMenu || activeNpc || activeFacility || fishingNode);

  const potionCount = rpg.data.inventory
    .filter((i) => i.itemId === 'crimson_flask' || i.itemId === 'greater_blood_potion' || i.itemId === 'grilled_trout')
    .reduce((sum, i) => sum + i.qty, 0);

  const TodIcon =
    rpg.timeOfDay === 'dawn'
      ? Sunrise
      : rpg.timeOfDay === 'day'
      ? Sun
      : rpg.timeOfDay === 'dusk'
      ? Sunset
      : Moon;

  return (
    <div className="relative h-[100dvh] w-screen bg-[#07080c] text-[#ebeef5] overflow-hidden select-none">
      {!ready ? (
        /* Cinematic loading screen */
        <div className="h-full w-full flex flex-col items-center justify-center gap-6 bg-[#07080c]">
          <div className="flex flex-col items-center gap-2">
            <h1 className="font-[var(--font-display)] text-4xl tracking-[0.26em] text-[#e7d4a8]">
              ECLIPSE
            </h1>
            <div className="eclipse-divider w-48" />
            <span className="text-[11px] tracking-[0.34em] text-slate-400 uppercase mt-1">
              The Nameless
            </span>
          </div>
          <div className="w-60 h-[3px] bg-[#1a1c26] overflow-hidden">
            <div
              className="h-full bg-gradient-to-r from-[#7f1d1d] via-[#dc2626] to-[#c9a96e] transition-[width] duration-150"
              style={{
                width: `${Math.round((loadProgress.loaded / Math.max(1, loadProgress.total)) * 100)}%`,
              }}
            />
          </div>
          <div className="text-[11px] font-mono tabular-nums text-slate-500">
            세계 불러오는 중 · {loadProgress.loaded} / {loadProgress.total}
          </div>
        </div>
      ) : loadErrors.length > 0 ? (
        <div className="h-full flex flex-col items-center justify-center p-8 text-center gap-3">
          <h2 className="text-lg font-semibold text-red-400">리소스를 불러오지 못했습니다</h2>
          <p className="text-xs font-mono text-slate-400 max-w-lg">{loadErrors.slice(0, 5).join(', ')}</p>
        </div>
      ) : (
        <div className="relative h-full w-full">
          {/* Full-bleed live pixel-art open world canvas */}
          <RpgWorldCanvas
            rpg={rpg}
            loader={loader}
            sound={sound}
            paused={rpgPaused}
            titleMode={!started}
            displayName={displayName}
            remoteClient={remoteClient}
            minimapCanvasRef={minimapRef}
            onInteractPrompt={setInteractTarget}
            onOpenNpc={(npc) => {
              rpg.markNpcTalked(npc.id);
              setActiveNpc(npc);
            }}
            onOpenFacility={(fac) => setActiveFacility(fac)}
            onOpenWaygate={() => setOpenMenu('worldmap')}
            onStartFishing={(node) => setFishingNode(node)}
            onGatherProgress={setGatherInfo}
            onZoneChange={setZoneName}
            onBossBanner={setBossBanner}
            onPlayerDeath={(lostGold) => {
              setActiveNpc(null);
              setActiveFacility(null);
              setFishingNode(null);
              setOpenMenu(null);
              setDeathState({ lostGold });
              if (authUser) void syncCloudSave(authUser, true);
            }}
            onHudTick={() => setRpgVersion((v) => v + 1)}
            onReadyHandle={(h) => {
              rpgHandleRef.current = h;
            }}
          />

          {/* Airy live-world Title Overlay */}
          {!started && (
            <div className="absolute inset-0 flex flex-col items-center justify-center z-30 bg-gradient-to-b from-[#07080c]/45 via-transparent to-[#07080c]/75">
              <div className="flex flex-col items-center gap-4 sm:gap-6 px-6">
                <div className="flex flex-col items-center gap-2">
                  <span className="text-[10px] font-mono tracking-[0.34em] sm:tracking-[0.44em] text-white/60 uppercase">
                    Open-World Pixel RPG
                  </span>
                  <h1 className="font-[var(--font-display)] text-4xl sm:text-7xl font-semibold tracking-[0.18em] sm:tracking-[0.26em] text-white drop-shadow-[0_10px_40px_rgba(0,0,0,0.85)]">
                    ECLIPSE
                  </h1>
                  <div className="w-32 sm:w-40 h-[1px] bg-gradient-to-r from-transparent via-white/40 to-transparent my-1" />
                  <p className="font-[var(--font-display)] text-[11px] sm:text-xs tracking-[0.32em] sm:tracking-[0.42em] text-white/70 uppercase">
                    The Nameless
                  </p>
                </div>

                <div className="flex flex-col items-center gap-3 mt-2">
                  <div className="flex items-center gap-3">
                    <button
                      onClick={() => {
                        sound.unlock();
                        setStarted(true);
                      }}
                      className="px-10 py-3 rounded-full bg-white/92 hover:bg-white text-[#0b0d14] text-xs font-semibold tracking-[0.18em] shadow-[0_10px_30px_rgba(0,0,0,0.45)] transition-all cursor-pointer"
                    >
                      모험 시작
                    </button>
                    <button
                      onClick={handleToggleMute}
                      aria-label={muted ? '소리 켜기' : '음소거'}
                      className="w-10 h-10 rounded-full bg-black/45 hover:bg-black/65 border border-white/15 backdrop-blur-md text-white/80 hover:text-white flex items-center justify-center cursor-pointer transition-colors"
                    >
                      {muted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
                    </button>
                  </div>

                  {authUser ? (
                    <div className="flex items-center gap-2.5 px-4 py-1.5 rounded-full bg-black/50 backdrop-blur-md border border-white/15 text-[11px] text-white/90">
                      <Cloud className="w-3.5 h-3.5 text-emerald-300" />
                      <span className="max-w-[160px] truncate">{authUser.displayName || authUser.email}</span>
                      <button
                        onClick={handleLogout}
                        className="text-white/55 hover:text-white transition-colors cursor-pointer ml-1"
                        title="로그아웃"
                      >
                        <LogOut className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  ) : (
                    <button
                      onClick={handleGoogleLogin}
                      disabled={authBusy}
                      className="flex items-center gap-2 px-5 py-2 rounded-full bg-black/50 hover:bg-black/70 border border-white/18 backdrop-blur-md text-[11px] text-white/90 hover:text-white transition-colors cursor-pointer disabled:opacity-50"
                    >
                      <LogIn className="w-3.5 h-3.5 text-sky-300" />
                      <span>{authBusy ? '로그인 중...' : 'Google 로그인 · 클라우드 저장'}</span>
                    </button>
                  )}
                </div>

                <div className="mt-2 flex items-center gap-2 text-[11px] text-white/65">
                  <span className={`w-1.5 h-1.5 rounded-full ${wsConnected ? 'bg-emerald-400' : 'bg-amber-400'}`} />
                  <span>
                    {wsConnected
                      ? onlineCount > 0
                        ? `공유 오픈월드 접속 중 · ${onlineCount}명`
                        : '공유 오픈월드 대기 중 · 접속 0명'
                      : '오픈월드 서버 연결 중...'}
                  </span>
                </div>

                <p className="mt-2 text-[11px] text-white/50 tracking-wide text-center drop-shadow">
                  아르덴 · 엘드리온 은빛 숲 · 프로스트하임 설원 · 화산 황무지
                </p>
              </div>
            </div>
          )}

          {/* Sleek Frameless In-Game HUD */}
          {started && (
            <>
              {/* Top-left Frameless Vitals */}
              <div
                style={
                  isMobile
                    ? {
                        top: 'max(0.75rem, env(safe-area-inset-top))',
                        left: 'max(0.75rem, env(safe-area-inset-left))',
                      }
                    : undefined
                }
                className="absolute top-5 left-5 flex items-center gap-2 sm:gap-3.5 pointer-events-none z-10"
              >
                <div className="w-8 h-8 sm:w-10 sm:h-10 rounded-full bg-[#0a0c12]/72 backdrop-blur-md border border-white/15 flex flex-col items-center justify-center shadow-lg">
                  <span className="text-[6px] sm:text-[7px] font-mono text-white/50 leading-none">LV</span>
                  <span className="text-xs sm:text-sm font-semibold font-mono text-white leading-tight tabular-nums">
                    {rpg.data.level}
                  </span>
                </div>

                <div className="w-32 sm:w-52 flex flex-col gap-1 sm:gap-1.5 drop-shadow-[0_2px_6px_rgba(0,0,0,0.9)]">
                  <div className="flex items-center justify-between text-[10px] sm:text-[11px] leading-none">
                    <span className="font-medium tracking-wider text-white/90 text-[9px] sm:text-[10px] truncate max-w-[74px] sm:max-w-[120px]">
                      {displayName}
                    </span>
                    <span className="flex items-center gap-0.5 sm:gap-1 font-mono tabular-nums text-amber-200/90 text-[10px] sm:text-[11px]">
                      <Coins className="w-2.5 h-2.5 sm:w-3 sm:h-3 text-amber-300/80" />
                      {rpg.data.gold.toLocaleString()}
                    </span>
                  </div>
                  <VitalBar
                    cur={Math.round(rpg.data.hp)}
                    max={derived.maxHp}
                    color="linear-gradient(90deg, #be123c 0%, #f43f5e 100%)"
                    height="h-[5px] sm:h-[6px]"
                  />
                  <VitalBar
                    cur={Math.round(rpg.data.mp)}
                    max={derived.maxMp}
                    color="linear-gradient(90deg, #1d4ed8 0%, #60a5fa 100%)"
                    height="h-[3px] sm:h-[4px]"
                  />
                  <VitalBar
                    cur={Math.round(rpg.data.stamina)}
                    max={derived.maxStamina}
                    color="rgba(241, 245, 249, 0.78)"
                    height="h-[2px]"
                  />
                  <div className="flex items-center gap-1.5 sm:gap-2 text-[9px] sm:text-[10px] font-mono text-white/60 pt-0.5">
                    <TodIcon className="w-2.5 h-2.5 sm:w-3 sm:h-3 text-white/65" />
                    <span>{TOD_LABEL[rpg.timeOfDay]} {rpg.formattedClock}</span>
                    <span className="hidden sm:inline">·</span>
                    <span className="hidden sm:inline">D{rpg.data.day}</span>
                  </div>
                </div>
              </div>

              {/* Mobile Compact Top Utility Toggle (prevents collision with virtual joystick/buttons) */}
              {isMobile && (
                <div
                  style={{ top: 'max(0.75rem, env(safe-area-inset-top))' }}
                  className="absolute left-1/2 -translate-x-1/2 z-20 flex flex-col items-center gap-2"
                >
                  <div className="flex items-center gap-1.5">
                    <button
                      onClick={() => setMobileMenuOpen((v) => !v)}
                      aria-label="메뉴 열기"
                      className={`h-8 px-3 rounded-full backdrop-blur-md border text-[11px] font-medium flex items-center gap-1.5 shadow-lg ${
                        mobileMenuOpen
                          ? 'bg-white/92 text-[#0c0e14] border-white'
                          : 'bg-[#0c0e14]/72 text-white/90 border-white/18'
                      }`}
                    >
                      {mobileMenuOpen ? <X className="w-3.5 h-3.5" /> : <Menu className="w-3.5 h-3.5" />}
                      <span>메뉴</span>
                    </button>
                    <button
                      onClick={() => {
                        setMobileMenuOpen(false);
                        setChatOpen((o) => !o);
                      }}
                      aria-label="전체 채팅"
                      className={`w-8 h-8 rounded-full backdrop-blur-md border flex items-center justify-center shadow-lg ${
                        chatOpen
                          ? 'bg-sky-400/90 text-[#0c0e14] border-sky-200'
                          : 'bg-[#0c0e14]/72 text-white/85 border-white/18'
                      }`}
                    >
                      <MessageSquare className="w-3.5 h-3.5" />
                    </button>
                  </div>

                  {mobileMenuOpen && (
                    <div className="grid grid-cols-4 gap-1.5 p-2 rounded-2xl bg-[#090b11]/90 backdrop-blur-md border border-white/15 shadow-2xl w-[min(272px,calc(100vw-2rem))]">
                      {QUICK_MENUS.map((m) => {
                        const Icon = m.icon;
                        return (
                          <button
                            key={m.id}
                            onClick={() => {
                              setMobileMenuOpen(false);
                              setOpenMenu(m.id);
                            }}
                            className="flex flex-col items-center justify-center gap-1 py-2 px-1 rounded-xl bg-white/5 active:bg-white/15 text-white/85 text-[10px]"
                          >
                            <Icon className="w-4 h-4" />
                            <span>{m.label}</span>
                          </button>
                        );
                      })}
                      <button
                        onClick={() => {
                          handleSaveAll();
                          setMobileMenuOpen(false);
                        }}
                        className="flex flex-col items-center justify-center gap-1 py-2 px-1 rounded-xl bg-white/5 active:bg-white/15 text-amber-200 text-[10px]"
                      >
                        <Save className="w-4 h-4" />
                        <span>저장</span>
                      </button>
                      <button
                        onClick={() => {
                          setMobileMenuOpen(false);
                          if (authUser) void handleLogout();
                          else void handleGoogleLogin();
                        }}
                        className="flex flex-col items-center justify-center gap-1 py-2 px-1 rounded-xl bg-white/5 active:bg-white/15 text-sky-200 text-[10px]"
                      >
                        {authUser ? <LogOut className="w-4 h-4 text-emerald-300" /> : <LogIn className="w-4 h-4" />}
                        <span>{authUser ? '로그아웃' : '로그인'}</span>
                      </button>
                      <button
                        onClick={handleToggleMute}
                        className="flex flex-col items-center justify-center gap-1 py-2 px-1 rounded-xl bg-white/5 active:bg-white/15 text-white/80 text-[10px]"
                      >
                        {muted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
                        <span>{muted ? '음소거' : '소리'}</span>
                      </button>
                      <button
                        onClick={toggleTouchControls}
                        className="flex flex-col items-center justify-center gap-1 py-2 px-1 rounded-xl bg-white/5 active:bg-white/15 text-emerald-200 text-[10px]"
                      >
                        <Gamepad2 className="w-4 h-4" />
                        <span>키보드모드</span>
                      </button>
                    </div>
                  )}
                </div>
              )}

              {/* Top-center Boss Health Banner */}
              {bossBanner && !rpgPaused && (
                <div className={`absolute ${isMobile ? 'top-16' : 'top-6'} left-1/2 -translate-x-1/2 w-[min(420px,62vw)] pointer-events-none z-10 flex flex-col items-center gap-1`}>
                  <span className="font-[var(--font-display)] text-xs sm:text-sm tracking-[0.16em] text-white drop-shadow-[0_2px_10px_rgba(0,0,0,0.95)] truncate max-w-full">
                    {bossBanner.name}
                  </span>
                  <div className="w-full h-[5px] sm:h-[6px] rounded-full bg-black/55 backdrop-blur-sm border border-white/15 overflow-hidden shadow-lg">
                    <div
                      className="h-full transition-[width] duration-100 rounded-full"
                      style={{
                        width: `${Math.max(0, Math.min(100, (bossBanner.hp / Math.max(1, bossBanner.maxHp)) * 100))}%`,
                        background: 'linear-gradient(90deg, #991b1b 0%, #ef4444 65%, #fbbf24 100%)',
                      }}
                    />
                  </div>
                  <span className="text-[9px] sm:text-[10px] font-mono tabular-nums text-white/75 drop-shadow">
                    {Math.max(0, Math.round(bossBanner.hp))} / {bossBanner.maxHp}
                  </span>
                </div>
              )}

              {/* Top-right Circular Radar Minimap + Quiet Floating Zone Name */}
              <div
                style={
                  isMobile
                    ? {
                        top: 'max(0.75rem, env(safe-area-inset-top))',
                        right: 'max(0.75rem, env(safe-area-inset-right))',
                      }
                    : undefined
                }
                className="absolute top-5 right-5 flex flex-col items-end gap-1.5 sm:gap-2 pointer-events-none z-10"
              >
                <div className="flex flex-col items-center gap-1 sm:gap-1.5 pointer-events-auto">
                  <div
                    className={`${
                      isMobile && !isTablet ? 'w-[74px] h-[74px]' : isTablet ? 'w-[100px] h-[100px]' : 'w-[116px] h-[116px]'
                    } rounded-full overflow-hidden border border-white/20 shadow-[0_8px_28px_rgba(0,0,0,0.55)] bg-[#0c0f15]`}
                  >
                    <canvas
                      ref={minimapRef}
                      width={116}
                      height={116}
                      className="w-full h-full block cursor-pointer"
                      onClick={() => setOpenMenu('worldmap')}
                      title="월드맵 열기 (M)"
                    />
                  </div>
                  <div className="flex items-center gap-1 text-[9px] sm:text-[11px] font-medium text-white/88 drop-shadow-[0_2px_6px_rgba(0,0,0,0.95)]">
                    <Compass className="w-2.5 h-2.5 sm:w-3 sm:h-3 text-white/60 shrink-0" />
                    <span className="truncate max-w-[84px] sm:max-w-[132px]">{zoneName}</span>
                  </div>
                  <div className="flex items-center gap-1 px-2 py-0.5 rounded-full bg-black/48 backdrop-blur-md border border-white/12 text-[9px] sm:text-[10px] font-mono text-white/80">
                    <span className={`w-1.5 h-1.5 rounded-full ${wsConnected ? 'bg-emerald-400' : 'bg-amber-400'}`} />
                    <Users className="w-2.5 h-2.5 sm:w-3 sm:h-3 text-sky-300/90" />
                    <span>{onlineCount}명</span>
                  </div>
                </div>

                {(!isMobile || isTablet) && trackedQuest && trackedProg && (
                  <div className="w-52 px-3 py-2 rounded-xl bg-black/42 backdrop-blur-md border border-white/10 text-[11px] shadow-lg">
                    <div className="flex items-center gap-1.5 mb-1">
                      <span
                        className="font-mono text-[9px] font-semibold"
                        style={{ color: QUEST_TYPE_COLOR[trackedQuest.type] }}
                      >
                        {QUEST_TYPE_LABEL[trackedQuest.type]}
                      </span>
                      <span className="text-white/92 font-medium truncate">{trackedQuest.title}</span>
                    </div>
                    <div className="space-y-0.5 text-white/68 font-mono tabular-nums text-[10px]">
                      {trackedQuest.objectives.map((o) => (
                        <div key={o.id} className="flex justify-between gap-2">
                          <span className="truncate">{o.label}</span>
                          <span className="shrink-0 text-amber-200/90">
                            {Math.min(trackedProg.counts[o.id] ?? 0, o.required)}/{o.required}
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>

              {/* Minimal Floating Toasts */}
              <div className="absolute top-24 left-1/2 -translate-x-1/2 flex flex-col items-center gap-1.5 pointer-events-none z-20">
                {toasts.map((t) => (
                  <div
                    key={t.id}
                    className={`px-4 py-1.5 rounded-full bg-[#0c0e14]/82 backdrop-blur-md border border-white/12 text-xs font-medium shadow-lg ${
                      t.tone === 'gold'
                        ? 'text-amber-200'
                        : t.tone === 'crimson'
                        ? 'text-rose-200'
                        : t.tone === 'good'
                        ? 'text-emerald-200'
                        : 'text-white/90'
                    }`}
                  >
                    {t.text}
                  </div>
                ))}
              </div>

              {/* Gathering Progress */}
              {gatherInfo && (
                <div className="absolute bottom-24 left-1/2 -translate-x-1/2 w-56 px-4 py-2.5 rounded-xl bg-[#0c0e14]/80 backdrop-blur-md border border-white/12 text-xs z-10 shadow-lg">
                  <div className="text-white/90 mb-1.5 text-center text-[11px]">{gatherInfo.label}</div>
                  <div className="h-1 rounded-full bg-white/10 overflow-hidden">
                    <div
                      className="h-full bg-amber-300 rounded-full"
                      style={{ width: `${Math.round(gatherInfo.progress * 100)}%` }}
                    />
                  </div>
                </div>
              )}

              {/* Context Interact Prompt (Desktop only — mobile uses thumb Interact button) */}
              {!isMobile && interactTarget && !rpgPaused && !gatherInfo && (
                <button
                  onClick={() => rpgHandleRef.current?.interact()}
                  className="absolute bottom-24 left-1/2 -translate-x-1/2 px-4 py-2 rounded-full bg-[#0c0e14]/82 hover:bg-[#161923]/92 backdrop-blur-md border border-white/18 text-xs font-medium text-white flex items-center gap-2 cursor-pointer z-10 shadow-xl transition-colors"
                >
                  <span className="w-5 h-5 rounded-full bg-white/15 text-white font-mono text-[10px] flex items-center justify-center">
                    E
                  </span>
                  <span>{interactTarget.label.replace(/^\[E\]\s*/, '')}</span>
                </button>
              )}

              {/* Multi-touch Phone & Tablet Virtual Joystick & Action Pad */}
              {isMobile && !rpgPaused && !deathState && (
                <MobileControls
                  mp={rpg.data.mp}
                  potionCount={potionCount}
                  interactTarget={interactTarget}
                  tablet={isTablet}
                  onUnlockAudio={() => sound.unlock()}
                  onMove={(dx, dy) => rpgHandleRef.current?.setVirtualMove(dx, dy)}
                  onAttack={() => rpgHandleRef.current?.attack()}
                  onBlockChange={(active) => rpgHandleRef.current?.setBlocking(active)}
                  onDodge={() => rpgHandleRef.current?.dodge()}
                  onSkill={() => rpgHandleRef.current?.castSkill()}
                  onPotion={() => rpgHandleRef.current?.useQuickPotion()}
                  onInteract={() => rpgHandleRef.current?.interact()}
                />
              )}

              {/* Bottom-center Minimal Floating Action Bar (Desktop only) */}
              {!isMobile && (
                <div className="absolute bottom-5 left-1/2 -translate-x-1/2 flex items-center gap-1.5 px-2.5 py-2 rounded-2xl bg-[#0c0e14]/65 backdrop-blur-md border border-white/10 shadow-xl z-10">
                  <ActionSlot keycap="LMB" label="공격" icon={Sword} />
                  <ActionSlot keycap="RMB" label="방어" icon={Shield} />
                  <ActionSlot
                    keycap="Q"
                    label="암흑파"
                    icon={Sparkles}
                    highlight={rpg.data.mp >= 24}
                    onClick={() => rpgHandleRef.current?.castSkill()}
                  />
                  <ActionSlot keycap="SPC" label="회피" icon={Wind} />
                  <ActionSlot
                    keycap="1"
                    label={`물약 ${potionCount}`}
                    icon={Flame}
                    highlight={potionCount > 0}
                    onClick={() => rpgHandleRef.current?.useQuickPotion()}
                  />
                </div>
              )}

              {/* Bottom-right Whisper-Clean Utility Dock (Desktop only) */}
              {!isMobile && (
                <div className="absolute bottom-5 right-5 flex items-center gap-0.5 px-1.5 py-1.5 rounded-2xl bg-[#0c0e14]/65 backdrop-blur-md border border-white/10 shadow-xl z-10">
                  {QUICK_MENUS.map((m) => {
                    const Icon = m.icon;
                    const active = openMenu === m.id;
                    return (
                      <button
                        key={m.id}
                        onClick={() => setOpenMenu(active ? null : m.id)}
                        title={m.keyHint ? `${m.label} (${m.keyHint})` : m.label}
                        aria-label={m.label}
                        className={`w-8 h-8 rounded-xl flex items-center justify-center transition-colors cursor-pointer ${
                          active
                            ? 'bg-white/90 text-[#0c0e14]'
                            : 'text-white/70 hover:text-white hover:bg-white/10'
                        }`}
                      >
                        <Icon className="w-4 h-4" />
                      </button>
                    );
                  })}
                  <div className="w-[1px] h-4 bg-white/12 mx-1" />
                  <button
                    onClick={() => setChatOpen((o) => !o)}
                    title="전체 채팅 (Enter)"
                    aria-label="전체 채팅"
                    className={`w-8 h-8 rounded-xl flex items-center justify-center transition-colors cursor-pointer ${
                      chatOpen
                        ? 'bg-sky-400/90 text-[#0c0e14]'
                        : 'text-white/70 hover:text-white hover:bg-white/10'
                    }`}
                  >
                    <MessageSquare className="w-4 h-4" />
                  </button>
                  <button
                    onClick={handleSaveAll}
                    title={authUser ? '로컬 + 클라우드 저장' : '로컬 저장'}
                    aria-label="게임 저장"
                    className="w-8 h-8 rounded-xl flex items-center justify-center text-white/70 hover:text-amber-200 hover:bg-white/10 transition-colors cursor-pointer"
                  >
                    {cloudSaving ? (
                      <Cloud className="w-4 h-4 text-emerald-300 animate-pulse" />
                    ) : (
                      <Save className="w-4 h-4" />
                    )}
                  </button>
                  <button
                    onClick={authUser ? handleLogout : handleGoogleLogin}
                    title={authUser ? `로그아웃 (${authUser.displayName || authUser.email})` : 'Google 로그인 · 클라우드 저장'}
                    aria-label={authUser ? '로그아웃' : 'Google 로그인'}
                    className="w-8 h-8 rounded-xl flex items-center justify-center text-white/70 hover:text-sky-200 hover:bg-white/10 transition-colors cursor-pointer"
                  >
                    {authUser ? <LogOut className="w-4 h-4 text-emerald-300" /> : <LogIn className="w-4 h-4" />}
                  </button>
                  <button
                    onClick={toggleTouchControls}
                    title="터치 패드 켜기 (태블릿/모바일)"
                    aria-label="터치 패드 켜기"
                    className="w-8 h-8 rounded-xl flex items-center justify-center text-white/70 hover:text-emerald-200 hover:bg-white/10 transition-colors cursor-pointer"
                  >
                    <Gamepad2 className="w-4 h-4" />
                  </button>
                  <button
                    onClick={handleToggleMute}
                    title={muted ? '소리 켜기' : '음소거'}
                    aria-label={muted ? '소리 켜기' : '음소거'}
                    className="w-8 h-8 rounded-xl flex items-center justify-center text-white/70 hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
                  >
                    {muted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
                  </button>
                </div>
              )}

              {/* Compact Live World Chat (Bottom-left on desktop, top-center above soft keyboard on mobile) */}
              <div
                className={
                  isMobile
                    ? 'absolute top-14 left-1/2 -translate-x-1/2 z-30 flex flex-col gap-2'
                    : 'absolute bottom-5 left-5 z-10 flex flex-col gap-2 max-w-[300px]'
                }
              >
                {chatOpen ? (
                  <div className="w-[min(290px,calc(100vw-2rem))] rounded-2xl bg-[#090b11]/88 backdrop-blur-md border border-white/15 shadow-2xl overflow-hidden flex flex-col">
                    <div className="flex items-center justify-between px-3 py-2 border-b border-white/10 text-[11px] text-white/80">
                      <div className="flex items-center gap-1.5">
                        <span className={`w-1.5 h-1.5 rounded-full ${wsConnected ? 'bg-emerald-400' : 'bg-amber-400'}`} />
                        <span className="font-medium">전체 월드 채팅</span>
                        <span className="text-white/45 font-mono text-[10px]">({onlineCount})</span>
                      </div>
                      <button
                        onClick={() => setChatOpen(false)}
                        className="text-white/45 hover:text-white cursor-pointer"
                        aria-label="채팅 닫기"
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    </div>
                    <div className="h-36 overflow-y-auto px-3 py-2 space-y-1.5 text-[11px] leading-snug">
                      {chatMessages.length === 0 ? (
                        <div className="text-white/35 text-[10px] py-4 text-center">
                          같은 월드의 모험가에게 첫 인사를 남겨보세요
                        </div>
                      ) : (
                        chatMessages.map((m) => (
                          <div key={m.id} className="break-words">
                            <span className="font-semibold text-sky-300/95 mr-1.5">{m.name}</span>
                            <span className="text-white/85">{m.text}</span>
                          </div>
                        ))
                      )}
                      <div ref={chatEndRef} />
                    </div>
                    <form onSubmit={handleSendChat} className="flex items-center gap-1.5 px-2.5 py-2 border-t border-white/10">
                      <input
                        type="text"
                        value={chatDraft}
                        onChange={(e) => setChatDraft(e.target.value.slice(0, 120))}
                        onFocus={() => setChatFocused(true)}
                        onBlur={() => setChatFocused(false)}
                        placeholder="메시지 입력..."
                        className="flex-1 bg-white/8 border border-white/10 rounded-lg px-2.5 py-1.5 text-[11px] text-white placeholder:text-white/35 focus:outline-none focus:border-sky-400/60"
                      />
                      <button
                        type="submit"
                        className="w-7 h-7 rounded-lg bg-sky-500/80 hover:bg-sky-400 text-[#07080c] flex items-center justify-center cursor-pointer transition-colors shrink-0"
                        aria-label="전송"
                      >
                        <Send className="w-3.5 h-3.5" />
                      </button>
                    </form>
                  </div>
                ) : (
                  !isMobile &&
                  chatMessages.length > 0 && (
                    <button
                      onClick={() => setChatOpen(true)}
                      className="text-left px-3 py-1.5 rounded-xl bg-black/42 hover:bg-black/60 backdrop-blur-md border border-white/10 text-[10px] text-white/75 max-w-[260px] truncate cursor-pointer transition-colors"
                    >
                      <span className="text-sky-300 font-semibold mr-1.5">
                        {chatMessages[chatMessages.length - 1].name}
                      </span>
                      {chatMessages[chatMessages.length - 1].text}
                    </button>
                  )
                )}
              </div>

              {/* Death & Respawn Overlay */}
              {deathState && (
                <div className="absolute inset-0 z-40 flex flex-col items-center justify-center bg-[#090407]/78 backdrop-blur-sm">
                  <div className="flex flex-col items-center gap-4 px-10 py-8 rounded-2xl bg-[#120b0f]/90 border border-rose-500/35 shadow-[0_20px_60px_rgba(0,0,0,0.85)]">
                    <div className="w-14 h-14 rounded-full bg-rose-950/80 border border-rose-500/40 flex items-center justify-center">
                      <Skull className="w-7 h-7 text-rose-400" />
                    </div>
                    <h2 className="font-[var(--font-display)] text-2xl tracking-[0.18em] text-rose-100">
                      당신은 쓰러졌습니다
                    </h2>
                    <p className="text-xs text-rose-200/75 text-center">
                      {deathState.lostGold > 0
                        ? `소지금의 10% (${deathState.lostGold.toLocaleString()} G)를 잃었습니다.`
                        : '잃은 골드가 없습니다.'}
                    </p>
                    <button
                      onClick={handleRespawn}
                      className="mt-2 px-8 py-2.5 rounded-full bg-rose-600 hover:bg-rose-500 text-white text-xs font-semibold tracking-[0.12em] shadow-lg transition-colors cursor-pointer"
                    >
                      아르덴 광장에서 부활
                    </button>
                  </div>
                </div>
              )}

              {/* Modals */}
              {activeNpc && (
                <DialogueModal
                  npc={activeNpc}
                  rpg={rpg}
                  onClose={() => setActiveNpc(null)}
                  onOpenFacility={(fac) => setActiveFacility(fac)}
                />
              )}

              {activeFacility && (
                <FacilityModal
                  facility={activeFacility}
                  rpg={rpg}
                  onClose={() => setActiveFacility(null)}
                />
              )}

              {fishingNode && (
                <FishingMinigame
                  node={fishingNode}
                  onResult={(ok) => {
                    rpgHandleRef.current?.completeFishing(ok, fishingNode);
                    setFishingNode(null);
                  }}
                  onCancel={() => {
                    rpgHandleRef.current?.cancelFishing();
                    setFishingNode(null);
                  }}
                />
              )}

              {openMenu && (
                <RpgMenuOverlay
                  tab={openMenu}
                  rpg={rpg}
                  loader={loader}
                  muted={muted}
                  onChangeTab={setOpenMenu}
                  onClose={() => setOpenMenu(null)}
                  onToggleMute={handleToggleMute}
                />
              )}
            </>
          )}
        </div>
      )}
    </div>
  );
}

function VitalBar({
  cur,
  max,
  color,
  height,
}: {
  cur: number;
  max: number;
  color: string;
  height: string;
}) {
  const pct = Math.max(0, Math.min(100, (cur / Math.max(1, max)) * 100));
  return (
    <div className={`w-full ${height} rounded-full bg-black/50 backdrop-blur-sm overflow-hidden`}>
      <div
        className="h-full rounded-full transition-[width] duration-150"
        style={{ width: `${pct}%`, background: color }}
      />
    </div>
  );
}

function ActionSlot({
  keycap,
  label,
  icon: Icon,
  highlight = false,
  onClick,
}: {
  keycap: string;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
  highlight?: boolean;
  onClick?: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`flex flex-col items-center justify-center w-12 h-12 rounded-xl transition-colors ${
        onClick ? 'cursor-pointer hover:bg-white/12' : 'cursor-default'
      } ${
        highlight
          ? 'bg-white/12 text-white'
          : 'text-white/60'
      }`}
    >
      <Icon className="w-4 h-4 mb-0.5" />
      <span className="text-[9px] leading-none whitespace-nowrap">{label}</span>
      <span className="text-[8px] font-mono text-white/40 mt-0.5 leading-none">{keycap}</span>
    </button>
  );
}
