import { ShieldAlert, Skull } from 'lucide-react';
import { useGameStore } from '../store/gameStore';

export function BossBar() {
  const boss = useGameStore((s) => s.boss);
  const lastBossAlert = useGameStore((s) => s.lastBossAlert);

  if (!boss && !lastBossAlert) return null;

  return (
    <div className="fixed top-14 left-1/2 -translate-x-1/2 z-20 w-[min(560px,92vw)] pointer-events-none space-y-1.5">
      {boss && (
        <div className="hud-glass rounded-xl px-3.5 py-2 border-rose-500/50">
          <div className="flex items-center justify-between text-xs mb-1">
            <div className="flex items-center gap-1.5 font-black text-rose-300 tracking-wide">
              <Skull className="w-4 h-4 text-rose-400" />
              {boss.name}
              <span className="rounded bg-rose-500/25 px-1.5 py-0.5 text-[10px] text-rose-200">
                {boss.phaseLabel}
              </span>
            </div>
            <span className="font-mono font-bold text-white">
              {boss.hp.toLocaleString()} / {boss.maxHp.toLocaleString()}
            </span>
          </div>

          {/* Main HP bar with 66% / 33% Phase dividers */}
          <div className="relative h-3.5 w-full rounded-full bg-slate-900 overflow-hidden border border-slate-700">
            <div
              className="h-full bg-gradient-to-r from-rose-600 to-red-400 transition-all duration-100"
              style={{ width: `${Math.max(0, Math.min(100, (boss.hp / Math.max(1, boss.maxHp)) * 100))}%` }}
            />
            <div className="absolute top-0 bottom-0 left-[33%] w-0.5 bg-slate-950/80" />
            <div className="absolute top-0 bottom-0 left-[66%] w-0.5 bg-slate-950/80" />
          </div>

          {/* Dual Shield Bars (Phys Gold / Magic Purple) */}
          {(boss.shieldPhys > 0 || boss.shieldMagic > 0) && (
            <div className="grid grid-cols-2 gap-2 mt-1.5">
              {boss.shieldPhys > 0 && (
                <div>
                  <div className="flex justify-between text-[10px] font-bold text-amber-300 mb-0.5">
                    <span>Khiên Giáp (Dồn STPT!)</span>
                    <span>{boss.shieldPhys}</span>
                  </div>
                  <div className="h-2 rounded-full bg-slate-900 overflow-hidden border border-amber-500/50">
                    <div
                      className="h-full bg-gradient-to-r from-amber-500 to-yellow-300"
                      style={{
                        width: `${Math.min(100, (boss.shieldPhys / Math.max(1, boss.shieldPhysMax)) * 100)}%`,
                      }}
                    />
                  </div>
                </div>
              )}
              {boss.shieldMagic > 0 && (
                <div>
                  <div className="flex justify-between text-[10px] font-bold text-purple-300 mb-0.5">
                    <span>Khiên Phép (Dồn STVL!)</span>
                    <span>{boss.shieldMagic}</span>
                  </div>
                  <div className="h-2 rounded-full bg-slate-900 overflow-hidden border border-purple-500/50">
                    <div
                      className="h-full bg-gradient-to-r from-purple-600 to-fuchsia-400"
                      style={{
                        width: `${Math.min(100, (boss.shieldMagic / Math.max(1, boss.shieldMagicMax)) * 100)}%`,
                      }}
                    />
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      )}

      {lastBossAlert && (
        <div className="hud-glass mx-auto w-fit rounded-lg px-3 py-1 border-amber-400/60 bg-amber-950/80 flex items-center gap-2 text-xs">
          <ShieldAlert className="w-4 h-4 text-amber-400 shrink-0" />
          <span className="font-bold text-amber-300">{lastBossAlert.skillName}:</span>
          <span className="text-slate-100">{lastBossAlert.hint}</span>
        </div>
      )}
    </div>
  );
}
