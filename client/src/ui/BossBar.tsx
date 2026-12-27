import { useEffect, useRef, useState } from 'react';
import { Award, ShieldAlert, Skull, Sparkles } from 'lucide-react';
import { useGameStore } from '../store/gameStore';

export function BossBar() {
  const boss = useGameStore((s) => s.boss);
  const lastBossAlert = useGameStore((s) => s.lastBossAlert);
  const bossEntrance = useGameStore((s) => s.bossEntrance);
  const climaxBanner = useGameStore((s) => s.climaxBanner);
  const bounty = useGameStore((s) => s.bounty);
  const phase = useGameStore((s) => s.phase);

  // Smooth trailing damage bar for Boss HP
  const [trailPct, setTrailPct] = useState(100);
  const lastBossIdRef = useRef<number | null>(null);

  const hpPct = boss ? Math.max(0, Math.min(100, (boss.hp / Math.max(1, boss.maxHp)) * 100)) : 0;

  useEffect(() => {
    if (!boss) {
      lastBossIdRef.current = null;
      return;
    }
    if (lastBossIdRef.current !== boss.id) {
      lastBossIdRef.current = boss.id;
      setTrailPct(hpPct);
      return;
    }
    const timer = setTimeout(() => {
      setTrailPct((prev) => (prev > hpPct ? hpPct : prev));
    }, 260);
    return () => clearTimeout(timer);
  }, [boss, hpPct]);

  return (
    <>
      {/* Dramatic 2.2s Boss Entrance Banner */}
      {bossEntrance && (
        <div className="boss-entrance-anim fixed top-24 left-1/2 z-30 w-[min(520px,90vw)] pointer-events-none">
          <div className="rounded-2xl border-2 border-rose-400 bg-gradient-to-r from-rose-950/95 via-red-900/95 to-rose-950/95 px-5 py-3 text-center shadow-2xl">
            <div className="text-[11px] font-black uppercase tracking-[0.22em] text-amber-300">
              ⚠ CẢNH BÁO BOSS XUẤT HIỆN ⚠
            </div>
            <div className="font-display font-extrabold text-2xl text-white mt-0.5 drop-shadow">
              {bossEntrance.name}
            </div>
            <div className="text-[11px] text-rose-100 mt-0.5">{bossEntrance.tip}</div>
          </div>
        </div>
      )}

      {/* Climax Callout Banner (Shield Break / Tier 5 Legendary / Sync Ult) */}
      {climaxBanner && (
        <div className="fixed top-28 left-1/2 -translate-x-1/2 z-30 pointer-events-none">
          <div
            className={`rounded-2xl px-5 py-2 text-center shadow-2xl border-2 ${
              climaxBanner.tone === 'gold'
                ? 'bg-gradient-to-r from-amber-600/95 via-yellow-400/95 to-amber-600/95 border-yellow-100 text-slate-950'
                : climaxBanner.tone === 'purple'
                  ? 'bg-gradient-to-r from-purple-900/95 via-fuchsia-600/95 to-purple-900/95 border-fuchsia-200 text-white'
                  : 'bg-gradient-to-r from-sky-900/95 via-cyan-600/95 to-sky-900/95 border-cyan-200 text-white'
            }`}
          >
            <div className="flex items-center justify-center gap-1.5 font-display font-extrabold text-lg">
              <Sparkles className="w-4 h-4" />
              {climaxBanner.title}
            </div>
            <div className="text-[11px] font-bold opacity-95">{climaxBanner.subtitle}</div>
          </div>
        </div>
      )}

      {/* Wave Bounty Mini-Challenge Pill */}
      {bounty && phase !== 'lobby' && !boss && (
        <div className="fixed top-14 left-1/2 -translate-x-1/2 z-10 pointer-events-none">
          <div
            className={`hud-glass flex items-center gap-2 rounded-full px-3.5 py-1 text-[11px] font-bold ${
              bounty.status === 'passed'
                ? 'border-emerald-400 text-emerald-200'
                : bounty.status === 'failed'
                  ? 'border-rose-400/60 text-rose-300 opacity-75'
                  : 'border-amber-300/70 text-amber-100'
            }`}
          >
            <Award className="w-3.5 h-3.5 text-amber-300 shrink-0" />
            <span>{bounty.desc}</span>
            <span className="rounded-full bg-amber-400/20 px-1.5 py-0.5 text-[10px] text-amber-300 tabular-nums">
              +{bounty.rewardPerPlayer}G
            </span>
            {bounty.timeLimitSec && bounty.status === 'active' && (
              <span className="text-[10px] text-sky-300 tabular-nums">
                {Math.max(0, Math.ceil(bounty.timeLimitSec - (bounty.elapsedSec ?? 0)))}s
              </span>
            )}
          </div>
        </div>
      )}

      {/* Boss HP + Dual Shields + Skill Alert */}
      {(boss || lastBossAlert) && (
        <div className="fixed top-14 left-1/2 -translate-x-1/2 z-20 w-[min(560px,92vw)] pointer-events-none space-y-1.5">
          {boss && (
            <div className="hud-glass rounded-2xl px-3.5 py-2 border-rose-500/60">
              <div className="flex items-center justify-between text-xs mb-1">
                <div className="flex items-center gap-1.5 font-display font-extrabold text-rose-300 tracking-wide">
                  <Skull className="w-4 h-4 text-rose-400" />
                  {boss.name}
                  <span className="rounded bg-rose-500/25 px-1.5 py-0.5 text-[10px] font-sans text-rose-200">
                    {boss.phaseLabel}
                  </span>
                </div>
                <span className="font-mono font-bold text-white tabular-nums">
                  {boss.hp.toLocaleString()} / {boss.maxHp.toLocaleString()}
                </span>
              </div>

              {/* HP bar with smooth white damage trail */}
              <div className="relative h-3.5 w-full rounded-full bg-slate-950 overflow-hidden border border-slate-700">
                <div
                  className="absolute inset-y-0 left-0 bg-white/80 transition-all duration-300 ease-out"
                  style={{ width: `${Math.max(hpPct, trailPct)}%` }}
                />
                <div
                  className="relative h-full bg-gradient-to-r from-rose-600 to-red-400 transition-all duration-100"
                  style={{ width: `${hpPct}%` }}
                />
                <div className="absolute top-0 bottom-0 left-[33%] w-0.5 bg-slate-950/85" />
                <div className="absolute top-0 bottom-0 left-[66%] w-0.5 bg-slate-950/85" />
              </div>

              {(boss.shieldPhys > 0 || boss.shieldMagic > 0) && (
                <div className="grid grid-cols-2 gap-2 mt-1.5">
                  {boss.shieldPhys > 0 && (
                    <div>
                      <div className="flex justify-between text-[10px] font-bold text-amber-300 mb-0.5 tabular-nums">
                        <span>Khiên Giáp (Dồn STPT!)</span>
                        <span>{boss.shieldPhys.toLocaleString()}</span>
                      </div>
                      <div className="h-2 rounded-full bg-slate-900 overflow-hidden border border-amber-500/60">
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
                      <div className="flex justify-between text-[10px] font-bold text-purple-300 mb-0.5 tabular-nums">
                        <span>Khiên Phép (Dồn STVL!)</span>
                        <span>{boss.shieldMagic.toLocaleString()}</span>
                      </div>
                      <div className="h-2 rounded-full bg-slate-900 overflow-hidden border border-purple-500/60">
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
            <div className="hud-glass mx-auto w-fit rounded-xl px-3 py-1 border-amber-400/70 bg-amber-950/85 flex items-center gap-2 text-xs">
              <ShieldAlert className="w-4 h-4 text-amber-400 shrink-0" />
              <span className="font-bold text-amber-300">{lastBossAlert.skillName}:</span>
              <span className="text-slate-100">{lastBossAlert.hint}</span>
            </div>
          )}
        </div>
      )}
    </>
  );
}
