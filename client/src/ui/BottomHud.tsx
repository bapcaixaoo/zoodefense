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

const CAT_STRIPE: Record<string, string> = {
  phys: 'bg-orange-400',
  magic: 'bg-purple-400',
  melee: 'bg-emerald-400',
  support: 'bg-amber-300',
};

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
        className={`btn-tactile relative flex flex-col items-center justify-center rounded-xl px-2.5 py-1.5 min-w-[94px] border text-[10px] font-extrabold cursor-pointer disabled:opacity-55 ${
          isSyncReady && ready
            ? 'sync-flash bg-amber-400 text-slate-950 border-yellow-100'
            : isCarrot
              ? 'bg-orange-500/30 border-orange-400/80 text-orange-100'
              : 'bg-purple-500/30 border-purple-400/80 text-purple-100'
        }`}
      >
        <div className="flex items-center gap-1">
          {isCarrot ? <Flame className="w-3.5 h-3.5" /> : <Sparkles className="w-3.5 h-3.5" />}
          <span>{isCarrot ? 'Mưa Cà Rốt' : 'Bão Kỳ Lân'}</span>
        </div>
        <span className="text-[9px] opacity-95 mt-0.5 tabular-nums">
          {ready ? (isSyncReady ? 'SPACE: ĐẠI HỘI!' : '[SPACE] Sẵn sàng') : `Hồi ${Math.ceil(cd)}s`}
        </span>
      </button>
    );
  };

  const hovDef = hovered ? TOWER_DEFS[hovered] : null;

  return (
    <div className="fixed bottom-2 left-2 right-2 z-20 flex flex-col items-center gap-1.5 pointer-events-none">
      {syncWin && (
        <div className="sync-flash pointer-events-auto rounded-full bg-amber-400 px-4 py-1 text-xs font-black text-slate-950 shadow-lg tabular-nums">
          SYNC WINDOW ({syncWin.timeLeft.toFixed(1)}s) — Nhấn [SPACE] kích hoạt ĐẠI HỘI SỞ THÚ!
        </div>
      )}

      {hovDef && (
        <div className="hud-glass pointer-events-none rounded-xl px-3.5 py-2 max-w-md text-[11px] text-slate-200">
          <div className="flex items-center justify-between gap-3">
            <span className="font-display font-extrabold text-sm text-white">{hovDef.name}</span>
            <span className="rounded-lg bg-slate-800 px-2 py-0.5 text-[10px] font-bold text-amber-300 tabular-nums">
              {hovDef.categoryLabel} • {hovDef.cost}G
            </span>
          </div>
          <p className="text-slate-200 mt-0.5">{hovDef.summary}</p>
          <p className="text-sky-300 text-[10px] mt-0.5">Synergy: {hovDef.synergyHint}</p>
        </div>
      )}

      <div className="flex flex-wrap items-end justify-center gap-2 pointer-events-auto">
        {/* 8 Tower Cards with bold [1]..[8] Laptop Hotkeys */}
        <div className="hud-glass flex items-center gap-1.5 rounded-2xl p-1.5">
          {TOWER_ORDER.map((type, idx) => {
            const def = TOWER_DEFS[type];
            const selected = mode === 'build' && pendingBuildType === type;
            const afford = gold >= def.cost;
            return (
              <button
                key={type}
                onMouseEnter={() => setHovered(type)}
                onMouseLeave={() => setHovered(null)}
                onClick={() => (selected ? cancelMode() : startBuildMode(type))}
                className={`btn-tactile relative flex flex-col items-center rounded-xl px-2 py-1.5 min-w-[72px] border overflow-hidden cursor-pointer ${
                  selected
                    ? 'bg-sky-500/40 border-sky-200 -translate-y-0.5 ring-2 ring-sky-300/70'
                    : afford
                      ? 'bg-slate-800/90 border-slate-500/70'
                      : 'bg-slate-900/70 border-slate-700/60 opacity-55'
                }`}
              >
                {/* Top category stripe */}
                <div className={`absolute top-0 left-0 right-0 h-1 ${CAT_STRIPE[def.category]}`} />
                {/* Big hotkey badge */}
                <span className="absolute top-1 left-1 rounded bg-slate-950/90 border border-slate-500/70 px-1 text-[9px] font-black text-amber-300 leading-tight">
                  {idx + 1}
                </span>
                <span
                  className="w-2.5 h-2.5 rounded-full mt-1 mb-0.5"
                  style={{ backgroundColor: def.iconColor }}
                />
                <span className="text-[10px] font-extrabold text-white leading-tight whitespace-nowrap">
                  {def.shortName}
                </span>
                <span className="text-[10px] font-black text-yellow-300 tabular-nums">{def.cost}G</span>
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
              className={`btn-tactile p-1.5 rounded-xl border bg-slate-800/90 cursor-pointer ${p.color}`}
            >
              <img src={p.icon} alt={p.label} className="w-5 h-5" />
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}
