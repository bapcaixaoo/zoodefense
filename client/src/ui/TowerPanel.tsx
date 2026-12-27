import { ArrowUpCircle, Flag, Gem, Sparkles, Trash2, X, Zap } from 'lucide-react';
import {
  BUILD_SLOTS,
  MAX_OVERCLOCK,
  SELL_REFUND_RATE,
  SYNERGY_DEFS,
  TOWER_DEFS,
  TOWER_MOD_DEFS,
  TOWER_MOD_ORDER,
  TOWER_ORDER,
  getOverclockCost,
  getTowerTier,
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

const TIER_BADGE: Record<number, { label: string; cls: string }> = {
  1: { label: 'Cấp 1', cls: 'bg-slate-700 text-slate-200' },
  2: { label: 'Cấp 2', cls: 'bg-sky-500/30 text-sky-200 border border-sky-400/60' },
  3: { label: 'Cấp 3', cls: 'bg-amber-500/30 text-amber-200 border border-amber-400/60' },
  4: { label: 'Cấp 4 • Đại Sư', cls: 'bg-cyan-400/30 text-cyan-100 border border-cyan-300/70' },
  5: { label: 'Cấp 5 • Huyền Thoại', cls: 'bg-yellow-400 text-slate-950 font-black' },
  6: { label: 'Cấp 6 • Tối Thượng', cls: 'bg-gradient-to-r from-rose-500 to-amber-400 text-white font-black' },
};

export function TowerPanel() {
  const selectedSlot = useGameStore((s) => s.selectedSlot);
  const towers = useGameStore((s) => s.towers);
  const synergies = useGameStore((s) => s.synergies);
  const you = useGameStore((s) => s.you);
  const isSolo = useGameStore((s) => s.isSolo);
  const myGold = useGameStore((s) => s.myGold);
  const selectSlot = useGameStore((s) => s.selectSlot);
  const startRallyMode = useGameStore((s) => s.startRallyMode);
  const mode = useGameStore((s) => s.mode);

  if (selectedSlot === null) return null;
  const slot = BUILD_SLOTS[selectedSlot];
  if (!slot) return null;

  const tower = towers.find((t) => t.slotIdx === selectedSlot);

  if (!tower) {
    return (
      <div className="fixed right-2 top-16 z-20 w-64 hud-glass rounded-2xl p-3 text-xs">
        <div className="flex items-center justify-between mb-2">
          <span className="font-display font-extrabold text-sm text-amber-300">
            Xây Tháp — Ô {slot.id}
          </span>
          <button onClick={() => selectSlot(null)} className="p-0.5 hover:bg-slate-700 rounded cursor-pointer">
            <X className="w-4 h-4" />
          </button>
        </div>
        <div className="grid grid-cols-2 gap-1.5">
          {TOWER_ORDER.map((type, idx) => {
            const def = TOWER_DEFS[type];
            const afford = myGold >= def.cost;
            return (
              <button
                key={type}
                disabled={!afford}
                onClick={() => wsClient.send({ type: 'tower_build', slotIdx: selectedSlot, towerType: type })}
                className="btn-tactile flex flex-col items-start rounded-xl bg-slate-800/90 disabled:opacity-45 border border-slate-600/70 p-2 text-left cursor-pointer"
              >
                <div className="flex items-center justify-between w-full">
                  <span className="font-bold text-white text-[11px]">
                    <span className="text-amber-300 mr-1">[{idx + 1}]</span>
                    {def.shortName}
                  </span>
                  <span className="font-extrabold text-yellow-300 text-[10px] tabular-nums">{def.cost}G</span>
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
  const tier = getTowerTier(tower.level);
  const badge = TIER_BADGE[tier];
  const isOwner = isSolo || tower.owner === you;
  const activeSyns = synergies.filter((l) => l.slotA === tower.slotIdx || l.slotB === tower.slotIdx);
  const refund = Math.floor(tower.invested * SELL_REFUND_RATE);
  const nextOcCost = getOverclockCost(tower.overclock);
  const branchSuffix = tower.level.endsWith('A') ? 'A' : 'B';

  return (
    <div className="fixed right-2 top-16 z-20 w-[304px] max-h-[78vh] overflow-y-auto hud-glass rounded-2xl p-3.5 text-xs space-y-2.5">
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <div className="flex items-center gap-1.5 flex-wrap">
            <span
              className="w-2.5 h-2.5 rounded-full shrink-0"
              style={{ backgroundColor: tower.owner === 1 ? '#3b82f6' : '#f59e0b' }}
            />
            <span className="font-display font-extrabold text-sm text-white truncate">{stats.title}</span>
            {tower.overclock > 0 && (
              <span className="rounded-md bg-yellow-400 text-slate-950 px-1.5 py-0.5 text-[10px] font-black tabular-nums">
                +{tower.overclock}/{MAX_OVERCLOCK}
              </span>
            )}
          </div>
          <div className="flex items-center gap-1.5 mt-1 flex-wrap">
            <span className={`rounded-md px-1.5 py-0.5 text-[9px] font-bold ${badge.cls}`}>{badge.label}</span>
            <span className="text-[10px] text-slate-300 tabular-nums">
              Ô {slot.id} • ST: <b className="text-amber-300">{tower.totalDmg.toLocaleString()}</b>
            </span>
          </div>
        </div>
        <button onClick={() => selectSlot(null)} className="p-0.5 hover:bg-slate-700 rounded cursor-pointer">
          <X className="w-4 h-4" />
        </button>
      </div>

      <p className="text-[11px] text-slate-200 bg-slate-900/65 rounded-lg p-2 leading-snug">{stats.desc}</p>

      {stats.tier5Passive && (
        <div className="flex items-center gap-1.5 rounded-lg bg-yellow-500/15 border border-yellow-400/60 px-2 py-1 text-[10px] font-bold text-yellow-200">
          <Sparkles className="w-3.5 h-3.5 text-yellow-300 shrink-0" />
          <span>{stats.tier5Passive}</span>
        </div>
      )}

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
                <span className="font-bold" style={{ color: sd.color }}>
                  ★ {sd.name}
                </span>
              </div>
            );
          })}
        </div>
      )}

      {/* Tower Mod / Rune Selector (1-click, unlocked at Tier 3+) */}
      {isOwner && tier >= 3 && (
        <div className="rounded-xl bg-slate-900/75 border border-slate-700/80 p-2 space-y-1.5">
          <div className="flex items-center justify-between text-[10px] font-bold uppercase tracking-wider text-sky-300">
            <span className="flex items-center gap-1">
              <Gem className="w-3 h-3" /> Ấn Ký Tháp (chọn 1)
            </span>
            {tower.mod && (
              <span style={{ color: TOWER_MOD_DEFS[tower.mod].color }}>
                {TOWER_MOD_DEFS[tower.mod].name}
              </span>
            )}
          </div>
          <div className="grid grid-cols-3 gap-1">
            {TOWER_MOD_ORDER.map((modId) => {
              const md = TOWER_MOD_DEFS[modId];
              const equipped = tower.mod === modId;
              const afford = myGold >= md.cost;
              return (
                <button
                  key={modId}
                  disabled={equipped || !afford}
                  onClick={() =>
                    wsClient.send({ type: 'tower_equip_mod', slotIdx: tower.slotIdx, mod: modId })
                  }
                  title={md.desc}
                  className={`btn-tactile rounded-lg px-1.5 py-1.5 text-[10px] font-bold border text-center cursor-pointer disabled:opacity-50 ${
                    equipped
                      ? 'bg-slate-800 border-white text-white'
                      : 'bg-slate-800/85 border-slate-600/70 text-slate-200'
                  }`}
                  style={equipped ? { borderColor: md.color } : undefined}
                >
                  <div style={{ color: md.color }}>{md.shortName}</div>
                  <div className="text-[9px] text-yellow-300 tabular-nums">
                    {equipped ? 'ĐANG DÙNG' : `${md.cost}G`}
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      )}

      {isOwner ? (
        <div className="space-y-2">
          {tower.type === 'barracks' && (
            <button
              onClick={startRallyMode}
              className={`btn-tactile w-full flex items-center justify-center gap-1.5 rounded-xl py-1.5 font-bold cursor-pointer ${
                mode === 'rally'
                  ? 'bg-emerald-400 text-slate-950'
                  : 'bg-emerald-500/20 border border-emerald-400/60 text-emerald-200'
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
                  className={`flex-1 rounded-lg py-1 text-[10px] font-semibold cursor-pointer ${
                    tower.targetMode === m.value
                      ? 'bg-sky-400 text-slate-950 font-bold'
                      : 'bg-slate-800 hover:bg-slate-700 text-slate-300'
                  }`}
                >
                  {m.label}
                </button>
              ))}
            </div>
          )}

          {tower.level === '1' && (
            <button
              disabled={myGold < def.levels['2'].upgradeCost}
              onClick={() =>
                wsClient.send({ type: 'tower_upgrade', slotIdx: tower.slotIdx, targetLevel: '2' })
              }
              className="btn-tactile w-full flex items-center justify-between rounded-xl bg-sky-400 disabled:opacity-45 text-slate-950 font-extrabold px-3 py-2 cursor-pointer"
            >
              <span className="flex items-center gap-1">
                <ArrowUpCircle className="w-4 h-4" /> Lên Cấp 2 [U]
              </span>
              <span className="tabular-nums">{def.levels['2'].upgradeCost}G</span>
            </button>
          )}

          {tower.level === '2' && (
            <div className="space-y-1.5">
              {(['3A', '3B'] as const).map((br) => {
                const st = def.levels[br];
                const keyHint = br === '3A' ? 'Q' : 'E';
                return (
                  <button
                    key={br}
                    disabled={myGold < st.upgradeCost}
                    onClick={() =>
                      wsClient.send({ type: 'tower_upgrade', slotIdx: tower.slotIdx, targetLevel: br })
                    }
                    className={`btn-tactile w-full rounded-xl p-2 text-left border disabled:opacity-45 cursor-pointer ${
                      br === '3A'
                        ? 'bg-amber-500/20 border-amber-400/70'
                        : 'bg-rose-500/20 border-rose-400/70'
                    }`}
                  >
                    <div className="flex justify-between font-extrabold text-white text-[11px]">
                      <span>
                        [{keyHint}] {br}: {st.title}
                      </span>
                      <span className="text-yellow-300 tabular-nums">{st.upgradeCost}G</span>
                    </div>
                    <div className="text-[10px] text-slate-200 mt-0.5 leading-snug">{st.desc}</div>
                  </button>
                );
              })}
            </div>
          )}

          {(tower.level === '3A' || tower.level === '3B') && (() => {
            const target = `4${branchSuffix}` as '4A' | '4B';
            const st = def.levels[target];
            return (
              <button
                disabled={myGold < st.upgradeCost}
                onClick={() =>
                  wsClient.send({ type: 'tower_upgrade', slotIdx: tower.slotIdx, targetLevel: target })
                }
                className="btn-tactile w-full rounded-xl p-2.5 text-left border border-cyan-300/80 bg-cyan-500/25 disabled:opacity-45 cursor-pointer"
              >
                <div className="flex justify-between font-extrabold text-white text-[11px]">
                  <span>[U] Cấp 4 Đại Sư</span>
                  <span className="text-yellow-300 tabular-nums">{st.upgradeCost}G</span>
                </div>
                <div className="text-[10px] text-cyan-100 mt-0.5 leading-snug">{st.desc}</div>
              </button>
            );
          })()}

          {(tower.level === '4A' || tower.level === '4B') && (() => {
            const target = `5${branchSuffix}` as '5A' | '5B';
            const st = def.levels[target];
            return (
              <button
                disabled={myGold < st.upgradeCost}
                onClick={() =>
                  wsClient.send({ type: 'tower_upgrade', slotIdx: tower.slotIdx, targetLevel: target })
                }
                className="btn-tactile w-full rounded-xl p-2.5 text-left border-2 border-yellow-300 bg-gradient-to-r from-amber-500/35 to-yellow-400/25 disabled:opacity-45 cursor-pointer"
              >
                <div className="flex justify-between font-extrabold text-yellow-200 text-[11px]">
                  <span className="flex items-center gap-1">
                    <Sparkles className="w-3.5 h-3.5" /> [U] Cấp 5 Huyền Thoại
                  </span>
                  <span className="text-yellow-300 tabular-nums">{st.upgradeCost}G</span>
                </div>
                <div className="text-[10px] text-yellow-100 mt-0.5 leading-snug">{st.desc}</div>
              </button>
            );
          })()}

          {(tower.level === '5A' || tower.level === '5B') && (() => {
            const target = `6${branchSuffix}` as '6A' | '6B';
            const st = def.levels[target];
            return (
              <button
                disabled={myGold < st.upgradeCost}
                onClick={() =>
                  wsClient.send({ type: 'tower_upgrade', slotIdx: tower.slotIdx, targetLevel: target })
                }
                className="btn-tactile w-full rounded-xl p-2.5 text-left border-2 border-rose-400 bg-gradient-to-r from-rose-600/45 via-amber-500/35 to-rose-600/45 disabled:opacity-45 cursor-pointer"
              >
                <div className="flex justify-between font-black text-amber-100 text-[11px]">
                  <span className="flex items-center gap-1">
                    <Zap className="w-3.5 h-3.5 text-yellow-300" /> [U] Cấp 6 Tối Thượng
                  </span>
                  <span className="text-yellow-300 tabular-nums">{st.upgradeCost}G</span>
                </div>
                <div className="text-[10px] text-rose-100 mt-0.5 leading-snug">{st.desc}</div>
              </button>
            );
          })()}

          {(tower.level === '6A' || tower.level === '6B') && (
            <button
              disabled={nextOcCost === null || myGold < nextOcCost}
              onClick={() =>
                wsClient.send({
                  type: 'tower_upgrade',
                  slotIdx: tower.slotIdx,
                  targetLevel: 'overclock',
                })
              }
              className="btn-tactile w-full flex items-center justify-between rounded-xl bg-gradient-to-r from-amber-400 to-yellow-300 disabled:opacity-45 text-slate-950 font-black px-3 py-2 cursor-pointer"
            >
              <span className="flex items-center gap-1">
                <Zap className="w-4 h-4" />
                {nextOcCost === null
                  ? `Quá Tải Tối Đa (+${MAX_OVERCLOCK})`
                  : `Quá Tải +${tower.overclock + 1}/${MAX_OVERCLOCK} [U]`}
              </span>
              {nextOcCost !== null && <span className="tabular-nums">{nextOcCost}G</span>}
            </button>
          )}

          <button
            onClick={() => {
              wsClient.send({ type: 'tower_sell', slotIdx: tower.slotIdx });
              selectSlot(null);
            }}
            className="btn-tactile w-full flex items-center justify-center gap-1.5 rounded-xl bg-rose-950/75 border border-rose-500/45 py-1.5 text-[11px] font-bold text-rose-200 cursor-pointer"
          >
            <Trash2 className="w-3.5 h-3.5" />
            Bán [X] (Hoàn 75% = +{refund}G)
          </button>
        </div>
      ) : (
        <div className="text-[10px] text-slate-400 italic text-center">
          Tháp của đồng đội (chỉ xem chỉ số, Ấn Ký &amp; Synergy).
        </div>
      )}
    </div>
  );
}
