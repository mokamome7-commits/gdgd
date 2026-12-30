import {Wrench} from 'lucide-react';
import type {HudSnapshot} from '../game/types';

interface StatusModalProps {
  hud: HudSnapshot;
  onResume: () => void;
  onRestart: () => void;
  onTitle: () => void;
  onOpenHangar: () => void;
}

export function StatusModal({
  hud,
  onResume,
  onRestart,
  onTitle,
  onOpenHangar,
}: StatusModalProps) {
  if (hud.phase === 'paused') {
    return (
      <div className="fixed inset-0 z-30 flex items-center justify-center p-4 bg-black/60">
        <div
          className="w-full max-w-xs rounded-xl border border-[#ebe3d2]/25 p-6 flex flex-col gap-4 shadow-2xl"
          style={{backgroundColor: '#181c20'}}
          role="dialog"
          aria-modal="true"
          aria-label="一時停止"
        >
          <h2 className="font-display text-2xl font-extrabold text-center tracking-wide text-[#f2efe9]">
            一時停止
          </h2>
          <div className="grid grid-cols-2 gap-3 text-center py-2 border-y border-[#ebe3d2]/12">
            <div>
              <div className="text-[10px] text-[#a6a29a]">距離</div>
              <div className="font-mono-num text-lg font-bold text-[#f5b841]">{hud.distance.toLocaleString()}m</div>
            </div>
            <div>
              <div className="text-[10px] text-[#a6a29a]">スコア</div>
              <div className="font-mono-num text-lg font-bold text-[#f2efe9]">{hud.score.toLocaleString()}</div>
            </div>
          </div>
          <div className="flex flex-col gap-2">
            <button
              type="button"
              onClick={onResume}
              className="min-h-[46px] rounded-lg bg-[#e89a2c] hover:bg-[#f0a940] text-[#14171a] font-bold text-sm"
            >
              再開する
            </button>
            <button
              type="button"
              onClick={onRestart}
              className="min-h-[44px] rounded-lg border border-[#ebe3d2]/25 text-[#f2efe9] hover:bg-[#2a3036] font-bold text-sm"
            >
              最初から出撃
            </button>
            <button
              type="button"
              onClick={onTitle}
              className="min-h-[42px] rounded-lg text-[#c9c2b5] hover:text-[#f2efe9] font-bold text-xs"
            >
              タイトルへ戻る
            </button>
          </div>
        </div>
      </div>
    );
  }

  if (hud.phase !== 'gameover') return null;

  const isVictory = hud.outcome === 'victory';

  return (
    <div className="fixed inset-0 z-30 flex items-center justify-center p-4 bg-black/68">
      <div
        className="w-full max-w-sm rounded-xl border p-6 flex flex-col gap-4 shadow-2xl"
        style={{
          backgroundColor: '#181c20',
          borderColor: isVictory ? 'rgba(232,154,44,0.55)' : 'rgba(217,65,54,0.5)',
        }}
        role="dialog"
        aria-modal="true"
        aria-label={isVictory ? '脱出成功' : '撃墜'}
      >
        <div className="text-center">
          <h2
            className="font-display text-3xl font-extrabold tracking-wide"
            style={{color: isVictory ? '#f5b841' : '#f06458'}}
          >
            {isVictory ? '脱出成功！' : '撃墜された'}
          </h2>
          <p className="text-xs text-[#c9c2b5] mt-1">
            {isVictory ? '安全圏への到達を確認。報酬を獲得した。' : 'ホードの包囲網を突破できなかった。'}
          </p>
        </div>

        <div className="grid grid-cols-3 gap-2 text-center py-3 border-y border-[#ebe3d2]/12">
          <div>
            <div className="text-[10px] text-[#a6a29a]">スコア</div>
            <div className="font-mono-num text-lg font-bold text-[#f2efe9]">{hud.score.toLocaleString()}</div>
          </div>
          <div>
            <div className="text-[10px] text-[#a6a29a]">到達距離</div>
            <div className="font-mono-num text-lg font-bold text-[#f5b841]">{hud.distance.toLocaleString()}m</div>
          </div>
          <div>
            <div className="text-[10px] text-[#a6a29a]">獲得資材</div>
            <div className="font-mono-num text-lg font-bold text-[#74d4b2]">+{hud.runScrap}</div>
          </div>
        </div>

        <div className="flex items-center justify-center gap-3 text-xs text-[#c9c2b5] font-mono-num">
          <span>撃破 {hud.kills}</span>
          <span aria-hidden="true">·</span>
          <span>最高 {hud.bestScore.toLocaleString()}</span>
          <span aria-hidden="true">·</span>
          <span>{Math.floor(hud.elapsedSec)}秒</span>
        </div>

        <div className="flex flex-col gap-2">
          <button
            type="button"
            data-start="true"
            onClick={onRestart}
            className="min-h-[48px] rounded-lg bg-[#d94136] hover:bg-[#e54f44] text-[#fff8f3] font-bold text-base tracking-wide"
          >
            {isVictory ? 'もう一度出撃' : 'リトライ'}
          </button>
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={onOpenHangar}
              className="min-h-[44px] flex items-center justify-center gap-1.5 rounded-lg border border-[#ebe3d2]/25 text-[#f2efe9] hover:bg-[#2a3036] font-bold text-xs"
            >
              <Wrench className="w-3.5 h-3.5 text-[#e89a2c]" aria-hidden="true" />
              <span>機体強化</span>
            </button>
            <button
              type="button"
              onClick={onTitle}
              className="min-h-[44px] rounded-lg border border-[#ebe3d2]/25 text-[#c9c2b5] hover:text-[#f2efe9] hover:bg-[#2a3036] font-bold text-xs"
            >
              タイトルへ
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
