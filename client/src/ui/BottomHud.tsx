import { useState } from 'react';
import { Flame, Sparkles } from 'lucide-react';
import { TOWER_DEFS, TOWER_ORDER, type PingKind, type TowerType, type UltKind } from '@zoo/shared';
import { useGameStore } from '../store/gameStore';

const PING_BTNS: Array<{ kind: PingKind; icon: string; label: string; color: string }> = [
  { kind: 'alert', icon: '/assets/emotes/emote_alert.png', label: 'Dồn hỏa lực', color: 'border-rose-400/60' },
  { kind: 'cash', icon: '/assets/emotes/emote_cash.png', label: 'Hỗ trợ Vàng', color: 'border-amber-400/60' },
  { kind: 'heart', icon: '/assets/emotes/emote_heart.png', label: 'Cận chiến/Hồi máu', color: 'border-emerald-400/60' },
  { kind: 'star', icon: '/assets/emotes/emote_star.png', label: 'Sẵn sàng Ult Đôi', color: 'border-purple-400/60' },
];

export function BottomHud() {
  const you = useGameStore((s) => s.you);
  const isSolo = useGameStore((s) => s.isSolo);
  const players = useGameStore((s) => s.players);
  const pendingBuildType = useGameStore((s) => s.pendingBuildType);
  const mode = useGameStore((s) => s.mode);
  const syncWin = useGameStore((s) => s.syncWin);
  const startBuildMode = useGameStore((s) => s.startBuildMode);
  const startUltMode = useGameStore((s) => s.startUltMode);
  const startPingMode = useGameStore((s) => s.startPingMode);
  const cancelMode = useGameStore((s) => s.cancelMode);

  const [hovered, setHovered] = useState<TowerType | null>(null);
  const me = players[you - 1];
  const gold = me?.gold ?? 0;

  const canSyncCarrot = !!syncWin && syncWin.ultKind !== 'carrot_rain' && (isSolo || you === 1);
  const canSyncUnicorn = !!syncWin && syncWin.ultKind !== 'unicorn_storm' && (isSolo || you === 2);

  const renderUltBtn = (kind: UltKind, cd: number, isSyncReady: boolean) => {
    const isCarrot = kind === 'carrot_rain';
    const ready = cd <= 0;
    return (
      <button
        key={kind}
        disabled={!ready}
        onClick={() => (mode === 'ult' ? cancelMode() : startUltMode(kind))}
        className={`relative flex flex-col items-center justify-center rounded-xl px-2.5 py-1.5 min-w-[92px] border text-[10px] font-extrabold transition cursor-pointer disabled:opacity-55 ${
          isSyncReady && ready
            ? 'sync-flash bg-amber-500 text-slate-950 border-yellow-200'
            : isCarrot
              ? 'bg-orange-500/25 hover:bg-orange-500/40 border-orange-400/70 text-orange-100'
              : 'bg-purple-500/25 hover:bg-purple-500/40 border-purple-400/70 text-purple-100'
        }`}
      >
        <div className="flex items-center gap-1">
          {isCarrot ? <Flame className="w-3.5 h-3.5" /> : <Sparkles className="w-3.5 h-3.5" />}
          <span>{isCarrot ? 'Mưa Cà Rốt' : 'Bão Kỳ Lân'}</span>
        </div>
        <span className="text-[9px] opacity-90 mt-0.5">
          {ready ? (isSyncReady ? 'SPACE: ĐẠI HỘI!' : '[SPACE] Sẵn sàng') : `Hồi ${Math.ceil(cd)}s`}
        </span>
      </button>
    );
  };

  const hovDef = hovered ? TOWER_DEFS[hovered] : null;

  return (
    <div className="fixed bottom-2 left-2 right-2 z-20 flex flex-col items-center gap-1.5 pointer-events-none">
      {/* Sync Window Banner */}
      {syncWin && (
        <div className="sync-flash pointer-events-auto rounded-full bg-amber-400 px-4 py-1 text-xs font-black text-slate-950 shadow-lg">
          SYNC WINDOW ({syncWin.timeLeft.toFixed(1)}s) — Bấm [SPACE] kích hoạt ĐẠI HỘI SỞ THÚ!
        </div>
      )}

      {/* Hover Tooltip */}
      {hovDef && (
        <div className="hud-glass pointer-events-none rounded-xl px-3 py-2 max-w-md text-[11px] text-slate-200">
          <div className="flex items-center justify-between gap-3">
            <span className="font-extrabold text-white">{hovDef.name}</span>
            <span className="rounded bg-slate-700 px-1.5 py-0.5 text-[10px] font-bold text-amber-300">
              {hovDef.categoryLabel} • {hovDef.cost}G
            </span>
          </div>
          <p className="text-slate-300 mt-0.5">{hovDef.summary}</p>
          <p className="text-sky-300 text-[10px] mt-0.5">Synergy: {hovDef.synergyHint}</p>
        </div>
      )}

      <div className="flex flex-wrap items-end justify-center gap-2 pointer-events-auto">
        {/* 8 Tower Build Cards */}
        <div className="hud-glass flex items-center gap-1.5 rounded-2xl p-1.5">
          {TOWER_ORDER.map((type) => {
            const def = TOWER_DEFS[type];
            const selected = mode === 'build' && pendingBuildType === type;
            const afford = gold >= def.cost;
            return (
              <button
                key={type}
                onMouseEnter={() => setHovered(type)}
                onMouseLeave={() => setHovered(null)}
                onClick={() => (selected ? cancelMode() : startBuildMode(type))}
                className={`flex flex-col items-center rounded-xl px-2 py-1 min-w-[66px] border transition cursor-pointer ${
                  selected
                    ? 'bg-sky-500/35 border-sky-300 scale-105'
                    : afford
                      ? 'bg-slate-800/80 hover:bg-slate-700 border-slate-600/80'
                      : 'bg-slate-900/60 border-slate-700/60 opacity-55'
                }`}
              >
                <span
                  className="w-2.5 h-2.5 rounded-full mb-0.5"
                  style={{ backgroundColor: def.iconColor }}
                />
                <span className="text-[10px] font-bold text-white leading-tight whitespace-nowrap">
                  {def.shortName}
                </span>
                <span className="text-[10px] font-extrabold text-yellow-300">{def.cost}G</span>
              </button>
            );
          })}
        </div>

        {/* Ultimate Buttons */}
        <div className="hud-glass flex items-center gap-1.5 rounded-2xl p-1.5">
          {(isSolo || you === 1) && renderUltBtn('carrot_rain', me?.ultCd1 ?? 0, canSyncCarrot)}
          {(isSolo || you === 2) &&
            renderUltBtn('unicorn_storm', isSolo ? (me?.ultCd2 ?? 0) : (me?.ultCd1 ?? 0), canSyncUnicorn)}
        </div>

        {/* 4 Ping 3D Buttons */}
        <div className="hud-glass flex items-center gap-1 rounded-2xl p-1.5">
          {PING_BTNS.map((p) => (
            <button
              key={p.kind}
              onClick={() => startPingMode(p.kind)}
              title={`Ping 3D: ${p.label} (hoặc Alt+Click bản đồ)`}
              className={`p-1 rounded-lg border bg-slate-800/80 hover:bg-slate-700 cursor-pointer ${p.color}`}
            >
              <img src={p.icon} alt={p.label} className="w-5 h-5" />
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}
