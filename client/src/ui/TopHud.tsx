import {
  BookOpen,
  Coins,
  FastForward,
  Heart,
  LogOut,
  Maximize2,
  MessageSquare,
  Settings,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { getEarlyCallBonus } from '@zoo/shared';
import { audioManager } from '../engine/AudioManager';
import { wsClient } from '../net/WsClient';
import { useGameStore } from '../store/gameStore';

export function TopHud({ onToggleFullscreen }: { onToggleFullscreen: () => void }) {
  const you = useGameStore((s) => s.you);
  const isSolo = useGameStore((s) => s.isSolo);
  const phase = useGameStore((s) => s.phase);
  const wave = useGameStore((s) => s.wave);
  const prepLeft = useGameStore((s) => s.prepLeft);
  const speed = useGameStore((s) => s.speed);
  const gateHp = useGameStore((s) => s.gateHp);
  const maxGateHp = useGameStore((s) => s.maxGateHp);
  const players = useGameStore((s) => s.players);
  const sfxMuted = useGameStore((s) => s.sfxMuted);
  const sfxVolume = useGameStore((s) => s.sfxVolume);
  const setAudio = useGameStore((s) => s.setAudio);
  const toggleModal = useGameStore((s) => s.toggleModal);

  const me = players[you - 1];
  const ally = players[you === 1 ? 1 : 0];
  const earlyBonus = getEarlyCallBonus(Math.max(1, wave));

  const toggleMute = () => {
    const next = !sfxMuted;
    setAudio(sfxVolume, next);
    audioManager.setMuted(next);
  };

  return (
    <div className="fixed top-2 left-2 right-2 z-20 flex flex-wrap items-center justify-between gap-2 pointer-events-none">
      {/* Left: Gate HP & Wave Progress */}
      <div className="hud-glass pointer-events-auto flex items-center gap-3 rounded-xl px-3 py-1.5 text-xs">
        <div className="flex items-center gap-1.5 font-extrabold text-rose-400">
          <Heart className="w-4 h-4 fill-rose-500" />
          <span>
            {gateHp}/{maxGateHp}
          </span>
        </div>

        <div className="h-4 w-px bg-slate-600/70" />

        <div className="flex items-center gap-2">
          <span className="font-bold text-amber-300">Wave {wave}/20</span>
          {phase === 'prep' && (
            <>
              <span className="rounded bg-sky-500/20 px-1.5 py-0.5 text-[11px] font-bold text-sky-300">
                {Math.ceil(prepLeft)}s
              </span>
              <button
                onClick={() => {
                  wsClient.send({ type: 'ready_wave' });
                  audioManager.play('go.ogg', 0.65);
                }}
                className={`rounded-lg px-2.5 py-1 text-[11px] font-extrabold transition cursor-pointer ${
                  me?.readyWave
                    ? 'bg-emerald-700 text-emerald-100'
                    : 'bg-emerald-500 hover:bg-emerald-400 text-slate-950'
                }`}
              >
                {me?.readyWave
                  ? isSolo
                    ? 'Đang gọi...'
                    : `Sẵn sàng (${(me?.readyWave ? 1 : 0) + (ally?.readyWave ? 1 : 0)}/2)`
                  : `Gọi Sớm +${earlyBonus}G`}
              </button>
            </>
          )}
        </div>

        <div className="h-4 w-px bg-slate-600/70" />

        <button
          onClick={() => wsClient.send({ type: 'set_speed', speed: speed === 1 ? 2 : 1 })}
          className={`flex items-center gap-1 rounded-lg px-2 py-1 text-[11px] font-bold cursor-pointer ${
            speed === 2
              ? 'bg-amber-500 text-slate-950'
              : 'bg-slate-700 hover:bg-slate-600 text-slate-200'
          }`}
        >
          <FastForward className="w-3.5 h-3.5" />
          {speed}x
        </button>
      </div>

      {/* Center: Gold & Co-op Transfer */}
      <div className="hud-glass pointer-events-auto flex items-center gap-2 rounded-xl px-3 py-1.5 text-xs">
        <div className="flex items-center gap-1.5 font-extrabold text-yellow-300">
          <Coins className="w-4 h-4 text-yellow-400" />
          <span>{me?.gold ?? 0}G</span>
        </div>

        {!isSolo && (
          <>
            <div className="h-4 w-px bg-slate-600/70" />
            <div className="text-[11px] text-slate-300">
              Đồng đội:{' '}
              <span className="font-bold text-amber-200">{ally?.gold ?? 0}G</span>
            </div>
            <button
              onClick={() => wsClient.send({ type: 'send_gold', amount: 50 })}
              className="rounded-lg bg-amber-500/20 hover:bg-amber-500/40 border border-amber-400/50 px-2 py-0.5 text-[11px] font-bold text-amber-200 cursor-pointer"
              title="Chuyển 50G cho đồng đội (phím G)"
            >
              +50G [G]
            </button>
            <button
              onClick={() => wsClient.send({ type: 'send_gold', amount: 100 })}
              className="rounded-lg bg-amber-500/20 hover:bg-amber-500/40 border border-amber-400/50 px-2 py-0.5 text-[11px] font-bold text-amber-200 cursor-pointer"
              title="Chuyển 100G cho đồng đội"
            >
              +100G
            </button>
          </>
        )}
      </div>

      {/* Right: Utility icons */}
      <div className="hud-glass pointer-events-auto flex items-center gap-1 rounded-xl px-2 py-1 text-slate-200">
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
