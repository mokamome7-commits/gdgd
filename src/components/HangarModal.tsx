import {X} from 'lucide-react';
import {getUpgradeCost} from '../game/engineLogic';
import {MAX_UPGRADE_LEVEL, type SaveData, type UpgradeKey} from '../game/types';

interface HangarModalProps {
  save: SaveData;
  onUpgrade: (key: UpgradeKey) => void;
  onClose: () => void;
}

const ITEMS: Array<{key: UpgradeKey; label: string; effect: string}> = [
  {key: 'hull', label: '機体装甲', effect: '最大HP +1（上限6）'},
  {key: 'weapon', label: '主翼兵装', effect: '弾丸の威力 +16%'},
  {key: 'boost', label: '推進機関', effect: 'ブースト回復・持続向上'},
];

export function HangarModal({save, onUpgrade, onClose}: HangarModalProps) {
  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center p-4 bg-black/72">
      <div
        className="w-full max-w-sm rounded-xl border border-[#ebe3d2]/25 p-5 flex flex-col gap-4 shadow-2xl"
        style={{backgroundColor: '#181c20'}}
        role="dialog"
        aria-modal="true"
        aria-label="機体強化"
      >
        <div className="flex items-center justify-between">
          <div>
            <h2 className="font-display text-xl font-extrabold text-[#f2efe9]">機体強化</h2>
            <p className="text-xs font-mono-num text-[#f5b841] mt-0.5">保有資材: {save.scrap}</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="閉じる"
            className="w-10 h-10 rounded-lg border border-[#ebe3d2]/20 flex items-center justify-center text-[#c9c2b5] hover:text-[#f2efe9]"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="flex flex-col divide-y divide-[#ebe3d2]/12">
          {ITEMS.map((item) => {
            const level = save.upgrades[item.key];
            const maxed = level >= MAX_UPGRADE_LEVEL;
            const cost = getUpgradeCost(item.key, level);
            const canBuy = !maxed && save.scrap >= cost;
            return (
              <div key={item.key} className="py-3 flex items-center justify-between gap-3">
                <div className="min-w-0">
                  <div className="flex items-baseline gap-2">
                    <span className="font-bold text-sm text-[#f2efe9]">{item.label}</span>
                    <span className="font-mono-num text-xs text-[#a6a29a]">
                      Lv.{level}/{MAX_UPGRADE_LEVEL}
                    </span>
                  </div>
                  <p className="text-xs text-[#a6a29a] mt-0.5">{item.effect}</p>
                </div>
                <button
                  type="button"
                  disabled={!canBuy}
                  onClick={() => onUpgrade(item.key)}
                  className={`min-h-[40px] min-w-[84px] px-3 rounded-lg text-xs font-bold font-mono-num whitespace-nowrap transition-colors ${
                    maxed
                      ? 'bg-[#2a3036] text-[#857f74]'
                      : canBuy
                        ? 'bg-[#e89a2c] hover:bg-[#f0a940] text-[#14171a]'
                        : 'bg-[#262b30] text-[#857f74]'
                  }`}
                >
                  {maxed ? 'MAX' : `${cost}`}
                </button>
              </div>
            );
          })}
        </div>

        <button
          type="button"
          onClick={onClose}
          className="min-h-[44px] w-full rounded-lg border border-[#ebe3d2]/25 text-sm font-bold text-[#f2efe9] hover:bg-[#2a3036]"
        >
          戻る
        </button>
      </div>
    </div>
  );
}
