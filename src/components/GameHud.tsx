import {Bomb, Flame, Pause, RotateCcw, Volume2, VolumeX} from 'lucide-react';
import type {HudSnapshot} from '../game/types';

interface GameHudProps {
  hud: HudSnapshot;
  onTogglePause: () => void;
  onRestart: () => void;
  onToggleMute: () => void;
  onTriggerBomb: () => void;
  onBoostStart: () => void;
  onBoostEnd: () => void;
}

export function GameHud({
  hud,
  onTogglePause,
  onRestart,
  onToggleMute,
  onTriggerBomb,
  onBoostStart,
  onBoostEnd,
}: GameHudProps) {
  const escapeProgress =
    hud.mode === 'escape' ? Math.min(100, (hud.distance / hud.targetDistance) * 100) : 0;

  return (
    <div className="fixed inset-0 z-10 pointer-events-none flex flex-col justify-between p-3 sm:p-4">
      {/* Top Row: Left Hull/Score Cluster, Right Distance/Controls Cluster */}
      <div className="flex items-start justify-between gap-2">
        {/* Top-Left Cluster: Vitality Sockets + Score/Combo */}
        <div
          className="rounded-lg border border-[#ebe3d2]/20 px-3 py-2 flex flex-col gap-1.5"
          style={{backgroundColor: 'rgba(18, 22, 25, 0.86)'}}
        >
          <div className="flex items-center gap-1.5" aria-label={`機体耐久 ${hud.hp}/${hud.maxHp}`}>
            <span className="text-[10px] font-bold tracking-wider text-[#b5ae9f] mr-0.5">HP</span>
            {Array.from({length: hud.maxHp}).map((_, idx) => {
              const filled = idx < hud.hp;
              return (
                <svg
                  key={idx}
                  viewBox="0 0 24 24"
                  className="w-4 h-4 sm:w-[18px] sm:h-[18px]"
                  aria-hidden="true"
                >
                  <path
                    d="M12 2 L21 7 L19 18 L12 22 L5 18 L3 7 Z"
                    fill={filled ? '#d94136' : 'rgba(255,255,255,0.08)'}
                    stroke={filled ? '#ffd1cc' : 'rgba(235,227,210,0.35)'}
                    strokeWidth="2"
                  />
                  {filled && (
                    <path d="M12 5 L17 8 L12 12 L7 8 Z" fill="#ff8f85" opacity="0.7" />
                  )}
                </svg>
              );
            })}
            {hud.shield && (
              <svg viewBox="0 0 24 24" className="w-4 h-4 sm:w-[18px] sm:h-[18px] ml-0.5" aria-label="シールド有効">
                <circle cx="12" cy="12" r="9" fill="rgba(116,212,178,0.28)" stroke="#74d4b2" strokeWidth="2.5" />
                <circle cx="10" cy="9" r="2.2" fill="#d8fff1" />
              </svg>
            )}
          </div>

          <div className="flex items-baseline gap-3">
            <div className="flex flex-col">
              <span className="text-[10px] tracking-wider text-[#a6a29a] leading-none">SCORE</span>
              <span
                className="font-mono-num text-lg sm:text-2xl font-bold text-[#f2efe9] leading-tight"
                data-testid="hud-score"
              >
                {hud.score.toLocaleString()}
              </span>
            </div>
            {hud.combo >= 2 && (
              <span className="font-mono-num text-xs sm:text-sm font-bold text-[#f5b841]">
                {hud.combo}x
              </span>
            )}
          </div>

          <div className="flex items-center gap-2 text-[11px] font-mono-num text-[#cfc8ba]">
            <span>Lv.{hud.weaponTier}</span>
            <span aria-hidden="true">·</span>
            <span>撃破 {hud.kills}</span>
            <span aria-hidden="true">·</span>
            <span>資材 +{hud.runScrap}</span>
          </div>
        </div>

        {/* Top-Right Cluster: Distance + Utility Buttons */}
        <div className="flex flex-col items-end gap-2">
          <div className="flex items-center gap-1.5 pointer-events-auto">
            <button
              type="button"
              tabIndex={-1}
              onClick={(e) => {
                e.currentTarget.blur();
                onToggleMute();
              }}
              aria-label={hud.muted ? '音声オン' : 'ミュート'}
              className="w-10 h-10 sm:w-9 sm:h-9 rounded-lg border border-[#ebe3d2]/20 flex items-center justify-center text-[#f2efe9] hover:bg-[#2a3036] transition-colors"
              style={{backgroundColor: 'rgba(18, 22, 25, 0.86)'}}
            >
              {hud.muted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
            </button>
            <button
              type="button"
              tabIndex={-1}
              onClick={(e) => {
                e.currentTarget.blur();
                onRestart();
              }}
              aria-label="やり直し"
              className="w-10 h-10 sm:w-9 sm:h-9 rounded-lg border border-[#ebe3d2]/20 flex items-center justify-center text-[#f2efe9] hover:bg-[#2a3036] transition-colors"
              style={{backgroundColor: 'rgba(18, 22, 25, 0.86)'}}
            >
              <RotateCcw className="w-4 h-4" />
            </button>
            <button
              type="button"
              tabIndex={-1}
              onClick={(e) => {
                e.currentTarget.blur();
                onTogglePause();
              }}
              aria-label="一時停止"
              className="w-10 h-10 sm:w-9 sm:h-9 rounded-lg border border-[#ebe3d2]/20 flex items-center justify-center text-[#f2efe9] hover:bg-[#2a3036] transition-colors"
              style={{backgroundColor: 'rgba(18, 22, 25, 0.86)'}}
            >
              <Pause className="w-4 h-4" />
            </button>
          </div>

          <div
            className="rounded-lg border border-[#ebe3d2]/20 px-3 py-1.5 text-right min-w-[116px]"
            style={{backgroundColor: 'rgba(18, 22, 25, 0.86)'}}
          >
            <div className="flex items-baseline justify-end gap-1">
              <span className="text-[10px] tracking-wider text-[#a6a29a]">
                {hud.mode === 'escape' ? '脱出' : '距離'}
              </span>
              <span
                className="font-mono-num text-base sm:text-xl font-bold text-[#f5b841] leading-none"
                data-testid="hud-distance"
              >
                {hud.distance.toLocaleString()}m
              </span>
            </div>
            {hud.mode === 'escape' && (
              <div className="mt-1 w-full h-1.5 rounded-full bg-[#ffffff1a] overflow-hidden">
                <div
                  className="h-full bg-[#e89a2c] transition-all duration-150"
                  style={{width: `${escapeProgress}%`}}
                />
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Boss HP bar or Transient Alert */}
      <div className="fixed top-[132px] sm:top-4 left-1/2 -translate-x-1/2 flex flex-col items-center gap-1.5 w-[min(360px,86vw)] pointer-events-none">
        {hud.bossActive && (
          <div
            className="w-full rounded-lg border border-[#e89a2c]/55 px-3 py-1.5"
            style={{backgroundColor: 'rgba(20, 16, 14, 0.92)'}}
          >
            <div className="flex items-center justify-between text-[11px] font-bold text-[#fde68a] mb-1">
              <span>{hud.bossName}</span>
              <span className="font-mono-num">{Math.round(hud.bossHpRatio * 100)}%</span>
            </div>
            <div className="w-full h-2 rounded bg-[#ffffff1a] overflow-hidden">
              <div
                className="h-full bg-[#d94136] transition-all duration-100"
                style={{width: `${Math.max(0, Math.min(100, hud.bossHpRatio * 100))}%`}}
              />
            </div>
          </div>
        )}

        {hud.alertText && (
          <div
            className="px-3 py-1 rounded text-xs sm:text-sm font-bold text-[#fde68a] border border-[#e89a2c]/45 hud-text-shadow-sm whitespace-nowrap"
            style={{backgroundColor: 'rgba(22, 18, 15, 0.9)'}}
          >
            {hud.alertText}
          </div>
        )}
      </div>

      {/* Bottom Row: Left Boost/Horde meter, Right Touch Action Buttons */}
      <div className="flex items-end justify-between gap-2 pb-1">
        {/* Bottom-Left: Boost Energy & Horde Proximity */}
        <div
          className="rounded-lg border border-[#ebe3d2]/20 px-3 py-2 w-[156px] sm:w-[190px]"
          style={{backgroundColor: 'rgba(18, 22, 25, 0.86)'}}
        >
          <div className="flex items-center justify-between text-[10px] font-bold text-[#c9c2b5] mb-1">
            <span>ブースト</span>
            <span className="font-mono-num">{hud.boostEnergy}%</span>
          </div>
          <div className="w-full h-2 rounded bg-[#ffffff1a] overflow-hidden">
            <div
              className="h-full transition-all duration-75"
              style={{
                width: `${hud.boostEnergy}%`,
                backgroundColor: hud.boosting ? '#fff1b8' : '#e89a2c',
              }}
            />
          </div>

          <div className="flex items-center justify-between text-[10px] font-bold mt-2 mb-1">
            <span className={hud.hordeThreat > 0.65 ? 'text-[#ff8f85]' : 'text-[#b5ae9f]'}>
              ゾンビ接近度
            </span>
            <span
              className={`font-mono-num ${hud.hordeThreat > 0.65 ? 'text-[#ff8f85]' : 'text-[#c9c2b5]'}`}
            >
              {Math.round(hud.hordeThreat * 100)}%
            </span>
          </div>
          <div className="w-full h-1.5 rounded bg-[#ffffff1a] overflow-hidden">
            <div
              className="h-full transition-all duration-100"
              style={{
                width: `${Math.round(hud.hordeThreat * 100)}%`,
                backgroundColor: hud.hordeThreat > 0.65 ? '#d94136' : '#9c6e46',
              }}
            />
          </div>
        </div>

        {/* Bottom-Right: Thumb-zone action controls (works on mobile & desktop!) */}
        <div className="flex items-end gap-2 pointer-events-auto">
          <button
            type="button"
            tabIndex={-1}
            onClick={(e) => {
              e.currentTarget.blur();
              onTriggerBomb();
            }}
            disabled={hud.bombs <= 0}
            aria-label={`EMP爆弾 残り${hud.bombs}`}
            className={`w-[58px] h-[58px] sm:w-[62px] sm:h-[62px] rounded-full border-2 flex flex-col items-center justify-center gap-0.5 font-bold transition-transform active:scale-95 ${
              hud.bombs > 0
                ? 'border-[#e89a2c] text-[#f2efe9]'
                : 'border-[#ebe3d2]/20 text-[#857f74] opacity-60'
            }`}
            style={{backgroundColor: 'rgba(20, 24, 28, 0.92)'}}
          >
            <Bomb className="w-5 h-5 text-[#f5b841]" aria-hidden="true" />
            <span className="font-mono-num text-[11px] leading-none">×{hud.bombs}</span>
          </button>

          <button
            type="button"
            tabIndex={-1}
            onPointerDown={(e) => {
              e.preventDefault();
              onBoostStart();
            }}
            onPointerUp={onBoostEnd}
            onPointerLeave={onBoostEnd}
            onPointerCancel={onBoostEnd}
            aria-label="アフターバーナー ブースト"
            className={`w-[68px] h-[68px] sm:w-[72px] sm:h-[72px] rounded-full border-2 flex flex-col items-center justify-center gap-0.5 font-bold transition-transform active:scale-95 ${
              hud.boosting
                ? 'border-[#fff1b8] text-[#14171a] bg-[#e89a2c]'
                : 'border-[#d94136] text-[#f2efe9]'
            }`}
            style={hud.boosting ? undefined : {backgroundColor: 'rgba(30, 20, 18, 0.92)'}}
          >
            <Flame className="w-6 h-6" aria-hidden="true" />
            <span className="text-[10px] leading-none tracking-wide">BOOST</span>
          </button>
        </div>
      </div>
    </div>
  );
}
