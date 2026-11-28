import React, { useState } from 'react';
import {
  Check,
  CheckCircle2,
  Copy,
  Download,
  FolderArchive,
  Share,
  Smartphone,
  Terminal,
  WifiOff,
} from 'lucide-react';
import { getDirection, getUiCopy } from '../game/i18n/translations';
import type { Language } from '../game/types';
import { useOnlineStatus, usePWAInstall } from '../hooks/usePWAInstall';
import { GothicBackdrop, GothicCloseButton, GothicDivider, GothicPanel } from './GothicFrame';

export const OfflineIndicator: React.FC<{ language: Language }> = ({ language }) => {
  const isOnline = useOnlineStatus();
  if (isOnline) return null;

  const copy = getUiCopy(language);
  const dir = getDirection(language);

  return (
    <div
      dir={dir}
      className="fixed bottom-3 left-3 z-50 pointer-events-none flex items-center gap-2 rounded-[2px] border border-[#c9a66b]/50 bg-[#120d08]/95 px-3 py-1.5 text-xs font-medium text-[#ead3a8] shadow-lg"
    >
      <WifiOff className="w-3.5 h-3.5 text-[#c9a66b] shrink-0" />
      <span>{copy.hudOffline}</span>
    </div>
  );
};

export const PWAInstallButton: React.FC<{
  language: Language;
  onOpenModal?: () => void;
}> = ({ language, onOpenModal }) => {
  const { isInstallable, isInstalled, isIOS, promptInstall } = usePWAInstall();
  const [showIOSGuide, setShowIOSGuide] = useState(false);
  const copy = getUiCopy(language);
  const dir = getDirection(language);

  if (isInstalled) return null;

  if (isInstallable) {
    return (
      <button
        type="button"
        onClick={() => {
          void promptInstall();
        }}
        className="flex items-center gap-2 min-h-[44px] px-3.5 rounded-[2px] ds-btn-primary text-xs font-medium text-[#ead3a8] transition-colors cursor-pointer whitespace-nowrap"
      >
        <Download className="w-3.5 h-3.5 text-[#ead3a8] shrink-0" />
        <span>{copy.installNowBtn}</span>
      </button>
    );
  }

  if (isIOS) {
    return (
      <>
        <button
          type="button"
          onClick={() => setShowIOSGuide(true)}
          className="flex items-center gap-2 min-h-[44px] px-3 rounded-[2px] ds-btn-secondary text-xs font-medium text-[#ebe3d4] transition-colors cursor-pointer whitespace-nowrap"
        >
          <Share className="w-3.5 h-3.5 text-[#c9a66b] shrink-0" />
          <span>{copy.installStepIos}</span>
        </button>

        {showIOSGuide && (
          <GothicBackdrop zIndexClass="z-50">
            <GothicPanel className="max-w-sm">
              <div dir={dir} className="p-5 space-y-3">
                <div className="flex items-center justify-between gap-3">
                  <h3 className="font-display text-base font-bold text-[#ead3a8]">
                    {copy.installStepIos}
                  </h3>
                  <GothicCloseButton onClick={() => setShowIOSGuide(false)} label={copy.close} />
                </div>
                <p className="text-xs text-[#9e9589] leading-relaxed">{copy.installStepIosDesc}</p>
                <button
                  type="button"
                  onClick={() => setShowIOSGuide(false)}
                  className="w-full min-h-[44px] rounded-[2px] ds-btn-primary text-[#ead3a8] text-xs font-display font-bold uppercase tracking-wider cursor-pointer"
                >
                  {copy.close}
                </button>
              </div>
            </GothicPanel>
          </GothicBackdrop>
        )}
      </>
    );
  }

  if (onOpenModal) {
    return (
      <button
        type="button"
        onClick={onOpenModal}
        className="flex items-center gap-2 min-h-[44px] px-3 rounded-[2px] ds-btn-secondary text-xs text-[#ebe3d4] transition-colors cursor-pointer whitespace-nowrap"
      >
        <Smartphone className="w-3.5 h-3.5 text-[#c9a66b] shrink-0" />
        <span className="hidden sm:inline">{copy.androidApp}</span>
      </button>
    );
  }

  return null;
};

