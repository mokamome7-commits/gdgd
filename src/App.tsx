import {useEffect, useRef, useState} from 'react';
import {GameHud} from './components/GameHud';
import {HangarModal} from './components/HangarModal';
import {InstallModal} from './components/InstallModal';
import {StatusModal} from './components/StatusModal';
import {TitleScreen} from './components/TitleScreen';
import {GameController} from './game/controller';
import {loadSaveData, purchaseUpgrade} from './game/storage';
import {
  BASE_BOMBS,
  BASE_PLAYER_HULL,
  ESCAPE_TARGET_METERS,
  type GameMode,
  type HudSnapshot,
  type SaveData,
  type UpgradeKey,
} from './game/types';
import {usePWAInstall} from './hooks/usePWAInstall';

const INITIAL_HUD: HudSnapshot = {
  phase: 'title',
  mode: 'escape',
  outcome: null,
  hp: BASE_PLAYER_HULL,
  maxHp: BASE_PLAYER_HULL,
  shield: false,
  score: 0,
  bestScore: 0,
  distance: 0,
  targetDistance: ESCAPE_TARGET_METERS,
  kills: 0,
  combo: 0,
  comboTimer: 0,
  weaponTier: 1,
  boostEnergy: 100,
  boosting: false,
  bombs: BASE_BOMBS,
  hordeThreat: 0.14,
  runScrap: 0,
  totalScrap: 0,
  elapsedSec: 0,
  damageTaken: 0,
  bossActive: false,
  bossHpRatio: 0,
  bossName: '',
  wave: 1,
  muted: false,
  alertText: '',
};

export default function App() {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const controllerRef = useRef<GameController | null>(null);

  const [save, setSave] = useState<SaveData>(() => loadSaveData());
  const [hud, setHud] = useState<HudSnapshot>(INITIAL_HUD);
  const [mode, setMode] = useState<GameMode>('escape');
  const [showHangar, setShowHangar] = useState(false);
  const [showInstall, setShowInstall] = useState(false);

  const {isInstallable, isInstalled, isIOS, promptInstall} = usePWAInstall();

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const initialSave = loadSaveData();
    setSave(initialSave);

    const ctrl = new GameController(canvas, initialSave, {
      onHudUpdate: (snapshot) => setHud(snapshot),
      onSaveUpdate: (nextSave) => setSave(nextSave),
    });
    controllerRef.current = ctrl;

    // Support ?autostart=1 for direct testing
    const params = new URLSearchParams(window.location.search);
    if (params.get('autostart') === '1') {
      ctrl.startGame('escape');
    }

    return () => {
      ctrl.destroy();
      controllerRef.current = null;
    };
  }, []);

  const handleModeChange = (nextMode: GameMode) => {
    setMode(nextMode);
    controllerRef.current?.setMode(nextMode);
  };

  const handleStart = () => {
    setShowHangar(false);
    setShowInstall(false);
    controllerRef.current?.startGame(mode);
  };

  const handleUpgrade = (key: UpgradeKey) => {
    const next = purchaseUpgrade(save, key);
    if (!next) return;
    setSave(next);
    controllerRef.current?.updateSave(next);
  };

  const handleInstallClick = async () => {
    if (isInstallable) {
      const ok = await promptInstall();
      if (ok) setShowInstall(false);
    }
  };

  return (
    <main className="relative w-full h-full overflow-hidden bg-[#16191c]">
      <canvas
        ref={canvasRef}
        data-testid="game-canvas"
        aria-label="DEAD AIR ゲーム画面"
        className="block w-full h-full touch-none"
      />

      {hud.phase === 'title' && (
        <TitleScreen
          mode={mode}
          save={save}
          onModeChange={handleModeChange}
          onStart={handleStart}
          onOpenHangar={() => setShowHangar(true)}
          onOpenInstall={() => setShowInstall(true)}
          isInstalled={isInstalled}
        />
      )}

      {(hud.phase === 'playing' || hud.phase === 'paused') && (
        <GameHud
          hud={hud}
          onTogglePause={() => controllerRef.current?.togglePause()}
          onRestart={() => controllerRef.current?.startGame(mode)}
          onToggleMute={() => controllerRef.current?.toggleMute()}
          onTriggerBomb={() => controllerRef.current?.triggerBomb()}
          onBoostStart={() => controllerRef.current?.setTouchBoost(true)}
          onBoostEnd={() => controllerRef.current?.setTouchBoost(false)}
        />
      )}

      {(hud.phase === 'paused' || hud.phase === 'gameover') && (
        <StatusModal
          hud={hud}
          onResume={() => controllerRef.current?.togglePause()}
          onRestart={() => controllerRef.current?.startGame(mode)}
          onTitle={() => controllerRef.current?.returnToTitle()}
          onOpenHangar={() => setShowHangar(true)}
        />
      )}

      {showHangar && (
        <HangarModal
          save={save}
          onUpgrade={handleUpgrade}
          onClose={() => setShowHangar(false)}
        />
      )}

      {showInstall && (
        <InstallModal
          isInstallable={isInstallable}
          isIOS={isIOS}
          onPromptInstall={handleInstallClick}
          onClose={() => setShowInstall(false)}
        />
      )}
    </main>
  );
}
