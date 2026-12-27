import { useState } from 'react';
import { Trophy, X } from 'lucide-react';
import { ENEMY_DEFS, SYNERGY_DEFS, TOWER_DEFS, TOWER_ORDER } from '@zoo/shared';
import { audioManager } from '../engine/AudioManager';
import { wsClient } from '../net/WsClient';
import { useGameStore } from '../store/gameStore';

const QUICK_EMOTES = ['👍', '🔥', '🛡️', '💰', '🚀', '❤️'];

export function EncyclopediaModal() {
  const show = useGameStore((s) => s.showEncyclopedia);
  const cancelMode = useGameStore((s) => s.cancelMode);
  const [tab, setTab] = useState<'towers' | 'enemies' | 'synergy'>('towers');
  if (!show) return null;

  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center bg-slate-950/75 p-4">
      <div className="hud-glass w-full max-w-2xl max-h-[82vh] flex flex-col rounded-2xl overflow-hidden">
        <div className="flex items-center justify-between px-4 py-3 border-b border-slate-700">
          <div className="flex gap-2">
            {(['towers', 'enemies', 'synergy'] as const).map((t) => (
              <button
                key={t}
                onClick={() => setTab(t)}
                className={`rounded-lg px-3 py-1 text-xs font-bold cursor-pointer ${
                  tab === t ? 'bg-sky-500 text-slate-950' : 'bg-slate-800 text-slate-300'
                }`}
              >
                {t === 'towers' ? '8 Tháp' : t === 'enemies' ? '8 Quái & 4 Boss' : '4 Synergy'}
              </button>
            ))}
          </div>
          <button onClick={cancelMode} className="p-1 hover:bg-slate-700 rounded cursor-pointer">
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="overflow-y-auto p-4 space-y-2 text-xs">
          {tab === 'towers' &&
            TOWER_ORDER.map((type) => {
              const d = TOWER_DEFS[type];
              return (
                <div key={type} className="rounded-xl bg-slate-900/70 border border-slate-700 p-2.5">
                  <div className="flex justify-between font-bold text-white">
                    <span>{d.name} ({d.categoryLabel})</span>
                    <span className="text-yellow-300">{d.cost}G</span>
                  </div>
                  <div className="text-slate-300 text-[11px] mt-0.5">{d.summary}</div>
                  <div className="text-sky-300 text-[10px] mt-0.5">Synergy: {d.synergyHint}</div>
                </div>
              );
            })}

          {tab === 'enemies' &&
            ENEMY_DEFS.map((e) => (
              <div
                key={e.typeIdx}
                className={`rounded-xl p-2.5 border ${
                  e.isBoss ? 'bg-rose-950/40 border-rose-500/50' : 'bg-slate-900/70 border-slate-700'
                }`}
              >
                <div className="flex justify-between font-bold text-white">
                  <span>{e.isBoss ? `BOSS W${e.introWave}: ` : ''}{e.name}</span>
                  <span className="text-[10px] text-slate-300">
                    HP {e.baseHp} • Giáp {e.armor} • KP {e.mr} • Tốc {e.speed}
                  </span>
                </div>
                <div className="text-[11px] text-slate-300 mt-0.5">{e.roleTip}</div>
              </div>
            ))}

          {tab === 'synergy' &&
            Object.values(SYNERGY_DEFS).map((s) => (
              <div
                key={s.id}
                className="rounded-xl bg-slate-900/70 p-3 border"
                style={{ borderColor: s.color }}
              >
                <div className="font-extrabold" style={{ color: s.color }}>{s.name}</div>
                <div className="text-[11px] text-slate-200 mt-0.5">{s.desc}</div>
              </div>
            ))}
        </div>
      </div>
    </div>
  );
}

