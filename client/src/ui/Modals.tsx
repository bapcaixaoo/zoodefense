import { useState } from 'react';
import { Award, Infinity as InfinityIcon, Trophy, X } from 'lucide-react';
import {
  ENEMY_DEFS,
  GATE_REPAIR_BASE_COST,
  GATE_REPAIR_STEP_COST,
  GATE_SHIELD_COSTS,
  GLOBAL_TECH_COSTS,
  GLOBAL_TECH_DEFS,
  MAX_OVERCLOCK,
  OVERCLOCK_COSTS,
  SYNERGY_DEFS,
  TECH_BRANCH_ORDER,
  TOWER_DEFS,
  TOWER_MOD_DEFS,
  TOWER_MOD_ORDER,
  TOWER_ORDER,
} from '@zoo/shared';
import { audioManager, type BgmTrackMode } from '../engine/AudioManager';
import { wsClient } from '../net/WsClient';
import { useGameStore } from '../store/gameStore';

const QUICK_EMOTES = ['👍', '🔥', '🛡️', '💰', '🚀', '❤️'];

export function EncyclopediaModal() {
  const show = useGameStore((s) => s.showEncyclopedia);
  const cancelMode = useGameStore((s) => s.cancelMode);
  const [tab, setTab] = useState<'towers' | 'enemies' | 'synergy' | 'tech'>('towers');
  if (!show) return null;

  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center bg-slate-950/75 p-4">
      <div className="hud-glass w-full max-w-2xl max-h-[82vh] flex flex-col rounded-2xl overflow-hidden">
        <div className="flex items-center justify-between px-4 py-3 border-b border-slate-700">
          <div className="flex flex-wrap gap-1.5">
            {([
              ['towers', '8 Tháp (C1–C6 & Ấn Ký)'],
              ['enemies', '8 Quái & 4 Boss'],
              ['synergy', '4 Synergy'],
              ['tech', 'Nghiên Cứu & Cổng'],
            ] as const).map(([key, label]) => (
              <button
                key={key}
                onClick={() => setTab(key)}
                className={`rounded-lg px-3 py-1 text-xs font-bold cursor-pointer ${
                  tab === key ? 'bg-sky-400 text-slate-950' : 'bg-slate-800 text-slate-300'
                }`}
              >
                {label}
              </button>
            ))}
          </div>
          <button onClick={cancelMode} className="p-1 hover:bg-slate-700 rounded cursor-pointer">
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="overflow-y-auto p-4 space-y-2 text-xs">
          {tab === 'towers' &&
            TOWER_ORDER.map((type, idx) => {
              const d = TOWER_DEFS[type];
              return (
                <div key={type} className="rounded-xl bg-slate-900/75 border border-slate-700 p-2.5">
                  <div className="flex justify-between font-bold text-white">
                    <span>
                      <span className="text-amber-300 mr-1">[{idx + 1}]</span>
                      {d.name} ({d.categoryLabel})
                    </span>
                    <span className="text-yellow-300 tabular-nums">{d.cost}G</span>
                  </div>
                  <div className="text-slate-300 text-[11px] mt-0.5">{d.summary}</div>
                  <div className="text-[10px] text-amber-200/90 mt-1">
                    <b>6A:</b> {d.levels['6A'].title} — {d.levels['6A'].tier5Passive}
                  </div>
                  <div className="text-[10px] text-rose-200/90">
                    <b>6B:</b> {d.levels['6B'].title} — {d.levels['6B'].tier5Passive}
                  </div>
                  <div className="text-sky-300 text-[10px] mt-0.5">Synergy: {d.synergyHint}</div>
                </div>
              );
            })}

          {tab === 'enemies' &&
            ENEMY_DEFS.map((e) => (
              <div
                key={e.typeIdx}
                className={`rounded-xl p-2.5 border ${
                  e.isBoss ? 'bg-rose-950/45 border-rose-500/60' : 'bg-slate-900/75 border-slate-700'
                }`}
              >
                <div className="flex justify-between font-bold text-white">
                  <span>{e.isBoss ? `BOSS W${e.introWave}: ` : ''}{e.name}</span>
                  <span className="text-[10px] text-slate-300 tabular-nums">
                    HP {e.baseHp.toLocaleString()} • Giáp {e.armor} • KP {e.mr} • Tốc {e.speed}
                  </span>
                </div>
                <div className="text-[11px] text-slate-300 mt-0.5">{e.roleTip}</div>
              </div>
            ))}

          {tab === 'synergy' &&
            Object.values(SYNERGY_DEFS).map((s) => (
              <div
                key={s.id}
                className="rounded-xl bg-slate-900/75 p-3 border"
                style={{ borderColor: s.color }}
              >
                <div className="font-extrabold" style={{ color: s.color }}>{s.name}</div>
                <div className="text-[11px] text-slate-200 mt-0.5">{s.desc}</div>
              </div>
            ))}

          {tab === 'tech' && (
            <div className="space-y-2.5">
              <div className="rounded-xl bg-slate-900/75 border border-yellow-400/50 p-3">
                <div className="font-extrabold text-yellow-300">
                  Cường Hóa Quá Tải (Overclock +1..+{MAX_OVERCLOCK})
                </div>
                <div className="text-[11px] text-slate-200 mt-0.5">
                  Tháp Cấp 6 có thể Quá Tải tối đa {MAX_OVERCLOCK} bậc ({OVERCLOCK_COSTS.join(' / ')}G).
                  Mỗi bậc tăng +12% ST (+14% HP/ST cận chiến, +10% sản lượng Nông Trại) &amp; +4% Tốc đánh.
                </div>
              </div>
              <div className="rounded-xl bg-slate-900/75 border border-sky-400/50 p-3 space-y-1">
                <div className="font-extrabold text-sky-300">Ấn Ký Tháp (Gắn từ Cấp 3+)</div>
                {TOWER_MOD_ORDER.map((id) => (
                  <div key={id} className="text-[11px] text-slate-200">
                    <b style={{ color: TOWER_MOD_DEFS[id].color }}>{TOWER_MOD_DEFS[id].name} ({TOWER_MOD_DEFS[id].cost}G):</b>{' '}
                    {TOWER_MOD_DEFS[id].desc}
                  </div>
                ))}
              </div>
              {TECH_BRANCH_ORDER.map((b) => {
                const td = GLOBAL_TECH_DEFS[b];
                return (
                  <div
                    key={b}
                    className="rounded-xl bg-slate-900/75 p-2.5 border border-slate-700"
                  >
                    <div className="flex justify-between font-bold" style={{ color: td.color }}>
                      <span>{td.name}</span>
                      <span className="text-[10px] text-slate-300 tabular-nums">
                        {GLOBAL_TECH_COSTS.join(' / ')}G
                      </span>
                    </div>
                    <div className="text-[11px] text-slate-200 mt-0.5">{td.summary}</div>
                  </div>
                );
              })}
              <div className="rounded-xl bg-slate-900/75 border border-emerald-400/50 p-3">
                <div className="font-extrabold text-emerald-300">Gia Cố Cổng Sở Thú (Dùng Chung)</div>
                <div className="text-[11px] text-slate-200 mt-0.5">
                  Sửa Cổng (+2 HP, tối đa 20 HP): {GATE_REPAIR_BASE_COST}G (+{GATE_REPAIR_STEP_COST}G mỗi lần). Khiên Năng Lượng (tối đa 3 lớp):{' '}
                  {GATE_SHIELD_COSTS.join(' / ')}G — chặn 100% ST quái thường hoặc giảm 50% ST Boss.
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

export function SettingsModal() {
  const show = useGameStore((s) => s.showSettings);
  const sfxVolume = useGameStore((s) => s.sfxVolume);
  const sfxMuted = useGameStore((s) => s.sfxMuted);
  const bgmVolume = useGameStore((s) => s.bgmVolume);
  const bgmMuted = useGameStore((s) => s.bgmMuted);
  const antialias = useGameStore((s) => s.antialias);
  const ultraLight = useGameStore((s) => s.ultraLight);
  const setAudio = useGameStore((s) => s.setAudio);
  const setBgm = useGameStore((s) => s.setBgm);
  const setGraphics = useGameStore((s) => s.setGraphics);
  const cancelMode = useGameStore((s) => s.cancelMode);
  const [bgmTrack, setBgmTrack] = useState<BgmTrackMode>(() => audioManager.getBgmTrack());

  if (!show) return null;
  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center bg-slate-950/70 p-4">
      <div className="hud-glass w-full max-w-sm rounded-2xl p-4 text-xs space-y-3.5">
        <div className="flex items-center justify-between">
          <span className="font-display font-extrabold text-base text-white">Cài Đặt</span>
          <button onClick={cancelMode} className="p-1 hover:bg-slate-700 rounded cursor-pointer">
            <X className="w-4 h-4" />
          </button>
        </div>

        <div>
          <div className="flex justify-between mb-1">
            <span>Âm lượng SFX</span>
            <span className="tabular-nums">{Math.round(sfxVolume * 100)}%</span>
          </div>
          <input
            type="range"
            min={0}
            max={1}
            step={0.05}
            value={sfxVolume}
            onChange={(e) => {
              const v = Number(e.target.value);
              setAudio(v, sfxMuted);
              audioManager.setVolume(v);
            }}
            className="w-full accent-sky-400"
          />
        </div>

        <div>
          <div className="flex justify-between mb-1">
            <span>Âm lượng Nhạc nền BGM [M]</span>
            <span className="tabular-nums">{Math.round(bgmVolume * 100)}%</span>
          </div>
          <input
            type="range"
            min={0}
            max={1}
            step={0.05}
            value={bgmVolume}
            onChange={(e) => {
              const v = Number(e.target.value);
              setBgm(v, bgmMuted);
              audioManager.setBgmVolume(v);
            }}
            className="w-full accent-amber-400"
          />
          <div className="mt-2 flex items-center justify-between gap-2">
            <span className="text-slate-300">Nhạc nền:</span>
            <select
              value={bgmTrack}
              onChange={(e) => {
                const mode = e.target.value as BgmTrackMode;
                setBgmTrack(mode);
                audioManager.setBgmTrack(mode);
              }}
              className="rounded-lg bg-slate-900 border border-slate-600 px-2 py-1 text-[11px] text-white focus:outline-none focus:border-amber-400 cursor-pointer"
            >
              <option value="auto">Tự động (Theo Wave &amp; Boss)</option>
              <option value="jungle">Rừng Rậm Vui Nhộn</option>
              <option value="heroic">Hùng Tráng</option>
              <option value="boss">Nhạc Boss</option>
            </select>
          </div>
        </div>

        <label className="flex items-center justify-between cursor-pointer">
          <span>Đồ họa: Siêu nhẹ (mượt laptop yếu)</span>
          <input
            type="checkbox"
            checked={ultraLight}
            onChange={(e) => setGraphics(antialias, e.target.checked)}
            className="accent-emerald-400"
          />
        </label>

        <label className="flex items-center justify-between cursor-pointer">
          <span>Khử răng cưa (cần tải lại trang)</span>
          <input
            type="checkbox"
            checked={antialias}
            onChange={(e) => setGraphics(e.target.checked, ultraLight)}
            className="accent-sky-400"
          />
        </label>

        <div className="text-[10px] text-slate-300 space-y-0.5 border-t border-slate-700 pt-2 leading-relaxed">
          <div><b>1–8:</b> Mua nhanh 8 loại Tháp (Shift+Click xây liên tiếp)</div>
          <div><b>U:</b> Nâng cấp nhanh • <b>Q / E:</b> Chọn nhánh 3A / 3B ở Cấp 2</div>
          <div><b>T:</b> Nghiên Cứu Toàn Đội &amp; Gia Cố Cổng • <b>R:</b> Cờ Rally</div>
          <div><b>X / Backspace:</b> Bán nhanh • <b>Enter:</b> Gọi Wave sớm</div>
          <div><b>SPACE:</b> Ultimate / Sync Ult • <b>G:</b> Chuyển +50G</div>
          <div><b>M:</b> Bật/Tắt BGM • <b>Alt+Click:</b> Ping 3D • <b>F:</b> Fullscreen</div>
        </div>
      </div>
    </div>
  );
}

export function ChatModal() {
  const show = useGameStore((s) => s.showChat);
  const cancelMode = useGameStore((s) => s.cancelMode);
  const [text, setText] = useState('');
  if (!show) return null;

  const sendText = () => {
    if (!text.trim()) return;
    wsClient.send({ type: 'chat_emote', emote: '💬', text: text.trim() });
    setText('');
    cancelMode();
  };

  return (
    <div className="fixed right-2 top-16 z-30 w-64 hud-glass rounded-2xl p-3 text-xs space-y-2">
      <div className="flex items-center justify-between">
        <span className="font-bold text-white">Emote &amp; Chat Nhanh</span>
        <button onClick={cancelMode} className="p-0.5 hover:bg-slate-700 rounded cursor-pointer">
          <X className="w-4 h-4" />
        </button>
      </div>
      <div className="flex justify-between gap-1">
        {QUICK_EMOTES.map((em) => (
          <button
            key={em}
            onClick={() => {
              wsClient.send({ type: 'chat_emote', emote: em });
              cancelMode();
            }}
            className="text-lg rounded-lg bg-slate-800 hover:bg-slate-700 px-1.5 py-1 cursor-pointer"
          >
            {em}
          </button>
        ))}
      </div>
      <div className="flex gap-1.5">
        <input
          type="text"
          value={text}
          maxLength={60}
          onChange={(e) => setText(e.target.value)}
          onKeyDown={(e) => e.key === 'Enter' && sendText()}
          placeholder="Nhắn đồng đội..."
          className="flex-1 rounded-lg bg-slate-900 border border-slate-600 px-2 py-1 text-white focus:outline-none focus:border-sky-400"
        />
        <button
          onClick={sendText}
          className="rounded-lg bg-sky-400 text-slate-950 font-bold px-2.5 cursor-pointer"
        >
          Gửi
        </button>
      </div>
    </div>
  );
}

export function EndGameModal() {
  const gameOver = useGameStore((s) => s.gameOver);
  const setGameOver = useGameStore((s) => s.setGameOver);
  if (!gameOver) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/82 p-4">
      <div className="hud-glass w-full max-w-md rounded-2xl p-6 text-center space-y-4">
        <Trophy
          className={`w-12 h-12 mx-auto ${gameOver.won ? 'text-amber-400' : 'text-rose-500'}`}
        />
        <h2 className={`font-display text-3xl font-extrabold ${gameOver.won ? 'text-amber-300' : 'text-rose-400'}`}>
          {gameOver.won ? 'CHIẾN THẮNG!' : 'THẤT BẠI!'}
        </h2>
        <div className="grid grid-cols-4 gap-2 text-xs">
          <div className="rounded-xl bg-slate-900/75 p-2">
            <div className="text-slate-400 text-[10px]">Wave</div>
            <div className="font-bold text-white tabular-nums">{gameOver.wave}</div>
          </div>
          <div className="rounded-xl bg-slate-900/75 p-2">
            <div className="text-slate-400 text-[10px]">Tiêu diệt</div>
            <div className="font-bold text-amber-300 tabular-nums">{gameOver.totalKills}</div>
          </div>
          <div className="rounded-xl bg-slate-900/75 p-2">
            <div className="text-slate-400 text-[10px]">Sync Ult</div>
            <div className="font-bold text-purple-300 tabular-nums">{gameOver.syncUlts}</div>
          </div>
          <div className="rounded-xl bg-slate-900/75 p-2">
            <div className="text-slate-400 text-[10px]">Thời gian</div>
            <div className="font-bold text-sky-300 tabular-nums">
              {Math.floor(gameOver.durationSec / 60)}p{gameOver.durationSec % 60}s
            </div>
          </div>
        </div>

        {/* MVP & Match Stats */}
        {gameOver.mvp && gameOver.mvp.length > 0 && (
          <div className="space-y-1.5 text-left">
            <div className="text-[10px] font-bold uppercase tracking-wider text-amber-300 flex items-center gap-1">
              <Award className="w-3.5 h-3.5" /> Bảng Danh Hiệu MVP
            </div>
            {gameOver.mvp.map((m) => (
              <div
                key={m.slot}
                className="rounded-xl bg-slate-900/75 border border-slate-700 p-2.5 text-xs flex items-center justify-between gap-2"
              >
                <div className="min-w-0">
                  <div className="font-bold text-white truncate">
                    P{m.slot}: {m.name}
                  </div>
                  <div className="flex flex-wrap gap-1 mt-0.5">
                    {m.titles.map((title) => (
                      <span
                        key={title}
                        className="rounded bg-amber-400/20 border border-amber-400/50 px-1.5 py-0.5 text-[9px] font-bold text-amber-200"
                      >
                        {title}
                      </span>
                    ))}
                  </div>
                </div>
                <div className="text-right text-[10px] text-slate-300 tabular-nums shrink-0">
                  <div>ST: <b className="text-amber-300">{m.totalDmg.toLocaleString()}</b></div>
                  <div>Tiêu: <b className="text-yellow-300">{m.goldSpent.toLocaleString()}G</b></div>
                </div>
              </div>
            ))}
          </div>
        )}

        <div className="flex flex-col gap-2">
          {gameOver.won && !gameOver.endlessMode && (
            <button
              onClick={() => {
                wsClient.send({ type: 'continue_endless' });
                setGameOver(null);
              }}
              className="btn-tactile w-full flex items-center justify-center gap-1.5 rounded-xl bg-gradient-to-r from-purple-500 to-fuchsia-500 text-white font-extrabold py-2.5 text-sm cursor-pointer"
            >
              <InfinityIcon className="w-4 h-4" />
              Chơi Tiếp Vô Tận (Wave 21+)
            </button>
          )}
          <div className="flex gap-2">
            <button
              onClick={() => wsClient.send({ type: 'restart_game' })}
              className="btn-tactile flex-1 rounded-xl bg-emerald-400 text-slate-950 font-extrabold py-2 text-sm cursor-pointer"
            >
              Chơi Lại
            </button>
            <button
              onClick={() => wsClient.disconnect()}
              className="btn-tactile flex-1 rounded-xl bg-slate-700 text-white font-bold py-2 text-sm cursor-pointer"
            >
              Về Sảnh
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
