import { useState } from 'react';
import { Copy, Play, Shield, Users } from 'lucide-react';
import { wsClient } from '../net/WsClient';
import { useGameStore } from '../store/gameStore';

function genRoomCode(): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let out = '';
  for (let i = 0; i < 6; i++) out += chars[Math.floor(Math.random() * chars.length)];
  return out;
}

export function LobbyScreen() {
  const roomId = useGameStore((s) => s.roomId);
  const players = useGameStore((s) => s.players);
  const you = useGameStore((s) => s.you);
  const connected = useGameStore((s) => s.connected);
  const playerName = useGameStore((s) => s.playerName);
  const setPlayerName = useGameStore((s) => s.setPlayerName);
  const pushToast = useGameStore((s) => s.pushToast);

  const [joinCode, setJoinCode] = useState(() => {
    const m = window.location.pathname.match(/\/r\/([A-Za-z0-9]+)/);
    return m ? m[1].toUpperCase() : '';
  });

  const handleCreate = () => {
    const code = genRoomCode();
    wsClient.connectAndJoin(code, playerName);
  };

  const handleJoin = () => {
    const code = joinCode.trim().toUpperCase() || genRoomCode();
    wsClient.connectAndJoin(code, playerName);
  };

  const handleCopyInvite = () => {
    const url = `${window.location.origin}/r/${roomId}`;
    navigator.clipboard?.writeText(url).catch(() => {});
    pushToast('Đã copy link mời phòng Co-op!', 'info');
  };

  const p1 = players[0];
  const p2 = players[1];

  return (
    <div className="fixed inset-0 z-30 flex items-center justify-center bg-gradient-to-br from-sky-900/90 via-emerald-950/90 to-slate-950/95 p-4">
      <div className="hud-glass w-full max-w-lg rounded-2xl p-6 text-slate-100">
        <div className="flex items-center gap-3 mb-4">
          <div className="h-11 w-11 rounded-xl bg-amber-500/20 border border-amber-400/50 flex items-center justify-center">
            <Shield className="w-6 h-6 text-amber-400" />
          </div>
          <div>
            <h1 className="text-2xl font-extrabold tracking-tight text-white">
              ZOO DEFENSE 3D
            </h1>
            <p className="text-xs text-sky-300 font-medium">
              Co-op Tower Defense • 20 Wave • 4 Boss Khổng Lồ • 60 FPS
            </p>
          </div>
        </div>

        {!roomId ? (
          <div className="space-y-4">
            <div>
              <label className="block text-xs text-slate-300 mb-1">Tên Đội Trưởng</label>
              <input
                type="text"
                value={playerName}
                maxLength={18}
                onChange={(e) => setPlayerName(e.target.value)}
                placeholder="Nhập tên của bạn..."
                className="w-full rounded-lg bg-slate-900/80 border border-slate-600 px-3 py-2 text-sm text-white focus:outline-none focus:border-sky-400"
              />
            </div>

            <button
              onClick={handleCreate}
              className="w-full flex items-center justify-center gap-2 rounded-xl bg-sky-500 hover:bg-sky-400 text-slate-950 font-bold py-2.5 text-sm transition cursor-pointer"
            >
              <Users className="w-4 h-4" />
              Tạo Phòng Co-op Mới
            </button>

            <div className="flex gap-2">
              <input
                type="text"
                value={joinCode}
                maxLength={10}
                onChange={(e) => setJoinCode(e.target.value.toUpperCase())}
                placeholder="Mã phòng (VD: ABC123)"
                className="flex-1 rounded-lg bg-slate-900/80 border border-slate-600 px-3 py-2 text-sm text-white uppercase focus:outline-none focus:border-amber-400"
              />
              <button
                onClick={handleJoin}
                className="rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold px-4 py-2 text-sm transition cursor-pointer"
              >
                Vào Phòng
              </button>
            </div>

            <div className="rounded-xl bg-slate-900/60 border border-slate-700/70 p-3 text-[11px] text-slate-300 space-y-1">
              <div className="font-semibold text-amber-300">Cơ chế Co-op nổi bật:</div>
              <div>• Chia tiền diệt quái <b>50/50</b> + chuyển vàng nhanh <b>+50G [G] / +100G</b></div>
              <div>• <b>4 Combo Cộng Hưởng</b> khi đặt tháp P1 & P2 gần nhau (≤ 3.2 ô)</div>
              <div>• <b>Sync Ultimate [SPACE]</b> trong 4.0s kích hoạt <i>Đại Hội Sở Thú</i></div>
            </div>
          </div>
        ) : (
          <div className="space-y-4">
            <div className="flex items-center justify-between rounded-xl bg-slate-900/80 border border-slate-700 px-3 py-2">
              <div>
                <div className="text-[11px] text-slate-400">Mã Phòng Co-op</div>
                <div className="text-xl font-black tracking-widest text-amber-300">{roomId}</div>
              </div>
              <button
                onClick={handleCopyInvite}
                className="flex items-center gap-1.5 rounded-lg bg-slate-700 hover:bg-slate-600 px-3 py-1.5 text-xs font-semibold cursor-pointer"
              >
                <Copy className="w-3.5 h-3.5" />
                Copy Link Mời
              </button>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="rounded-xl border border-blue-500/60 bg-blue-950/40 p-3">
                <div className="text-[11px] text-blue-300 font-bold">P1 — ĐỘI XANH DƯƠNG</div>
                <div className="text-sm font-bold text-white mt-0.5 truncate">
                  {p1?.connected ? `${p1.name}${you === 1 ? ' (Bạn)' : ''}` : 'Đang chờ...'}
                </div>
                <div className="text-[10px] text-blue-200/80 mt-1">Ult: Mưa Cà Rốt (STVL)</div>
              </div>
              <div className="rounded-xl border border-amber-500/60 bg-amber-950/40 p-3">
                <div className="text-[11px] text-amber-300 font-bold">P2 — ĐỘI CAM VÀNG</div>
                <div className="text-sm font-bold text-white mt-0.5 truncate">
                  {p2?.connected ? `${p2.name}${you === 2 ? ' (Bạn)' : ''}` : 'Đang chờ đồng đội...'}
                </div>
                <div className="text-[10px] text-amber-200/80 mt-1">Ult: Bão Tố Kỳ Lân (STPT)</div>
              </div>
            </div>

            <div className="flex flex-col gap-2">
              <button
                disabled={!connected}
                onClick={() => wsClient.send({ type: 'start_coop' })}
                className="w-full flex items-center justify-center gap-2 rounded-xl bg-emerald-500 hover:bg-emerald-400 disabled:opacity-50 text-slate-950 font-extrabold py-2.5 text-sm cursor-pointer"
              >
                <Play className="w-4 h-4" />
                Bắt Đầu Co-op (2 Người — 250G/người)
              </button>
              <button
                disabled={!connected}
                onClick={() => wsClient.send({ type: 'start_solo' })}
                className="w-full flex items-center justify-center gap-2 rounded-xl bg-sky-500/90 hover:bg-sky-400 disabled:opacity-50 text-slate-950 font-bold py-2 text-sm cursor-pointer"
              >
                Bắt Đầu 1 Mình (Solo / Luyện Tập — 360G, Quái 75% HP)
              </button>
              <button
                onClick={() => wsClient.disconnect()}
                className="text-xs text-slate-400 hover:text-slate-200 py-1 cursor-pointer"
              >
                ← Đổi phòng khác
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
