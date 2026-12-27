import { ArrowUpCircle, Flag, Trash2, X } from 'lucide-react';
import {
  BUILD_SLOTS,
  SELL_REFUND_RATE,
  SYNERGY_DEFS,
  TOWER_DEFS,
  TOWER_ORDER,
  type TargetMode,
} from '@zoo/shared';
import { wsClient } from '../net/WsClient';
import { useGameStore } from '../store/gameStore';

const TARGET_MODES: Array<{ value: TargetMode; label: string }> = [
  { value: 'first', label: 'Đi đầu' },
  { value: 'strong', label: 'Boss/Mạnh' },
  { value: 'high_hp', label: 'HP cao' },
  { value: 'closest', label: 'Gần nhất' },
];

export function TowerPanel() {
  const selectedSlot = useGameStore((s) => s.selectedSlot);
  const towers = useGameStore((s) => s.towers);
  const synergies = useGameStore((s) => s.synergies);
  const you = useGameStore((s) => s.you);
  const isSolo = useGameStore((s) => s.isSolo);
  const players = useGameStore((s) => s.players);
  const selectSlot = useGameStore((s) => s.selectSlot);
  const startRallyMode = useGameStore((s) => s.startRallyMode);
  const mode = useGameStore((s) => s.mode);

  if (selectedSlot === null) return null;
  const slot = BUILD_SLOTS[selectedSlot];
  if (!slot) return null;

  const tower = towers.find((t) => t.slotIdx === selectedSlot);
  const myGold = players[you - 1]?.gold ?? 0;

  if (!tower) {
    // Empty slot -> Quick build menu
    return (
      <div className="fixed right-2 top-16 z-20 w-64 hud-glass rounded-2xl p-3 text-xs">
        <div className="flex items-center justify-between mb-2">
          <span className="font-extrabold text-amber-300">Xây Tháp — Ô {slot.id}</span>
          <button onClick={() => selectSlot(null)} className="p-0.5 hover:bg-slate-700 rounded cursor-pointer">
            <X className="w-4 h-4" />
          </button>
        </div>
        <div className="grid grid-cols-2 gap-1.5">
          {TOWER_ORDER.map((type) => {
            const def = TOWER_DEFS[type];
            const afford = myGold >= def.cost;
            return (
              <button
                key={type}
                disabled={!afford}
                onClick={() => wsClient.send({ type: 'tower_build', slotIdx: selectedSlot, towerType: type })}
                className="flex flex-col items-start rounded-xl bg-slate-800/90 hover:bg-slate-700 disabled:opacity-45 border border-slate-600/70 p-2 text-left cursor-pointer"
              >
                <div className="flex items-center justify-between w-full">
                  <span className="font-bold text-white text-[11px]">{def.shortName}</span>
                  <span className="font-extrabold text-yellow-300 text-[10px]">{def.cost}G</span>
                </div>
                <span className="text-[9px] text-slate-300">{def.categoryLabel}</span>
              </button>
            );
          })}
        </div>
      </div>
    );
  }

  const def = TOWER_DEFS[tower.type];
  const stats = def.levels[tower.level];
  const isOwner = isSolo || tower.owner === you;
  const activeSyns = synergies.filter((l) => l.slotA === tower.slotIdx || l.slotB === tower.slotIdx);
  const refund = Math.floor(tower.invested * SELL_REFUND_RATE);

  return (
    <div className="fixed right-2 top-16 z-20 w-72 hud-glass rounded-2xl p-3.5 text-xs space-y-2.5">
      <div className="flex items-start justify-between">
        <div>
          <div className="flex items-center gap-1.5">
            <span
              className="w-2.5 h-2.5 rounded-full"
              style={{ backgroundColor: tower.owner === 1 ? '#3b82f6' : '#f59e0b' }}
            />
            <span className="font-extrabold text-white">{stats.title}</span>
          </div>
          <div className="text-[10px] text-slate-300 mt-0.5">
            Ô {slot.id} • Chủ: P{tower.owner} • Tổng ST: <b className="text-amber-300">{tower.totalDmg.toLocaleString()}</b>
          </div>
        </div>
        <button onClick={() => selectSlot(null)} className="p-0.5 hover:bg-slate-700 rounded cursor-pointer">
          <X className="w-4 h-4" />
        </button>
      </div>

      <p className="text-[11px] text-slate-200 bg-slate-900/60 rounded-lg p-2">{stats.desc}</p>

      {/* Active Synergy links */}
      {activeSyns.length > 0 && (
        <div className="space-y-1">
          {activeSyns.map((s, idx) => {
            const sd = SYNERGY_DEFS[s.id];
            return (
              <div
                key={`${s.id}_${idx}`}
                className="rounded-lg px-2 py-1 text-[10px] border"
                style={{ borderColor: sd.color, backgroundColor: 'rgba(15,23,42,0.75)' }}
              >
                <span className="font-bold" style={{ color: sd.color }}>★ {sd.name}</span>
              </div>
            );
          })}
        </div>
      )}

      {/* Owner controls */}
      {isOwner ? (
        <div className="space-y-2">
          {tower.type === 'barracks' && (
            <button
              onClick={startRallyMode}
              className={`w-full flex items-center justify-center gap-1.5 rounded-lg py-1.5 font-bold cursor-pointer ${
                mode === 'rally'
                  ? 'bg-emerald-500 text-slate-950'
                  : 'bg-emerald-500/20 hover:bg-emerald-500/35 border border-emerald-400/60 text-emerald-200'
              }`}
            >
              <Flag className="w-3.5 h-3.5" />
              {mode === 'rally' ? 'Click đường xanh để đặt Rally!' : 'Đặt cờ Rally [R]'}
            </button>
          )}

          {tower.type !== 'farm' && tower.type !== 'barracks' && tower.type !== 'elephant' && (
            <div className="flex gap-1">
              {TARGET_MODES.map((m) => (
                <button
                  key={m.value}
                  onClick={() =>
                    wsClient.send({ type: 'set_target_mode', slotIdx: tower.slotIdx, mode: m.value })
                  }
                  className={`flex-1 rounded-md py-1 text-[10px] font-semibold cursor-pointer ${
                    tower.targetMode === m.value
                      ? 'bg-sky-500 text-slate-950'
                      : 'bg-slate-800 hover:bg-slate-700 text-slate-300'
                  }`}
                >
                  {m.label}
                </button>
              ))}
            </div>
          )}

          {/* Upgrade buttons */}
          {tower.level === '1' && (
            <button
              disabled={myGold < def.levels['2'].upgradeCost}
              onClick={() =>
                wsClient.send({ type: 'tower_upgrade', slotIdx: tower.slotIdx, targetLevel: '2' })
              }
              className="w-full flex items-center justify-between rounded-xl bg-sky-500 hover:bg-sky-400 disabled:opacity-45 text-slate-950 font-extrabold px-3 py-2 cursor-pointer"
            >
              <span className="flex items-center gap-1">
                <ArrowUpCircle className="w-4 h-4" /> Lên Cấp 2
              </span>
              <span>{def.levels['2'].upgradeCost}G</span>
            </button>
          )}

          {tower.level === '2' && (
            <div className="space-y-1.5">
              {(['3A', '3B'] as const).map((br) => {
                const st = def.levels[br];
                return (
                  <button
                    key={br}
                    disabled={myGold < st.upgradeCost}
                    onClick={() =>
                      wsClient.send({ type: 'tower_upgrade', slotIdx: tower.slotIdx, targetLevel: br })
                    }
                    className={`w-full rounded-xl p-2 text-left border disabled:opacity-45 cursor-pointer ${
                      br === '3A'
                        ? 'bg-amber-500/20 hover:bg-amber-500/35 border-amber-400/70'
                        : 'bg-rose-500/20 hover:bg-rose-500/35 border-rose-400/70'
                    }`}
                  >
                    <div className="flex justify-between font-extrabold text-white text-[11px]">
                      <span>{br}: {st.title}</span>
                      <span className="text-yellow-300">{st.upgradeCost}G</span>
                    </div>
                    <div className="text-[10px] text-slate-200 mt-0.5">{st.desc}</div>
                  </button>
                );
              })}
            </div>
          )}

          <button
            onClick={() => {
              wsClient.send({ type: 'tower_sell', slotIdx: tower.slotIdx });
              selectSlot(null);
            }}
            className="w-full flex items-center justify-center gap-1.5 rounded-lg bg-rose-950/70 hover:bg-rose-900 border border-rose-500/40 py-1.5 text-[11px] font-bold text-rose-200 cursor-pointer"
          >
            <Trash2 className="w-3.5 h-3.5" />
            Bán (Hoàn 75% = +{refund}G)
          </button>
        </div>
      ) : (
        <div className="text-[10px] text-slate-400 italic text-center">
          Tháp của đồng đội (chỉ xem chỉ số & Synergy).
        </div>
      )}
    </div>
  );
}