interface ApkDownloadModalProps {
  language: Language;
  isInstallable: boolean;
  isInstalled: boolean;
  isNativeApp?: boolean;
  isIOS: boolean;
  onPromptInstall: () => Promise<boolean>;
  onClose: () => void;
}

const LOCAL_APK_COMMANDS = `npm install
npm run apk:build`;

export const ApkDownloadModal: React.FC<ApkDownloadModalProps> = ({
  language,
  isInstallable,
  isInstalled,
  isNativeApp = false,
  isIOS,
  onPromptInstall,
  onClose,
}) => {
  const copy = getUiCopy(language);
  const dir = getDirection(language);
  const [installDone, setInstallDone] = useState(false);
  const [copied, setCopied] = useState(false);

  const handleInstall = async () => {
    const accepted = await onPromptInstall();
    if (accepted) setInstallDone(true);
  };

  const handleCopyCommands = async () => {
    try {
      await navigator.clipboard.writeText(LOCAL_APK_COMMANDS);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      // Ignore clipboard failures
    }
  };

  return (
    <GothicBackdrop zIndexClass="z-50">
      <GothicPanel className="max-w-2xl max-h-[90vh] flex flex-col">
        <div
          dir={dir}
          className="flex items-center justify-between gap-4 px-5 sm:px-6 py-4 border-b border-[#c9a66b]/25 bg-[#090706]/95"
        >
          <div className="min-w-0">
            <h2 className="font-display text-base sm:text-lg font-bold tracking-wider text-[#ead3a8] uppercase truncate">
              {copy.installTitle}
            </h2>
            <p className="text-xs text-[#9e9589] mt-0.5">{copy.installSub}</p>
          </div>
          <GothicCloseButton onClick={onClose} label={copy.close} />
        </div>

        <div dir={dir} className="flex-1 min-h-0 overflow-y-auto p-5 sm:p-6 space-y-4 text-xs sm:text-sm">
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
            <div className="flex items-center gap-2 text-[#86efac]">
              <CheckCircle2 className="w-4 h-4 shrink-0" />
              <span>{isNativeApp ? copy.apkNativeRunning : copy.installOfflineReady}</span>
            </div>
            <span dir="ltr" className="font-mono-num text-[11px] text-[#c9a66b]">
              com.nightfalleclipse.game · app-debug.apk
            </span>
          </div>

          <GothicDivider />

          {/* Method 1: GitHub Actions Artifacts */}
          <div className="space-y-2.5 p-3.5 rounded-[2px] border border-[#c9a66b]/35 bg-[#150c0b]/85">
            <div className="flex items-center gap-2 font-display text-sm font-bold text-[#ead3a8]">
              <FolderArchive className="w-4 h-4 text-[#c9a66b] shrink-0" />
              <span>{copy.apkGitHubTitle}</span>
            </div>
            <p className="text-xs text-[#ebe3d4]/85 leading-relaxed">{copy.apkGitHubDesc}</p>

            <ol className="space-y-1.5 text-xs text-[#ebe3d4] list-decimal list-inside leading-relaxed">
              {copy.apkGitHubSteps.map((stepText, idx) => (
                <li key={idx} className="text-[#ebe3d4]/90">
                  {stepText}
                </li>
              ))}
            </ol>

            <div
              dir="ltr"
              className="mt-2 px-3 py-2 rounded-[2px] border border-[#c9a66b]/20 bg-[#060504] text-[11px] font-mono-num text-[#ebe3d4] flex flex-wrap items-center justify-between gap-2"
            >
              <span>Workflow: .github/workflows/android-apk.yml</span>
              <span className="text-[#ead3a8] font-semibold">
                Artifact: NIGHTFALL-ECLIPSE-debug-apk
              </span>
            </div>
          </div>

          <GothicDivider />

          {/* Method 2: Local Capacitor APK Build */}
          <div className="space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 font-display text-sm font-bold text-[#ead3a8]">
                <Terminal className="w-4 h-4 text-[#c9a66b] shrink-0" />
                <span>{copy.apkLocalTitle}</span>
              </div>

              <button
                type="button"
                onClick={() => void handleCopyCommands()}
                className="min-h-[34px] px-3 rounded-[2px] ds-btn-secondary text-[11px] font-mono-num text-[#ead3a8] flex items-center gap-1.5 cursor-pointer transition-colors"
              >
                {copied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                <span>{copied ? copy.apkCopied : copy.apkCopyCommands}</span>
              </button>
            </div>
            <p className="text-xs text-[#9e9589] leading-relaxed">{copy.apkLocalDesc}</p>

            <pre
              dir="ltr"
              className="p-3 rounded-[2px] border border-[#c9a66b]/20 bg-[#060504] text-[11px] font-mono-num text-[#ebe3d4] overflow-x-auto leading-relaxed"
            >
{`npm install
npm run apk:build

# ${copy.apkOutputPathLabel}
# android/app/build/outputs/apk/debug/app-debug.apk`}
            </pre>
          </div>

          <GothicDivider />

          {/* Method 3: Instant Android PWA Install */}
          <div className="space-y-2.5">
            <div className="flex items-center gap-2 font-display text-sm font-bold text-[#ead3a8]">
              <Smartphone className="w-4 h-4 text-[#c9a66b] shrink-0" />
              <span>{copy.installStepPwa}</span>
            </div>
            <p className="text-xs text-[#9e9589] leading-relaxed">{copy.installStepPwaDesc}</p>

            {isInstalled || installDone ? (
              <div className="flex items-center gap-2 py-2.5 px-3 rounded-[2px] border border-[#86efac]/35 bg-[#0f1f18] text-xs font-medium text-[#86efac]">
                <CheckCircle2 className="w-4 h-4 shrink-0" />
                <span>{isNativeApp ? copy.apkNativeRunning : copy.installAlreadyInstalled}</span>
              </div>
            ) : isInstallable ? (
              <button
                type="button"
                onClick={() => void handleInstall()}
                className="w-full min-h-[48px] px-4 rounded-[2px] ds-btn-primary text-[#ead3a8] font-display font-bold text-xs sm:text-sm tracking-wider uppercase flex items-center justify-center gap-2 cursor-pointer transition-colors"
              >
                <Download className="w-4 h-4" />
                <span>{copy.installNowBtn}</span>
              </button>
            ) : isIOS ? (
              <div className="p-3 rounded-[2px] border border-[#c9a66b]/25 bg-[#0d0a08] text-xs text-[#ead3a8]">
                {copy.installStepIos}: {copy.installStepIosDesc}
              </div>
            ) : (
              <div className="p-3 rounded-[2px] border border-[#c9a66b]/20 bg-[#0d0a08] text-xs text-[#9e9589]">
                {language === 'ar'
                  ? 'أو افتح اللعبة عبر متصفح Chrome على هاتف الأندرويد، ثم اختر "تثبيت التطبيق" أو "إضافة للشاشة الرئيسية" من قائمة المتصفح.'
                  : language === 'fr'
                    ? 'Ou ouvrez ce jeu dans Chrome sur Android puis touchez « Installer l’application » dans le menu du navigateur.'
                    : 'Or open this app in Android Chrome and tap "Install app" or "Add to Home screen" in the browser menu.'}
              </div>
            )}
          </div>
        </div>

        <div
          dir={dir}
          className="px-5 sm:px-6 py-3.5 border-t border-[#c9a66b]/25 bg-[#090706]/95 flex justify-end"
        >
          <button
            type="button"
            onClick={onClose}
            className="min-h-[44px] px-6 rounded-[2px] ds-btn-primary text-[#ead3a8] text-xs font-display font-bold tracking-wider uppercase cursor-pointer"
          >
            {copy.close}
          </button>
        </div>
      </GothicPanel>
    </GothicBackdrop>
  );
};
