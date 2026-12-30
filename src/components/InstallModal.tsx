import {Download, X} from 'lucide-react';

interface InstallModalProps {
  isInstallable: boolean;
  isIOS: boolean;
  onPromptInstall: () => void;
  onClose: () => void;
}

export function InstallModal({
  isInstallable,
  isIOS,
  onPromptInstall,
  onClose,
}: InstallModalProps) {
  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center p-4 bg-black/72">
      <div
        className="w-full max-w-sm rounded-xl border border-[#ebe3d2]/25 p-5 flex flex-col gap-4 shadow-2xl"
        style={{backgroundColor: '#181c20'}}
        role="dialog"
        aria-modal="true"
        aria-label="スマホにアプリを追加"
      >
        <div className="flex items-center justify-between">
          <h2 className="font-display text-lg font-extrabold text-[#f2efe9]">
            スマホに追加（iOS / Android）
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="閉じる"
            className="w-10 h-10 rounded-lg border border-[#ebe3d2]/20 flex items-center justify-center text-[#c9c2b5] hover:text-[#f2efe9]"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {isInstallable ? (
          <div className="flex flex-col gap-3">
            <p className="text-sm text-[#d6cec0] leading-relaxed">
              ホーム画面に追加すると、全画面かつオフライン対応でアプリのように快適に遊べます。
            </p>
            <button
              type="button"
              onClick={onPromptInstall}
              className="min-h-[46px] flex items-center justify-center gap-2 rounded-lg bg-[#e89a2c] hover:bg-[#f0a940] text-[#14171a] font-bold text-sm"
            >
              <Download className="w-4 h-4" aria-hidden="true" />
              <span>アプリをインストール</span>
            </button>
          </div>
        ) : (
          <div className="flex flex-col gap-3 text-sm text-[#d6cec0] leading-relaxed">
            <div className={isIOS ? 'text-[#f2efe9]' : ''}>
              <p className="font-bold text-[#f5b841] text-xs mb-1">iPhone / iPad（Safari）</p>
              <p className="text-xs leading-relaxed">
                1. 画面下の「共有」ボタンをタップ<br />
                2. 「ホーム画面に追加」を選択して完了
              </p>
            </div>
            <div className="pt-2 border-t border-[#ebe3d2]/12">
              <p className="font-bold text-[#f5b841] text-xs mb-1">Android（Chrome）</p>
              <p className="text-xs leading-relaxed">
                1. 右上メニュー「⋮」をタップ<br />
                2. 「アプリをインストール」または「ホーム画面に追加」
              </p>
            </div>
          </div>
        )}

        <p className="text-[11px] text-[#a6a29a] leading-relaxed pt-2 border-t border-[#ebe3d2]/12">
          ※この環境ではネイティブの .ipa / .apk バイナリは直接ビルドできないため、ホーム画面追加対応（PWA）と、ローカルの Xcode / Android Studio 用 Capacitor 設定ファイル（capacitor.config.ts）を用意しています。
        </p>

        <button
          type="button"
          onClick={onClose}
          className="min-h-[44px] w-full rounded-lg border border-[#ebe3d2]/25 text-sm font-bold text-[#f2efe9] hover:bg-[#2a3036]"
        >
          閉じる
        </button>
      </div>
    </div>
  );
}
