import {Smartphone, Wrench} from 'lucide-react';
import type {GameMode, SaveData} from '../game/types';

interface TitleScreenProps {
  mode: GameMode;
  save: SaveData;
  onModeChange: (mode: GameMode) => void;
  onStart: () => void;
  onOpenHangar: () => void;
  onOpenInstall: () => void;
  isInstalled: boolean;
}

export function TitleScreen({
  mode,
  save,
  onModeChange,
  onStart,
  onOpenHangar,
  onOpenInstall,
  isInstalled,
}: TitleScreenProps) {
  return (
    <div className="fixed inset-0 z-20 flex flex-col items-center justify-between px-5 py-7 sm:py-10 pointer-events-none">
      {/* Subtle top-to-bottom readability scrim over negative space */}
      <div
        className="pointer-events-none fixed inset-0 -z-10"
        style={{
          background:
            'linear-gradient(180deg, rgba(16,18,20,0.72) 0%, rgba(16,18,20,0.18) 44%, rgba(16,18,20,0.82) 100%)',
        }}
      />

      {/* Top region: Custom inline SVG title emblem */}
      <div className="flex flex-col items-center gap-3 mt-4 sm:mt-8 pointer-events-auto">
        <svg
          viewBox="0 0 420 118"
          className="w-[300px] sm:w-[400px] h-auto"
          role="img"
          aria-label="DEAD AIR"
        >
          {/* Aviation wing crest */}
          <path d="M18 32 L134 32 L144 42 L34 42 Z" fill="#e89a2c" opacity="0.92" />
          <path d="M402 32 L286 32 L276 42 L386 42 Z" fill="#e89a2c" opacity="0.92" />
          <path d="M210 10 L218 28 L234 40 L218 40 L218 52 L202 52 L202 40 L186 40 L202 28 Z" fill="#f2efe9" stroke="#16191c" strokeWidth="3" />

          {/* Main title lettering */}
          <text
            x="210"
            y="92"
            textAnchor="middle"
            fontFamily="Archivo, Noto Sans JP, sans-serif"
            fontWeight="800"
            fontSize="64"
            letterSpacing="6"
            fill="#f2efe9"
            stroke="#14171a"
            strokeWidth="8"
            style={{paintOrder: 'stroke fill'}}
          >
            DEAD AIR
          </text>
          <rect x="86" y="102" width="248" height="4" fill="#d94136" />
        </svg>

        <p className="text-sm sm:text-base font-bold tracking-wider text-[#e9e3d5] hud-text-shadow-sm">
          戦闘機ゾンビ脱出ミッション
        </p>

        {/* Quiet unboxed best record line */}
        {(save.bestScore > 0 || save.bestDistance > 0) && (
          <div className="flex items-center gap-2 text-xs sm:text-sm text-[#d6cec0] font-mono-num">
            <span>最高 {save.bestScore.toLocaleString()}</span>
            <span aria-hidden="true">·</span>
            <span>最長 {save.bestDistance.toLocaleString()}m</span>
            <span aria-hidden="true">·</span>
            <span>資材 {save.scrap}</span>
          </div>
        )}
      </div>

      {/* Bottom region: Focused action stack + control hint */}
      <div className="w-full max-w-sm flex flex-col items-center gap-3 pointer-events-auto mb-2">
        {/* Mode selector */}
        <div
          className="grid grid-cols-2 w-full p-1 rounded-lg border border-[#ebe3d2]/20"
          style={{backgroundColor: 'rgba(18, 22, 25, 0.9)'}}
          role="group"
          aria-label="ゲームモード"
        >
          <button
            type="button"
            onClick={() => onModeChange('escape')}
            className={`min-h-[40px] rounded-md text-xs sm:text-sm font-bold whitespace-nowrap transition-colors ${
              mode === 'escape'
                ? 'bg-[#e89a2c] text-[#14171a]'
                : 'text-[#c9c2b5] hover:text-[#f2efe9]'
            }`}
          >
            脱出 3,000m
          </button>
          <button
            type="button"
            onClick={() => onModeChange('endless')}
            className={`min-h-[40px] rounded-md text-xs sm:text-sm font-bold whitespace-nowrap transition-colors ${
              mode === 'endless'
                ? 'bg-[#e89a2c] text-[#14171a]'
                : 'text-[#c9c2b5] hover:text-[#f2efe9]'
            }`}
          >
            エンドレス
          </button>
        </div>

        {/* Primary CTA */}
        <button
          type="button"
          data-start="true"
          onClick={onStart}
          className="w-full min-h-[54px] rounded-lg bg-[#d94136] hover:bg-[#e54f44] active:scale-[0.98] text-[#fff8f3] font-display text-lg font-extrabold tracking-widest shadow-[0_6px_0_#7f1f18,0_12px_28px_rgba(0,0,0,0.5)] transition-transform whitespace-nowrap focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#f5c062]"
        >
          出撃する
        </button>

        {/* Secondary actions row (<= 3 menu actions total) */}
        <div className={`grid w-full gap-2 ${isInstalled ? 'grid-cols-1' : 'grid-cols-2'}`}>
          <button
            type="button"
            onClick={onOpenHangar}
            className="min-h-[44px] flex items-center justify-center gap-2 rounded-lg border border-[#ebe3d2]/25 text-xs sm:text-sm font-bold text-[#f2efe9] hover:bg-[#2a3036] transition-colors whitespace-nowrap"
            style={{backgroundColor: 'rgba(18, 22, 25, 0.9)'}}
          >
            <Wrench className="w-4 h-4 text-[#e89a2c]" aria-hidden="true" />
            <span>機体強化</span>
          </button>
          {!isInstalled && (
            <button
              type="button"
              onClick={onOpenInstall}
              className="min-h-[44px] flex items-center justify-center gap-2 rounded-lg border border-[#ebe3d2]/25 text-xs sm:text-sm font-bold text-[#f2efe9] hover:bg-[#2a3036] transition-colors whitespace-nowrap"
              style={{backgroundColor: 'rgba(18, 22, 25, 0.9)'}}
            >
              <Smartphone className="w-4 h-4 text-[#e89a2c]" aria-hidden="true" />
              <span>アプリ追加</span>
            </button>
          )}
        </div>

        {/* Flat borderless control hint */}
        <p className="text-[11px] sm:text-xs text-[#cfc8ba] text-center tracking-wide pt-1 hud-text-shadow-sm">
          ドラッグ / WASD 移動 · Shift ブースト · B 爆弾 · P 停止
        </p>
      </div>
    </div>
  );
}
