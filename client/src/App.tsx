import { useEffect, useRef } from 'react';
import { GameEngine } from './engine/GameEngine';
import { wsClient } from './net/WsClient';
import { useGameStore } from './store/gameStore';
import { BossBar } from './ui/BossBar';
import { BottomHud } from './ui/BottomHud';
import { LobbyScreen } from './ui/LobbyScreen';
import { ChatModal, EncyclopediaModal, EndGameModal, SettingsModal } from './ui/Modals';
import { TopHud } from './ui/TopHud';
import { TowerPanel } from './ui/TowerPanel';

export default function App() {
  const containerRef = useRef<HTMLDivElement>(null);
  const engineRef = useRef<GameEngine | null>(null);

  const phase = useGameStore((s) => s.phase);
  const selectedSlot = useGameStore((s) => s.selectedSlot);
  const pendingBuildType = useGameStore((s) => s.pendingBuildType);
  const mode = useGameStore((s) => s.mode);
  const ultraLight = useGameStore((s) => s.ultraLight);
  const toasts = useGameStore((s) => s.toasts);
  const towers = useGameStore((s) => s.towers);

  // Initialize pure Three.js engine once on mount
  useEffect(() => {
    if (!containerRef.current) return;
    const store = useGameStore.getState();
    const engine = new GameEngine(
      containerRef.current,
      {
        onClickSlot: (slotIdx) => {
          const st = useGameStore.getState();
          if (st.mode === 'build' && st.pendingBuildType) {
            wsClient.send({ type: 'tower_build', slotIdx, towerType: st.pendingBuildType });
            st.selectSlot(slotIdx);
          } else {
            st.selectSlot(slotIdx);
          }
        },
        onClickGround: (gx, gz, altKey) => {
          const st = useGameStore.getState();
          if (altKey) {
            wsClient.send({ type: 'coop_ping', kind: 'alert', gx, gz });
            return;
          }
          if (st.mode === 'rally' && st.selectedSlot !== null) {
            wsClient.send({ type: 'set_rally', slotIdx: st.selectedSlot, gx, gz });
            st.cancelMode();
          } else if (st.mode === 'ult' && st.pendingUltKind) {
            wsClient.send({ type: 'cast_ultimate', kind: st.pendingUltKind, gx, gz });
            st.cancelMode();
          } else if (st.mode === 'ping' && st.pendingPingKind) {
            wsClient.send({ type: 'coop_ping', kind: st.pendingPingKind, gx, gz });
            st.cancelMode();
          } else {
            st.selectSlot(null);
          }
        },
      },
      store.antialias,
      store.ultraLight,
    );
    engineRef.current = engine;
    wsClient.bindEngine(engine);

    return () => {
      wsClient.bindEngine(null);
      engine.dispose();
      engineRef.current = null;
    };
  }, []);

  // Update ultra-light pixelRatio dynamically
  useEffect(() => {
    engineRef.current?.setUltraLight(ultraLight);
  }, [ultraLight]);

  // Update range preview & rally road highlights
  useEffect(() => {
    const engine = engineRef.current;
    if (!engine) return;
    if (selectedSlot !== null) {
      const existing = towers.find((t) => t.slotIdx === selectedSlot);
      if (existing) {
        engine.setRangePreview(selectedSlot, existing.type, existing.level);
      } else if (mode === 'build' && pendingBuildType) {
        engine.setRangePreview(selectedSlot, pendingBuildType, '1');
      } else {
        engine.setRangePreview(null);
      }
    } else {
      engine.setRangePreview(null);
    }

    engine.setRallyHighlights(mode === 'rally' && selectedSlot !== null ? selectedSlot : null);
  }, [selectedSlot, mode, pendingBuildType, towers]);

  const toggleFullscreen = () => {
    if (!document.fullscreenElement) {
      document.documentElement.requestFullscreen?.().catch(() => {});
    } else {
      document.exitFullscreen?.().catch(() => {});
    }
  };

  // Global keyboard shortcuts matching design.md
  useEffect(() => {
    const isTyping = (el: EventTarget | null) => {
      if (!(el instanceof HTMLElement)) return false;
      const tag = el.tagName;
      return tag === 'INPUT' || tag === 'TEXTAREA' || el.isContentEditable;
    };

    const onKeyDown = (e: KeyboardEvent) => {
      if (isTyping(e.target)) return;
      engineRef.current?.setKey(e.code, true);
      if (e.repeat) return;

      const st = useGameStore.getState();
      if (e.code === 'Digit1') engineRef.current?.setCameraPreset(1);
      else if (e.code === 'Digit2') engineRef.current?.setCameraPreset(2);
      else if (e.code === 'Digit3') engineRef.current?.setCameraPreset(3);
      else if (e.code === 'KeyF') toggleFullscreen();
      else if (e.code === 'Escape') {
        st.cancelMode();
        st.selectSlot(null);
      } else if (e.code === 'KeyG' && st.phase !== 'lobby' && !st.isSolo) {
        wsClient.send({ type: 'send_gold', amount: 50 });
      } else if (e.code === 'KeyR' && st.selectedSlot !== null) {
        const t = st.towers.find((x) => x.slotIdx === st.selectedSlot);
        if (t && t.type === 'barracks') st.startRallyMode();
      } else if (e.code === 'Space' && (st.phase === 'prep' || st.phase === 'wave')) {
        e.preventDefault();
        // If Sync Window is active, instantly cast at sync center!
        if (st.syncWin) {
          const kind = st.syncWin.ultKind === 'carrot_rain' ? 'unicorn_storm' : 'carrot_rain';
          wsClient.send({ type: 'cast_ultimate', kind, gx: st.syncWin.gx, gz: st.syncWin.gz });
        } else {
          const kind = st.isSolo ? 'carrot_rain' : st.you === 1 ? 'carrot_rain' : 'unicorn_storm';
          st.startUltMode(kind);
        }
      }
    };

    const onKeyUp = (e: KeyboardEvent) => {
      engineRef.current?.setKey(e.code, false);
    };

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
    };
  }, []);

  return (
    <div className="relative w-screen h-screen overflow-hidden bg-slate-950">
      {/* Single WebGL Canvas Mount */}
      <div ref={containerRef} className="absolute inset-0 w-full h-full" />

      {/* Active Mode Hint Pill */}
      {phase !== 'lobby' && mode !== 'idle' && (
        <div className="fixed top-14 right-2 z-20 rounded-lg bg-sky-500 text-slate-950 font-extrabold text-xs px-3 py-1 shadow">
          {mode === 'build'
            ? 'Click ô trống để xây tháp (Esc hủy)'
            : mode === 'rally'
              ? 'Click dải đường xanh để đặt Rally (Esc hủy)'
              : mode === 'ult'
                ? 'Click vị trí tung Ultimate (Esc hủy)'
                : 'Click vị trí đặt Ping 3D (Esc hủy)'}
        </div>
      )}

      {/* Toasts */}
      {toasts.length > 0 && (
        <div className="fixed left-3 top-16 z-30 flex flex-col gap-1 pointer-events-none">
          {toasts.map((t) => (
            <div
              key={t.id}
              className={`rounded-lg px-3 py-1.5 text-xs font-semibold shadow-lg ${
                t.tone === 'warn'
                  ? 'bg-rose-600/90 text-white'
                  : t.tone === 'chat'
                    ? 'bg-slate-800/95 border border-emerald-400/50 text-emerald-100'
                    : 'bg-slate-900/90 border border-sky-400/40 text-sky-100'
              }`}
            >
              {t.text}
            </div>
          ))}
        </div>
      )}

      {phase === 'lobby' ? (
        <LobbyScreen />
      ) : (
        <>
          <TopHud onToggleFullscreen={toggleFullscreen} />
          <BossBar />
          <TowerPanel />
          <BottomHud />
        </>
      )}

      <EncyclopediaModal />
      <SettingsModal />
      <ChatModal />
      <EndGameModal />
    </div>
  );
}
