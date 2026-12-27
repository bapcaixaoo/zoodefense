import { useEffect, useRef } from 'react';
import { TOWER_DEFS, TOWER_ORDER, getTowerTier } from '@zoo/shared';
import { audioManager } from './engine/AudioManager';
import { GameEngine } from './engine/GameEngine';
import { wsClient } from './net/WsClient';
import { useGameStore } from './store/gameStore';
import { BossBar } from './ui/BossBar';
import { BottomHud } from './ui/BottomHud';
import { LobbyScreen } from './ui/LobbyScreen';
import { ChatModal, EncyclopediaModal, EndGameModal, SettingsModal } from './ui/Modals';
import { TechGatePanel } from './ui/TechGatePanel';
import { TopHud } from './ui/TopHud';
import { TowerPanel } from './ui/TowerPanel';

export default function App() {
  const containerRef = useRef<HTMLDivElement>(null);
  const engineRef = useRef<GameEngine | null>(null);

  const phase = useGameStore((s) => s.phase);
  const selectedSlot = useGameStore((s) => s.selectedSlot);
  const hoveredSlot = useGameStore((s) => s.hoveredSlot);
  const pendingBuildType = useGameStore((s) => s.pendingBuildType);
  const mode = useGameStore((s) => s.mode);
  const ultraLight = useGameStore((s) => s.ultraLight);
  const toasts = useGameStore((s) => s.toasts);
  const towers = useGameStore((s) => s.towers);
  const players = useGameStore((s) => s.players);
  const you = useGameStore((s) => s.you);
  const isSolo = useGameStore((s) => s.isSolo);

  useEffect(() => {
    if (!containerRef.current) return;
    const store = useGameStore.getState();
    const engine = new GameEngine(
      containerRef.current,
      {
        onClickSlot: (slotIdx, shiftKey) => {
          const st = useGameStore.getState();
          if (st.mode === 'build' && st.pendingBuildType) {
            const occupied = st.towers.some((t) => t.slotIdx === slotIdx);
            if (!occupied) {
              wsClient.send({ type: 'tower_build', slotIdx, towerType: st.pendingBuildType });
              if (!shiftKey) {
                st.selectSlot(slotIdx);
              }
            } else {
              st.selectSlot(slotIdx);
            }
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
        onRightClick: () => {
          const st = useGameStore.getState();
          if (st.mode !== 'idle') {
            st.cancelMode();
          } else if (st.selectedSlot !== null) {
            st.selectSlot(null);
          }
        },
        onHoverSlot: (slotIdx) => {
          useGameStore.getState().setHoveredSlot(slotIdx);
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

  useEffect(() => {
    engineRef.current?.setUltraLight(ultraLight);
  }, [ultraLight]);

  // Ghost Preview 3D + Potential Synergy Beams + Selected Tower Range Circle
  useEffect(() => {
    const engine = engineRef.current;
    if (!engine) return;
    const myGold = players[you - 1]?.gold ?? 0;

    if (mode === 'build' && pendingBuildType) {
      const affordable = myGold >= TOWER_DEFS[pendingBuildType].cost;
      engine.setBuildGhost(hoveredSlot, pendingBuildType, affordable, towers, you, isSolo);
      if (hoveredSlot === null) {
        engine.setRangePreview(null);
      }
    } else {
      engine.setBuildGhost(null, null, true, towers, you, isSolo);
      if (selectedSlot !== null) {
        const existing = towers.find((t) => t.slotIdx === selectedSlot);
        if (existing) {
          engine.setRangePreview(selectedSlot, existing.type, existing.level);
        } else {
          engine.setRangePreview(null);
        }
      } else {
        engine.setRangePreview(null);
      }
    }

    engine.setRallyHighlights(mode === 'rally' && selectedSlot !== null ? selectedSlot : null);
  }, [selectedSlot, hoveredSlot, mode, pendingBuildType, towers, players, you, isSolo]);

  const toggleFullscreen = () => {
    if (!document.fullscreenElement) {
      document.documentElement.requestFullscreen?.().catch(() => {});
    } else {
      document.exitFullscreen?.().catch(() => {});
    }
  };

  // Streamlined Laptop Hotkeys (no camera pan/rotate/preset clutter!)
  useEffect(() => {
    const isTyping = (el: EventTarget | null) => {
      if (!(el instanceof HTMLElement)) return false;
      const tag = el.tagName;
      return tag === 'INPUT' || tag === 'TEXTAREA' || el.isContentEditable;
    };

    const onKeyDown = (e: KeyboardEvent) => {
      if (isTyping(e.target) || e.repeat) return;
      audioManager.unlock();

      const st = useGameStore.getState();

      // Always-available global utilities
      if (e.code === 'KeyF') {
        toggleFullscreen();
        return;
      }
      if (e.code === 'KeyM') {
        const nextMuted = !st.bgmMuted;
        st.setBgm(st.bgmVolume, nextMuted);
        audioManager.setBgmMuted(nextMuted);
        return;
      }
      if (e.code === 'Escape') {
        st.cancelMode();
        st.selectSlot(null);
        return;
      }

      if (st.phase === 'lobby' || st.phase === 'won' || st.phase === 'lost') return;

      // 1-8: Instant tower blueprint pick!
      if (e.code.startsWith('Digit')) {
        const num = Number(e.code.slice(5));
        if (num >= 1 && num <= 8) {
          const towerType = TOWER_ORDER[num - 1];
          if (st.mode === 'build' && st.pendingBuildType === towerType) {
            st.cancelMode();
          } else {
            st.startBuildMode(towerType);
            audioManager.playSfx('click', 0.45);
          }
          return;
        }
      }

      // T: Toggle Global Tech & Gate Fortification panel
      if (e.code === 'KeyT') {
        st.toggleModal('tech');
        return;
      }

      // Enter: Call Wave Early / Ready Wave during prep
      if (e.code === 'Enter' && st.phase === 'prep') {
        e.preventDefault();
        wsClient.send({ type: 'ready_wave' });
        audioManager.playSfx('wave_horn', 0.7);
        return;
      }

      // G: Quick send +50G in Co-op
      if (e.code === 'KeyG' && !st.isSolo) {
        wsClient.send({ type: 'send_gold', amount: 50 });
        return;
      }

      // Space: Cast Ultimate or instantly trigger Sync Ultimate!
      if (e.code === 'Space') {
        e.preventDefault();
        if (st.syncWin) {
          const kind = st.syncWin.ultKind === 'carrot_rain' ? 'unicorn_storm' : 'carrot_rain';
          wsClient.send({ type: 'cast_ultimate', kind, gx: st.syncWin.gx, gz: st.syncWin.gz });
        } else if (st.isSolo) {
          const me = st.players[0];
          const kind = (me?.ultCd1 ?? 0) <= 0 ? 'carrot_rain' : 'unicorn_storm';
          st.startUltMode(kind);
        } else {
          st.startUltMode(st.you === 1 ? 'carrot_rain' : 'unicorn_storm');
        }
        return;
      }

      // Selected tower shortcuts: U / Q / E / R / X / Backspace
      if (st.selectedSlot !== null) {
        const tower = st.towers.find((t) => t.slotIdx === st.selectedSlot);
        if (!tower) return;
        const isOwner = st.isSolo || tower.owner === st.you;
        if (!isOwner) return;

        if (e.code === 'KeyR' && tower.type === 'barracks') {
          st.startRallyMode();
          return;
        }
        if (e.code === 'KeyX' || e.code === 'Backspace') {
          e.preventDefault();
          wsClient.send({ type: 'tower_sell', slotIdx: tower.slotIdx });
          st.selectSlot(null);
          return;
        }
        if (e.code === 'KeyU') {
          const tier = getTowerTier(tower.level);
          if (tier === 1) {
            wsClient.send({ type: 'tower_upgrade', slotIdx: tower.slotIdx, targetLevel: '2' });
          } else if (tier === 2) {
            st.pushToast('Chọn nhánh: nhấn [Q] nhánh 3A hoặc [E] nhánh 3B!', 'info');
          } else if (tier === 3) {
            const br = tower.level.endsWith('A') ? '4A' : '4B';
            wsClient.send({ type: 'tower_upgrade', slotIdx: tower.slotIdx, targetLevel: br });
          } else if (tier === 4) {
            const br = tower.level.endsWith('A') ? '5A' : '5B';
            wsClient.send({ type: 'tower_upgrade', slotIdx: tower.slotIdx, targetLevel: br });
          } else if (tier === 5) {
            wsClient.send({ type: 'tower_upgrade', slotIdx: tower.slotIdx, targetLevel: 'overclock' });
          }
          return;
        }
        if (tower.level === '2' && e.code === 'KeyQ') {
          wsClient.send({ type: 'tower_upgrade', slotIdx: tower.slotIdx, targetLevel: '3A' });
          return;
        }
        if (tower.level === '2' && e.code === 'KeyE') {
          wsClient.send({ type: 'tower_upgrade', slotIdx: tower.slotIdx, targetLevel: '3B' });
          return;
        }
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  return (
    <div className="relative w-screen h-screen overflow-hidden bg-slate-950">
      <div ref={containerRef} className="absolute inset-0 w-full h-full" />

      {phase !== 'lobby' && mode !== 'idle' && (
        <div className="fixed top-14 right-2 z-20 rounded-xl bg-sky-400 text-slate-950 font-extrabold text-xs px-3 py-1.5 shadow-lg">
          {mode === 'build'
            ? `Đặt [${pendingBuildType ? TOWER_DEFS[pendingBuildType].shortName : ''}] • Giữ Shift xây liên tiếp (Chuột phải / Esc hủy)`
            : mode === 'rally'
              ? 'Click dải đường xanh để đặt Rally (Esc hủy)'
              : mode === 'ult'
                ? 'Click vị trí tung Ultimate (Esc hủy)'
                : 'Click vị trí đặt Ping 3D (Esc hủy)'}
        </div>
      )}

      {toasts.length > 0 && (
        <div className="fixed left-3 top-16 z-30 flex flex-col gap-1 pointer-events-none">
          {toasts.map((t) => (
            <div
              key={t.id}
              className={`rounded-xl px-3 py-1.5 text-xs font-semibold shadow-lg ${
                t.tone === 'warn'
                  ? 'bg-rose-600/92 text-white'
                  : t.tone === 'chat'
                    ? 'bg-slate-800/95 border border-emerald-400/50 text-emerald-100'
                    : 'bg-slate-900/92 border border-sky-400/50 text-sky-100'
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
          <TechGatePanel />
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
