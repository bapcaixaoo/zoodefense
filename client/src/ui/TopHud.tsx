import {
  BookOpen,
  Coins,
  FastForward,
  FlaskConical,
  Heart,
  LogOut,
  Maximize2,
  MessageSquare,
  Music,
  Settings,
  Shield,
  Volume2,
  VolumeX,
} from 'lucide-react';
import {
  getEarlyCallBonus,
  getGateRepairCost,
  getGateShieldCost,
  getTechUpgradeCost,
} from '@zoo/shared';
import { audioManager } from '../engine/AudioManager';
import { wsClient } from '../net/WsClient';
import { useGameStore } from '../store/gameStore';

export function TopHud({ onToggleFullscreen }: { onToggleFullscreen: () => void }) {
  const isSolo = useGameStore((s) => s.isSolo);
  const phase = useGameStore((s) => s.phase);
  const wave = useGameStore((s) => s.wave);
  const endlessMode = useGameStore((s) => s.endlessMode);
  const prepLeftSec = useGameStore((s) => s.prepLeftSec);
  const speed = useGameStore((s) => s.speed);
  const gateHp = useGameStore((s) => s.gateHp);
  const maxGateHp = useGameStore((s) => s.maxGateHp);
  const gateShields = useGameStore((s) => s.gateShields);
  const maxGateShields = useGameStore((s) => s.maxGateShields);
  const gateRepairCount = useGameStore((s) => s.gateRepairCount);
  const myGold = useGameStore((s) => s.myGold);
  const allyGold = useGameStore((s) => s.allyGold);
  const allySlot = useGameStore((s) => s.allySlot);
  const myReadyWave = useGameStore((s) => s.myReadyWave);
  const allyReadyWave = useGameStore((s) => s.allyReadyWave);
  const myTechPhys = useGameStore((s) => s.myTechPhys);
  const myTechMagic = useGameStore((s) => s.myTechMagic);
  const myTechMelee = useGameStore((s) => s.myTechMelee);
  const myTechUlt = useGameStore((s) => s.myTechUlt);
  const sfxMuted = useGameStore((s) => s.sfxMuted);
  const sfxVolume = useGameStore((s) => s.sfxVolume);
  const bgmMuted = useGameStore((s) => s.bgmMuted);
  const bgmVolume = useGameStore((s) => s.bgmVolume);
  const showTechPanel = useGameStore((s) => s.showTechPanel);
  const setAudio = useGameStore((s) => s.setAudio);
  const setBgm = useGameStore((s) => s.setBgm);
  const toggleModal = useGameStore((s) => s.toggleModal);

  const earlyBonus = getEarlyCallBonus(Math.max(1, wave));

  const canAffordTech = [myTechPhys, myTechMagic, myTechMelee, myTechUlt].some((lvl) => {
    const c = getTechUpgradeCost(lvl);
    return c !== null && myGold >= c;
  });
  const shieldCost = getGateShieldCost(gateShields);
  const canAffordGate =
    (gateHp < maxGateHp && myGold >= getGateRepairCost(gateRepairCount)) ||
    (shieldCost !== null && myGold >= shieldCost);
  const techNotify = canAffordTech || canAffordGate;

  const toggleMute = () => {
    const next = !sfxMuted;
    setAudio(sfxVolume, next);
    audioManager.setMuted(next);
  };

  const toggleBgm = () => {
    const next = !bgmMuted;
    setBgm(bgmVolume, next);
    audioManager.setBgmMuted(next);
  };

  return (
    <div className="fixed top-2 left-2 right-2 z-20 flex flex-wrap items-center justify-between gap-2 pointer-events-none">
      {/* Left: Gate HP + Shield pips + Wave + Speed */}
      <div className="hud-glass pointer-events-auto flex items-center gap-2.5 rounded-2xl px-3 py-1.5 text-xs">
        <div className="flex items-center gap-1.5 font-extrabold text-rose-400 tabular-nums">
          <Heart className="w-4 h-4 fill-rose-500" />
          <span>
            {gateHp}/{maxGateHp}
          </span>
        </div>

        <div className="flex items-center gap-0.5" title={`Khiên Cổng: ${gateShields}/${maxGateShields}`}>
          {Array.from({ length: maxGateShields }, (_, i) => (
            <Shield
              key={i}
              className={`w-3.5 h-3.5 ${
                i < gateShields ? 'text-sky-300 fill-sky-400/70' : 'text-slate-600'
              }`}
            />
          ))}
        </div>

        <div className="h-4 w-px bg-slate-600/70" />

        <div className="flex items-center gap-2">
          <span className="font-display font-extrabold text-sm text-amber-300 tabular-nums">
            {endlessMode ? `Vô Tận W${wave}` : `Wave ${wave}/20`}
          </span>
          {phase === 'prep' && (
            <>
              <span className="rounded-lg bg-sky-500/20 px-1.5 py-0.5 text-[11px] font-bold text-sky-300 tabular-nums">
                {prepLeftSec}s
              </span>
              <button
                onClick={() => {
                  wsClient.send({ type: 'ready_wave' });
                  audioManager.playSfx('wave_horn', 0.7);
                }}
                className={`btn-tactile rounded-xl px-2.5 py-1 text-[11px] font-extrabold cursor-pointer ${
                  myReadyWave
                    ? 'bg-emerald-700 text-emerald-100'
                    : 'bg-emerald-400 text-slate-950'
                }`}
              >
                {myReadyWave
                  ? isSolo
                    ? 'Đang gọi...'
                    : `Sẵn sàng (${(myReadyWave ? 1 : 0) + (allyReadyWave ? 1 : 0)}/2)`
                  : `Gọi +${earlyBonus}G [↵]`}
              </button>
            </>
          )}
        </div>

        <div className="h-4 w-px bg-slate-600/70" />

        <button
          onClick={() => wsClient.send({ type: 'set_speed', speed: speed === 1 ? 2 : 1 })}
          className={`btn-tactile flex items-center gap-1 rounded-xl px-2 py-1 text-[11px] font-extrabold cursor-pointer ${
            speed === 2
              ? 'bg-amber-400 text-slate-950'
              : 'bg-slate-700 text-slate-100'
          }`}
        >
          <FastForward className="w-3.5 h-3.5" />
          {speed}x
        </button>
      </div>

      {/* Center: Gold + Tech [T] + Co-op Transfer */}
      <div className="hud-glass pointer-events-auto flex items-center gap-2 rounded-2xl px-3 py-1.5 text-xs">
        <div className="flex items-center gap-1.5 font-display font-extrabold text-base text-yellow-300 tabular-nums">
          <Coins className="w-4 h-4 text-yellow-400" />
          <span>{myGold.toLocaleString()}G</span>
        </div>

        <button
          onClick={() => toggleModal('tech')}
          className={`btn-tactile relative flex items-center gap-1 rounded-xl px-2.5 py-1 text-[11px] font-extrabold cursor-pointer ${
            showTechPanel
              ? 'bg-emerald-400 text-slate-950'
              : 'bg-emerald-500/25 border border-emerald-400/60 text-emerald-100'
          }`}
          title="Phòng Nghiên Cứu Toàn Đội & Gia Cố Cổng (phím T)"
        >
          <FlaskConical className="w-3.5 h-3.5" />
          Nghiên Cứu [T]
          {techNotify && (
            <span className="notif-dot absolute -top-1 -right-1 w-2.5 h-2.5 rounded-full bg-amber-300 border border-slate-950" />
          )}
        </button>

        {!isSolo && (
          <>
            <div className="h-4 w-px bg-slate-600/70" />
            <span className="text-[11px] text-slate-300 tabular-nums">
              P{allySlot}: <b className="text-amber-200">{allyGold.toLocaleString()}G</b>
            </span>
            <button
              onClick={() => wsClient.send({ type: 'send_gold', amount: 50 })}
              className="btn-tactile rounded-lg bg-amber-500/25 border border-amber-400/60 px-2 py-0.5 text-[11px] font-bold text-amber-200 cursor-pointer"
              title="Chuyển 50G cho đồng đội (phím G)"
            >
              +50G [G]
            </button>
            <button
              onClick={() => wsClient.send({ type: 'send_gold', amount: 100 })}
              className="btn-tactile rounded-lg bg-amber-500/25 border border-amber-400/60 px-2 py-0.5 text-[11px] font-bold text-amber-200 cursor-pointer"
              title="Chuyển 100G cho đồng đội"
            >
              +100G
            </button>
          </>
        )}
      </div>

      {/* Right: Utility icons */}
      <div className="hud-glass pointer-events-auto flex items-center gap-1 rounded-2xl px-2 py-1 text-slate-200">
        <button
          onClick={toggleBgm}
          className={`p-1.5 rounded-lg hover:bg-slate-700 cursor-pointer ${
            bgmMuted ? 'text-slate-500' : 'text-amber-300'
          }`}
          title="Bật/Tắt nhạc nền BGM [M]"
        >
          <Music className="w-4 h-4" />
        </button>
        <button
          onClick={toggleMute}
          className="p-1.5 rounded-lg hover:bg-slate-700 cursor-pointer"
          title="Bật/Tắt SFX"
        >
          {sfxMuted ? <VolumeX className="w-4 h-4 text-rose-400" /> : <Volume2 className="w-4 h-4" />}
        </button>
        <button
          onClick={() => toggleModal('encyclopedia')}
          className="p-1.5 rounded-lg hover:bg-slate-700 cursor-pointer"
          title="Bách khoa Tháp / Quái / Synergy"
        >
          <BookOpen className="w-4 h-4 text-sky-300" />
        </button>
        <button
          onClick={() => toggleModal('chat')}
          className="p-1.5 rounded-lg hover:bg-slate-700 cursor-pointer"
          title="Emote & Chat nhanh"
        >
          <MessageSquare className="w-4 h-4 text-emerald-300" />
        </button>
        <button
          onClick={() => toggleModal('settings')}
          className="p-1.5 rounded-lg hover:bg-slate-700 cursor-pointer"
          title="Cài đặt Đồ họa & Âm thanh"
        >
          <Settings className="w-4 h-4 text-slate-300" />
        </button>
        <button
          onClick={onToggleFullscreen}
          className="p-1.5 rounded-lg hover:bg-slate-700 cursor-pointer"
          title="Toàn màn hình [F]"
        >
          <Maximize2 className="w-4 h-4" />
        </button>
        <button
          onClick={() => wsClient.disconnect()}
          className="p-1.5 rounded-lg hover:bg-rose-600/40 text-rose-300 cursor-pointer"
          title="Rời phòng"
        >
          <LogOut className="w-4 h-4" />
        </button>
      </div>
    </div>
  );
}