export function SettingsModal() {
  const show = useGameStore((s) => s.showSettings);
  const sfxVolume = useGameStore((s) => s.sfxVolume);
  const sfxMuted = useGameStore((s) => s.sfxMuted);
  const antialias = useGameStore((s) => s.antialias);
  const ultraLight = useGameStore((s) => s.ultraLight);
  const setAudio = useGameStore((s) => s.setAudio);
  const setGraphics = useGameStore((s) => s.setGraphics);
  const cancelMode = useGameStore((s) => s.cancelMode);

  if (!show) return null;
  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center bg-slate-950/70 p-4">
      <div className="hud-glass w-full max-w-sm rounded-2xl p-4 text-xs space-y-4">
        <div className="flex items-center justify-between">
          <span className="font-extrabold text-sm text-white">Cài Đặt</span>
          <button onClick={cancelMode} className="p-1 hover:bg-slate-700 rounded cursor-pointer">
            <X className="w-4 h-4" />
          </button>
        </div>

        <div>
          <div className="flex justify-between mb-1">
            <span>Âm lượng SFX</span>
            <span>{Math.round(sfxVolume * 100)}%</span>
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

        <label className="flex items-center justify-between cursor-pointer">
          <span>Đồ họa Siêu nhẹ (pixelRatio = 1.0)</span>
          <input
            type="checkbox"
            checked={ultraLight}
            onChange={(e) => setGraphics(antialias, e.target.checked)}
            className="accent-emerald-400"
          />
        </label>

        <label className="flex items-center justify-between cursor-pointer">
          <span>Khử răng cưa (Antialias — cần tải lại)</span>
          <input
            type="checkbox"
            checked={antialias}
            onChange={(e) => setGraphics(e.target.checked, ultraLight)}
            className="accent-sky-400"
          />
        </label>

        <div className="text-[10px] text-slate-400 space-y-0.5 border-t border-slate-700 pt-2">
          <div><b>WASD / Q / E:</b> Di chuyển & xoay Camera</div>
          <div><b>1 / 2 / 3:</b> Góc nhìn Toàn cảnh / Hợp lưu / Điện ảnh</div>
          <div><b>SPACE:</b> Ultimate / Sync Ultimate • <b>G:</b> Chuyển +50G</div>
          <div><b>R:</b> Đặt Rally • <b>Alt+Click:</b> Ping 3D • <b>F:</b> Fullscreen</div>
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
        <span className="font-bold text-white">Emote & Chat Nhanh</span>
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
          className="rounded-lg bg-sky-500 text-slate-950 font-bold px-2.5 cursor-pointer"
        >
          Gửi
        </button>
      </div>
    </div>
  );
}

export function EndGameModal() {
  const gameOver = useGameStore((s) => s.gameOver);
  if (!gameOver) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/80 p-4">
      <div className="hud-glass w-full max-w-sm rounded-2xl p-6 text-center space-y-4">
        <Trophy
          className={`w-12 h-12 mx-auto ${gameOver.won ? 'text-amber-400' : 'text-rose-500'}`}
        />
        <h2 className={`text-2xl font-black ${gameOver.won ? 'text-amber-300' : 'text-rose-400'}`}>
          {gameOver.won ? 'CHIẾN THẮNG!' : 'THẤT BẠI!'}
        </h2>
        <div className="grid grid-cols-3 gap-2 text-xs">
          <div className="rounded-lg bg-slate-900/70 p-2">
            <div className="text-slate-400">Wave</div>
            <div className="font-bold text-white">{gameOver.wave}/20</div>
          </div>
          <div className="rounded-lg bg-slate-900/70 p-2">
            <div className="text-slate-400">Tiêu diệt</div>
            <div className="font-bold text-amber-300">{gameOver.totalKills}</div>
          </div>
          <div className="rounded-lg bg-slate-900/70 p-2">
            <div className="text-slate-400">Thời gian</div>
            <div className="font-bold text-sky-300">{Math.floor(gameOver.durationSec / 60)}p{gameOver.durationSec % 60}s</div>
          </div>
        </div>
        <div className="flex gap-2">
          <button
            onClick={() => wsClient.send({ type: 'restart_game' })}
            className="flex-1 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-extrabold py-2 text-sm cursor-pointer"
          >
            Chơi Lại
          </button>
          <button
            onClick={() => wsClient.disconnect()}
            className="flex-1 rounded-xl bg-slate-700 hover:bg-slate-600 text-white font-bold py-2 text-sm cursor-pointer"
          >
            Về Sảnh
          </button>
        </div>
      </div>
    </div>
  );
}
