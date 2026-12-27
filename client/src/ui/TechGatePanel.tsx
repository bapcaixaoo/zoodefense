import { FlaskConical, Shield, ShieldPlus, Wrench, X } from 'lucide-react';
import {
  GATE_REPAIR_HP,
  GLOBAL_TECH_DEFS,
  GLOBAL_TECH_MAX_LEVEL,
  MAX_GATE_SHIELDS,
  TECH_BRANCH_ORDER,
  getGateRepairCost,
  getGateShieldCost,
  getTechUpgradeCost,
} from '@zoo/shared';
import { wsClient } from '../net/WsClient';
import { useGameStore } from '../store/gameStore';

export function TechGatePanel() {
  const show = useGameStore((s) => s.showTechPanel);
  const cancelMode = useGameStore((s) => s.cancelMode);
  const gold = useGameStore((s) => s.myGold);
  const myTechPhys = useGameStore((s) => s.myTechPhys);
  const myTechMagic = useGameStore((s) => s.myTechMagic);
  const myTechMelee = useGameStore((s) => s.myTechMelee);
  const myTechUlt = useGameStore((s) => s.myTechUlt);
  const gateHp = useGameStore((s) => s.gateHp);
  const maxGateHp = useGameStore((s) => s.maxGateHp);
  const gateShields = useGameStore((s) => s.gateShields);
  const gateRepairCount = useGameStore((s) => s.gateRepairCount);

  if (!show) return null;

  const techLvls = {
    phys: myTechPhys,
    magic: myTechMagic,
    melee: myTechMelee,
    ult: myTechUlt,
  };
  const repairCost = getGateRepairCost(gateRepairCount);
  const shieldCost = getGateShieldCost(gateShields);
  const canRepair = gateHp < maxGateHp && gold >= repairCost;
  const canBuyShield = shieldCost !== null && gold >= shieldCost;

  return (
    <div className="fixed left-2 top-16 z-30 w-[334px] max-w-[94vw] hud-glass rounded-2xl p-3.5 text-xs space-y-3">
      <div className="flex items-center justify-between border-b border-slate-600/60 pb-2">
        <div className="flex items-center gap-1.5 font-display font-extrabold text-base text-amber-300">
          <FlaskConical className="w-4 h-4 text-emerald-400" />
          Nghiên Cứu &amp; Cổng [T]
        </div>
        <button
          onClick={cancelMode}
          className="p-1 rounded-lg hover:bg-slate-700/80 text-slate-300 cursor-pointer"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      <div className="space-y-2">
        <div className="flex items-center justify-between text-[10px] font-bold uppercase tracking-wider text-sky-300">
          <span>Phòng Nghiên Cứu Sở Thú</span>
          <span className="tabular-nums text-yellow-300">Vàng: {gold.toLocaleString()}G</span>
        </div>

        {TECH_BRANCH_ORDER.map((branch) => {
          const def = GLOBAL_TECH_DEFS[branch];
          const lvl = techLvls[branch];
          const cost = getTechUpgradeCost(lvl);
          const maxed = lvl >= GLOBAL_TECH_MAX_LEVEL;
          const afford = cost !== null && gold >= cost;
          return (
            <div
              key={branch}
              className="rounded-xl bg-slate-900/75 border border-slate-700/80 p-2 space-y-1.5"
            >
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-1.5 min-w-0">
                  <span
                    className="w-2.5 h-2.5 rounded-full shrink-0"
                    style={{ backgroundColor: def.color }}
                  />
                  <span className="font-bold text-white truncate">{def.name}</span>
                </div>
                <span className="text-[10px] font-extrabold text-slate-300 tabular-nums">
                  {lvl}/{GLOBAL_TECH_MAX_LEVEL}
                </span>
              </div>

              <div className="flex items-center gap-1">
                {Array.from({ length: GLOBAL_TECH_MAX_LEVEL }, (_, i) => (
                  <div
                    key={i}
                    className="h-1.5 flex-1 rounded-full transition"
                    style={{
                      backgroundColor: i < lvl ? def.color : 'rgba(51, 65, 85, 0.9)',
                    }}
                  />
                ))}
              </div>

              <div className="flex items-center justify-between gap-2">
                <span className="text-[10px] text-slate-300 leading-tight">{def.perLevelLabel}</span>
                <button
                  disabled={maxed || !afford}
                  onClick={() => wsClient.send({ type: 'upgrade_tech', branch })}
                  className={`btn-tactile shrink-0 rounded-lg px-2.5 py-1 text-[10px] font-extrabold tabular-nums cursor-pointer disabled:opacity-45 ${
                    maxed
                      ? 'bg-emerald-800/70 text-emerald-200'
                      : 'bg-amber-400 text-slate-950'
                  }`}
                >
                  {maxed ? 'TỐI ĐA' : `Nâng ${cost}G`}
                </button>
              </div>
            </div>
          );
        })}
      </div>

      <div className="border-t border-slate-600/60 pt-2.5 space-y-2">
        <div className="flex items-center justify-between text-[10px] font-bold uppercase tracking-wider text-emerald-300">
          <span className="flex items-center gap-1">
            <Shield className="w-3.5 h-3.5" /> Gia Cố Cổng (Dùng Chung)
          </span>
          <span className="tabular-nums text-rose-300">
            HP {gateHp}/{maxGateHp} • Khiên {gateShields}/{MAX_GATE_SHIELDS}
          </span>
        </div>

        <div className="grid grid-cols-2 gap-2">
          <button
            disabled={!canRepair}
            onClick={() => wsClient.send({ type: 'gate_repair' })}
            className="btn-tactile flex flex-col items-center rounded-xl bg-emerald-500/90 text-slate-950 disabled:bg-slate-800 disabled:text-slate-400 disabled:opacity-60 px-2 py-2 cursor-pointer"
          >
            <div className="flex items-center gap-1 font-extrabold text-[11px]">
              <Wrench className="w-3.5 h-3.5" />
              Sửa +{GATE_REPAIR_HP} HP
            </div>
            <span className="text-[10px] font-bold tabular-nums mt-0.5">
              {gateHp >= maxGateHp ? 'Cổng đầy máu' : `${repairCost}G`}
            </span>
          </button>

          <button
            disabled={!canBuyShield}
            onClick={() => wsClient.send({ type: 'gate_buy_shield' })}
            className="btn-tactile flex flex-col items-center rounded-xl bg-sky-400 text-slate-950 disabled:bg-slate-800 disabled:text-slate-400 disabled:opacity-60 px-2 py-2 cursor-pointer"
          >
            <div className="flex items-center gap-1 font-extrabold text-[11px]">
              <ShieldPlus className="w-3.5 h-3.5" />
              +1 Khiên Cổng
            </div>
            <span className="text-[10px] font-bold tabular-nums mt-0.5">
              {shieldCost === null ? 'Tối đa 3/3' : `${shieldCost}G`}
            </span>
          </button>
        </div>
        <div className="text-[10px] text-slate-400 leading-snug">
          Khiên chặn 100% ST quái thường hoặc giảm 50% ST khi Boss chạm cổng.
        </div>
      </div>
    </div>
  );
}
