import React, { useEffect, useRef, useState } from 'react';
import { ChevronLeft, ChevronRight, Gamepad2, Shield, Skull, Smartphone, Sparkles, Swords } from 'lucide-react';
import {
  CONTROLLER_GLYPHS,
  getDirection,
  getUiCopy,
  resolveControllerVendor,
  TUTORIAL_SLIDES,
  type TutorialSlideContent,
} from '../game/i18n/translations';
import type { ControllerPromptStyle, GamepadVendor, Language } from '../game/types';
import { GothicBackdrop, GothicCloseButton, GothicDivider, GothicPanel } from './GothicFrame';

interface TutorialModalProps {
  language: Language;
  controllerStyle: ControllerPromptStyle;
  detectedVendor: GamepadVendor;
  onOpenInstall?: () => void;
  onComplete: () => void;
}

const TutorialDiagram: React.FC<{
  kind: TutorialSlideContent['kind'];
  vendor: 'playstation' | 'xbox';
}> = ({ kind, vendor }) => {
  const glyphs = CONTROLLER_GLYPHS[vendor];

  if (kind === 'story') {
    return (
      <svg viewBox="0 0 360 150" className="w-full h-36 sm:h-40 rounded-[2px] border border-[#c9a66b]/25 bg-[#060504]" aria-hidden="true">
        <defs>
          <radialGradient id="tutMoon" cx="50%" cy="45%" r="50%">
            <stop offset="0%" stopColor="#dc2626" stopOpacity="0.6" />
            <stop offset="65%" stopColor="#7f1d1d" stopOpacity="0.22" />
            <stop offset="100%" stopColor="#060504" stopOpacity="0" />
          </radialGradient>
        </defs>
        <rect width="360" height="150" fill="#060504" />
        <circle cx="180" cy="64" r="64" fill="url(#tutMoon)" />
        <circle cx="180" cy="64" r="32" fill="#991b1b" opacity="0.68" />
        <circle cx="190" cy="58" r="27" fill="#060504" />

        <path d="M96 134 L106 86 L122 86 L132 134 Z" fill="#1e293b" stroke="#c9a66b" strokeWidth="1.4" />
        <circle cx="114" cy="76" r="9" fill="#ebe3d4" />
        <path d="M104 82 L88 118" stroke="#dc2626" strokeWidth="2.5" strokeLinecap="round" />

        <path d="M168 134 L173 72 L187 72 L192 134 Z" fill="#0f0c14" stroke="#c9a66b" strokeWidth="1.4" />
        <path d="M170 74 Q180 54 190 74 Z" fill="#1c1512" stroke="#ead3a8" strokeWidth="1.2" />

        <path d="M236 134 L245 84 L264 84 L274 134 Z" fill="#2a0a0c" stroke="#dc2626" strokeWidth="1.5" />
        <path d="M244 86 L224 62 L242 96 M265 86 L285 62 L267 96" fill="none" stroke="#dc2626" strokeWidth="1.6" />
        <circle cx="255" cy="74" r="8" fill="#fecdd3" />
        <circle cx="252" cy="73" r="1.6" fill="#dc2626" />
        <circle cx="258" cy="73" r="1.6" fill="#dc2626" />
      </svg>
    );
  }

  if (kind === 'combat') {
    return (
      <div className="grid grid-cols-3 gap-2.5 p-3 rounded-[2px] border border-[#c9a66b]/25 bg-[#060504] text-center">
        <div className="p-2.5 rounded-[2px] border border-[#c9a66b]/30 bg-[#120e0b]">
          <div className="text-[11px] font-mono-num text-[#ead3a8] font-bold">
            J / {glyphs.light}
          </div>
          <div className="text-xs font-display font-bold text-[#ebe3d4] mt-1">Light → Heavy</div>
          <div className="text-[10px] text-[#9e9589] mt-0.5">K / {glyphs.heavy} Finisher</div>
        </div>
        <div className="p-2.5 rounded-[2px] border border-[#dc2626]/40 bg-[#1c090a]">
          <div className="text-[11px] font-mono-num text-[#f87171] font-bold">
            ↑ + K / {glyphs.heavy}
          </div>
          <div className="text-xs font-display font-bold text-[#ebe3d4] mt-1">Air Launcher</div>
          <div className="text-[10px] text-[#9e9589] mt-0.5">↓ + J/K Dive Slam</div>
        </div>
        <div className="p-2.5 rounded-[2px] border border-[#c9a66b]/40 bg-[#16120c]">
          <div className="text-[11px] font-mono-num text-[#ead3a8] font-bold">
            1–4 / Q / {glyphs.switchWeapon}
          </div>
          <div className="text-xs font-display font-bold text-[#ebe3d4] mt-1">Weapon Swap</div>
          <div className="text-[10px] text-[#9e9589] mt-0.5">Elemental Switch Burst</div>
        </div>
      </div>
    );
  }

  if (kind === 'defense') {
    return (
      <div className="grid grid-cols-2 gap-3 p-3 rounded-[2px] border border-[#c9a66b]/25 bg-[#060504]">
        <div className="p-3 rounded-[2px] border border-[#c9a66b]/45 bg-[#181208] flex items-center gap-3">
          <div className="w-10 h-10 rounded-full border-2 border-[#ead3a8] flex items-center justify-center shrink-0">
            <Shield className="w-5 h-5 text-[#ead3a8]" />
          </div>
          <div className="min-w-0">
            <div className="text-xs font-display font-bold text-[#ead3a8]">GOLD GLINT = PARRY</div>
            <div className="text-[11px] font-mono-num text-[#ebe3d4] mt-0.5">
              L / {glyphs.parry}
            </div>
          </div>
        </div>

        <div className="p-3 rounded-[2px] border border-[#dc2626]/50 bg-[#1f0809] flex items-center gap-3">
          <div className="w-10 h-10 rounded-full border-2 border-[#dc2626] flex items-center justify-center shrink-0">
            <Skull className="w-5 h-5 text-[#dc2626]" />
          </div>
          <div className="min-w-0">
            <div className="text-xs font-display font-bold text-[#f87171]">RED GLINT = DODGE</div>
            <div className="text-[11px] font-mono-num text-[#ebe3d4] mt-0.5">
              Shift / {glyphs.cancel} / Jump
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="grid grid-cols-2 gap-3 p-3 rounded-[2px] border border-[#c9a66b]/25 bg-[#060504]">
      <div className="p-3 rounded-[2px] border border-[#c9a66b]/30 bg-[#110e0c] flex items-center gap-2.5">
        <Gamepad2 className="w-6 h-6 text-[#c9a66b] shrink-0" />
        <div className="min-w-0">
          <div className="text-xs font-display font-bold text-[#ebe3d4] truncate">Sony &amp; Xbox Ready</div>
          <div className="text-[10px] font-mono-num text-[#9e9589] mt-0.5">
            {glyphs.confirm}/{glyphs.cancel}/{glyphs.light}/{glyphs.heavy} · {glyphs.eclipse}
          </div>
        </div>
      </div>
      <div className="p-3 rounded-[2px] border border-[#991b1b]/45 bg-[#1b0909] flex items-center gap-2.5">
        <Sparkles className="w-6 h-6 text-[#ead3a8] shrink-0" />
        <div className="min-w-0">
          <div className="text-xs font-display font-bold text-[#ebe3d4] truncate">Rank I–XII Forge</div>
          <div className="text-[10px] font-mono-num text-[#ead3a8] mt-0.5">
            Enemies Drop ⚒ Ore &amp; ✦ Cores
          </div>
        </div>
      </div>
    </div>
  );
};

export const TutorialModal: React.FC<TutorialModalProps> = ({
  language,
  controllerStyle,
  detectedVendor,
  onOpenInstall,
  onComplete,
}) => {
  const [step, setStep] = useState(0);
  const touchStartX = useRef<number | null>(null);

  const slides = TUTORIAL_SLIDES[language] ?? TUTORIAL_SLIDES.en;
  const copy = getUiCopy(language);
  const dir = getDirection(language);
  const current = slides[step] ?? slides[0];
  const vendor = resolveControllerVendor(controllerStyle, detectedVendor);
  const isLast = step >= slides.length - 1;

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.code === 'Escape') {
        e.preventDefault();
        onComplete();
      } else if (e.code === 'ArrowRight') {
        e.preventDefault();
        if (dir === 'rtl') {
          setStep((s) => Math.max(0, s - 1));
        } else if (isLast) {
          onComplete();
        } else {
          setStep((s) => Math.min(slides.length - 1, s + 1));
        }
      } else if (e.code === 'ArrowLeft') {
        e.preventDefault();
        if (dir === 'rtl') {
          if (isLast) onComplete();
          else setStep((s) => Math.min(slides.length - 1, s + 1));
        } else {
          setStep((s) => Math.max(0, s - 1));
        }
      } else if (e.code === 'Enter' || e.code === 'Space') {
        e.preventDefault();
        if (isLast) onComplete();
        else setStep((s) => Math.min(slides.length - 1, s + 1));
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [dir, isLast, onComplete, slides.length]);

  return (
    <GothicBackdrop zIndexClass="z-50">
      <GothicPanel className="max-w-2xl max-h-[92vh] flex flex-col">
        <div
          dir={dir}
          className="flex items-center justify-between gap-4 px-5 sm:px-6 py-4 border-b border-[#c9a66b]/25 bg-[#090706]/95"
        >
          <div className="flex items-center gap-2.5 min-w-0">
            <Swords className="w-5 h-5 text-[#c9a66b] shrink-0" />
            <h2 className="font-display text-base sm:text-lg font-bold tracking-wider text-[#ead3a8] uppercase truncate">
              {copy.tutorialTitle}
            </h2>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {onOpenInstall && (
              <button
                type="button"
                onClick={onOpenInstall}
                className="min-h-[40px] px-3 rounded-[2px] ds-btn-secondary text-[11px] font-medium text-[#ead3a8] flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
              >
                <Smartphone className="w-3.5 h-3.5 text-[#c9a66b] shrink-0" />
                <span>APK</span>
              </button>
            )}
            <button
              type="button"
              onClick={onComplete}
              className="min-h-[44px] px-3 text-xs text-[#9e9589] hover:text-[#ead3a8] cursor-pointer whitespace-nowrap"
            >
              {copy.tutorialSkip}
            </button>
            <GothicCloseButton onClick={onComplete} label={copy.close} />
          </div>
        </div>

        <div
          dir={dir}
          onTouchStart={(e) => {
            touchStartX.current = e.touches[0]?.clientX ?? null;
          }}
          onTouchEnd={(e) => {
            if (touchStartX.current === null) return;
            const endX = e.changedTouches[0]?.clientX ?? touchStartX.current;
            const dx = endX - touchStartX.current;
            touchStartX.current = null;
            if (Math.abs(dx) < 42) return;
            const nextIntent = dir === 'rtl' ? dx > 0 : dx < 0;
            if (nextIntent && !isLast) setStep((s) => Math.min(slides.length - 1, s + 1));
            else if (!nextIntent && step > 0) setStep((s) => Math.max(0, s - 1));
          }}
          className="flex-1 min-h-0 overflow-y-auto p-5 sm:p-6 space-y-4"
        >
          <div className="flex items-center justify-between gap-2 text-[11px] font-mono-num">
            <span style={{ color: current.accent }} className="font-bold tracking-wider uppercase">
              {current.stepLabel}
            </span>
            <span className="text-[#c9a66b]">
              {step + 1} / {slides.length}
            </span>
          </div>

          <div>
            <h3 className="font-display text-xl sm:text-2xl font-bold text-[#ead3a8] leading-snug">
              {current.title}
            </h3>
            <p className="text-xs font-mono-num text-[#c9a66b] mt-1">{current.subtitle}</p>
          </div>

          <TutorialDiagram kind={current.kind} vendor={vendor} />

          <p className="text-sm text-[#ebe3d4] leading-relaxed">{current.body}</p>

          <GothicDivider />

          <p className="text-xs text-[#ead3a8] leading-relaxed">{current.tip}</p>
        </div>

        <div
          dir={dir}
          className="px-5 sm:px-6 py-3.5 border-t border-[#c9a66b]/25 bg-[#090706]/95 flex items-center justify-between gap-3"
        >
          <div className="flex items-center gap-2">
            {slides.map((sl, idx) => (
              <button
                key={sl.stepLabel}
                type="button"
                aria-label={`Slide ${idx + 1}`}
                onClick={() => setStep(idx)}
                className={`h-2 rounded-[1px] transition-all cursor-pointer ${
                  idx === step ? 'w-7 bg-[#c9a66b]' : 'w-2.5 bg-white/20 hover:bg-white/40'
                }`}
              />
            ))}
          </div>

          <div className="flex items-center gap-2">
            {step > 0 && (
              <button
                type="button"
                onClick={() => setStep((s) => Math.max(0, s - 1))}
                className="min-h-[44px] px-4 rounded-[2px] ds-btn-secondary text-xs font-display font-bold text-[#ebe3d4] flex items-center gap-1 cursor-pointer whitespace-nowrap"
              >
                {dir === 'rtl' ? <ChevronRight className="w-4 h-4" /> : <ChevronLeft className="w-4 h-4" />}
                <span>{copy.tutorialPrev}</span>
              </button>
            )}

            <button
              type="button"
              onClick={() => {
                if (isLast) onComplete();
                else setStep((s) => Math.min(slides.length - 1, s + 1));
              }}
              className="min-h-[44px] px-5 rounded-[2px] ds-btn-primary text-[#ead3a8] text-xs font-display font-bold tracking-wider uppercase flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
            >
              <span>{isLast ? copy.tutorialStart : copy.tutorialNext}</span>
              {dir === 'rtl' ? <ChevronLeft className="w-4 h-4" /> : <ChevronRight className="w-4 h-4" />}
            </button>
          </div>
        </div>
      </GothicPanel>
    </GothicBackdrop>
  );
};
