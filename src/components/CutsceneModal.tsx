import React, { useEffect, useMemo, useRef, useState } from 'react';
import { ChevronLeft, ChevronRight, FastForward } from 'lucide-react';
import { BIOMES, STAGE_3D_CUTSCENES, STAGE_CUTSCENES } from '../game/data/progression';
import { STAGE_3D_ORDER, STAGES_3D } from '../game/engine3d/stage3dData';
import {
  BIOME_COPY,
  CONTROLLER_GLYPHS,
  getDirection,
  getUiCopy,
  resolveControllerVendor,
  STAGE_3D_COPY,
  STAGE_3D_CUTSCENE_COPY,
  STAGE_CUTSCENE_COPY,
} from '../game/i18n/translations';
import type { ControllerPromptStyle, GameMode, GamepadVendor, Language, RoadTier } from '../game/types';
import { GothicCornerThorns, GothicDivider } from './GothicFrame';

interface CutsceneModalProps {
  mode?: GameMode;
  biomeIndex: number;
  language: Language;
  roadTier?: RoadTier;
  controllerStyle?: ControllerPromptStyle;
  detectedVendor?: GamepadVendor;
  onComplete: () => void;
}

const UnknownHoodedPortrait: React.FC<{ active: boolean }> = ({ active }) => (
  <div
    className={`relative w-20 h-24 sm:w-28 sm:h-32 rounded-[2px] border overflow-hidden transition-all duration-300 ${
      active
        ? 'border-[#c9a66b] bg-[#140e18] scale-105 shadow-[0_0_26px_rgba(201,166,107,0.4)] opacity-100'
        : 'border-[#c9a66b]/20 bg-[#080706] scale-95 opacity-45'
    }`}
  >
    <svg viewBox="0 0 100 120" className="w-full h-full" aria-hidden="true">
      <defs>
        <radialGradient id="unkAura" cx="50%" cy="40%" r="55%">
          <stop offset="0%" stopColor="#c9a66b" stopOpacity="0.32" />
          <stop offset="100%" stopColor="#070505" stopOpacity="0" />
        </radialGradient>
      </defs>
      <rect width="100" height="120" fill="#070505" />
      <circle cx="50" cy="48" r="44" fill="url(#unkAura)" />
      <path
        d="M14 120 L24 58 Q36 16 50 14 Q64 16 76 58 L86 120 Z"
        fill="#141114"
        stroke="#c9a66b"
        strokeWidth="1.5"
      />
      <path d="M33 56 Q50 22 67 56 Q50 74 33 56 Z" fill="#040303" />
      <ellipse cx="42" cy="48" rx="3" ry="1.6" fill="#ead3a8" />
      <ellipse cx="58" cy="48" rx="3" ry="1.6" fill="#ead3a8" />
      <circle cx="50" cy="84" r="6" fill="none" stroke="#c9a66b" strokeWidth="1.3" />
      <circle cx="52" cy="83" r="4" fill="#141114" />
    </svg>
  </div>
);

const BossEmblemPortrait: React.FC<{ active: boolean; moodColor: string }> = ({
  active,
  moodColor,
}) => (
  <div
    className={`relative w-20 h-24 sm:w-28 sm:h-32 rounded-[2px] border overflow-hidden transition-all duration-300 ${
      active
        ? 'border-[#dc2626] bg-[#22090b] scale-105 shadow-[0_0_26px_rgba(220,38,38,0.55)] opacity-100'
        : 'border-[#c9a66b]/20 bg-[#080706] scale-95 opacity-45'
    }`}
  >
    <svg viewBox="0 0 100 120" className="w-full h-full" aria-hidden="true">
      <rect width="100" height="120" fill="#0b0505" />
      <circle cx="50" cy="46" r="28" fill={moodColor} opacity="0.24" />
      <path d="M22 120 L34 62 L50 74 L66 62 L78 120 Z" fill="#2a0a0c" stroke={moodColor} strokeWidth="1.5" />
      <path d="M36 48 Q50 18 64 48 L56 64 L44 64 Z" fill="#1b090a" stroke="#c9a66b" strokeWidth="1.2" />
      <path d="M34 38 L24 22 L40 34 M66 38 L76 22 L60 34" fill="none" stroke={moodColor} strokeWidth="2" />
      <circle cx="43" cy="45" r="2.3" fill="#fde047" />
      <circle cx="57" cy="45" r="2.3" fill="#fde047" />
    </svg>
  </div>
);

const NarratorSigilPortrait: React.FC<{ active: boolean }> = ({ active }) => (
  <div
    className={`relative w-20 h-24 sm:w-28 sm:h-32 rounded-[2px] border overflow-hidden transition-all duration-300 ${
      active
        ? 'border-[#c9a66b] bg-[#16120c] scale-105 shadow-[0_0_26px_rgba(201,166,107,0.45)] opacity-100'
        : 'border-[#c9a66b]/20 bg-[#080706] scale-95 opacity-45'
    }`}
  >
    <svg viewBox="0 0 100 120" className="w-full h-full" aria-hidden="true">
      <rect width="100" height="120" fill="#090705" />
      <circle cx="50" cy="54" r="26" fill="none" stroke="#c9a66b" strokeWidth="1.3" opacity="0.7" />
      <circle cx="50" cy="54" r="18" fill="none" stroke="#991b1b" strokeWidth="1.4" />
      <path d="M50 20 L54 50 L82 54 L54 58 L50 92 L46 58 L18 54 L46 50 Z" fill="#c9a66b" opacity="0.85" />
      <circle cx="50" cy="54" r="5" fill="#dc2626" />
    </svg>
  </div>
);

const EMBER_SEEDS = [
  { left: '12%', delay: '0s', size: 3 },
  { left: '26%', delay: '1.1s', size: 4 },
  { left: '41%', delay: '2.4s', size: 2.5 },
  { left: '58%', delay: '0.7s', size: 3.5 },
  { left: '72%', delay: '1.9s', size: 3 },
  { left: '86%', delay: '3.1s', size: 4 },
];

export const CutsceneModal: React.FC<CutsceneModalProps> = ({
  mode = '2d',
  biomeIndex,
  language,
  roadTier = 'normal',
  controllerStyle = 'auto',
  detectedVendor = 'none',
  onComplete,
}) => {
  const is3D = mode === '3d';
  const stage3DId = STAGE_3D_ORDER[biomeIndex] ?? 'cathedral';
  const stage3D = STAGES_3D[stage3DId];
  const biome = BIOMES[biomeIndex] ?? BIOMES[0];

  const baseCutscene = is3D
    ? STAGE_3D_CUTSCENES[stage3DId] ?? STAGE_3D_CUTSCENES.cathedral
    : STAGE_CUTSCENES[biome.id] ?? STAGE_CUTSCENES.cathedral;
  const localizedCutscene = is3D
    ? STAGE_3D_CUTSCENE_COPY[language]?.[stage3DId]
    : STAGE_CUTSCENE_COPY[language]?.[biome.id];

  const bgImage = is3D ? stage3D.bgPreview : biome.bgImagePath;
  const fogColor = is3D ? stage3D.fogColor : biome.fogColor;
  const stageDisplayName = is3D
    ? STAGE_3D_COPY[language]?.[stage3DId]?.name ?? STAGE_3D_COPY.en[stage3DId]?.name ?? stage3DId
    : BIOME_COPY[language]?.[biome.id]?.name ?? biome.name;

  const copy = getUiCopy(language);
  const dir = getDirection(language);
  const glyphs = CONTROLLER_GLYPHS[resolveControllerVendor(controllerStyle, detectedVendor)];

  const title = localizedCutscene?.title ?? baseCutscene.title;
  const locationLabel = localizedCutscene?.locationLabel ?? baseCutscene.locationLabel;

  const beats = useMemo(
    () =>
      baseCutscene.beats.map((b, idx) => {
        const locBeat = localizedCutscene?.beats[idx];
        return {
          speakerId: b.speakerId,
          moodColor: b.moodColor,
          speaker: locBeat?.speaker ?? b.speaker,
          role: locBeat?.role ?? b.role,
          tag: locBeat?.tag ?? b.tag,
          text: locBeat?.text ?? b.text,
        };
      }),
    [baseCutscene.beats, localizedCutscene]
  );

  const [beatIndex, setBeatIndex] = useState(0);
  const [revealedChars, setRevealedChars] = useState(0);
  const [kaelenImgFailed, setKaelenImgFailed] = useState(false);
  const prevPadButtons = useRef<{ confirm: boolean; cancel: boolean }>({
    confirm: false,
    cancel: false,
  });

  const beat = beats[beatIndex] ?? beats[0];
  const fullText = beat.text;
  const isTyping = revealedChars < fullText.length;
  const isLastBeat = beatIndex + 1 >= beats.length;

  useEffect(() => {
    setBeatIndex(0);
    setRevealedChars(0);
  }, [biomeIndex, mode]);

  useEffect(() => {
    setRevealedChars(0);
  }, [beatIndex]);

  useEffect(() => {
    if (!isTyping) return;
    const timer = window.setInterval(() => {
      setRevealedChars((c) => {
        if (c + 2 >= fullText.length) {
          window.clearInterval(timer);
          return fullText.length;
        }
        return c + 2;
      });
    }, 16);
    return () => window.clearInterval(timer);
  }, [fullText, isTyping]);

  const handleAdvance = () => {
    if (isTyping) {
      setRevealedChars(fullText.length);
      return;
    }
    if (beatIndex + 1 < beats.length) {
      setBeatIndex((i) => i + 1);
    } else {
      onComplete();
    }
  };

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.code === 'Escape') {
        e.preventDefault();
        onComplete();
      } else if (e.code === 'ArrowLeft' && beatIndex > 0) {
        e.preventDefault();
        setBeatIndex((i) => Math.max(0, i - 1));
      } else if (e.code === 'Enter' || e.code === 'Space' || e.code === 'ArrowRight') {
        e.preventDefault();
        handleAdvance();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  useEffect(() => {
    let rafId = 0;
    const poll = () => {
      const pads = navigator.getGamepads?.() || [];
      const pad = Array.from(pads).find((p) => p && p.connected);
      if (pad) {
        const confirmDown = Boolean(pad.buttons[0]?.pressed);
        const cancelDown = Boolean(pad.buttons[1]?.pressed);
        if (confirmDown && !prevPadButtons.current.confirm) {
          handleAdvance();
        } else if (cancelDown && !prevPadButtons.current.cancel) {
          onComplete();
        }
        prevPadButtons.current = { confirm: confirmDown, cancel: cancelDown };
      }
      rafId = window.requestAnimationFrame(poll);
    };
    rafId = window.requestAnimationFrame(poll);
    return () => window.cancelAnimationFrame(rafId);
  });

  const kaelenActive = beat.speakerId === 'kaelen';
  const bossActive = beat.speakerId === 'boss';
  const narratorActive = beat.speakerId === 'narrator';
  const unknownActive = beat.speakerId === 'unknown';

  return (
    <div
      dir={dir}
      className="fixed inset-0 z-50 flex flex-col justify-between bg-[#040303] text-[#ebe3d4] overflow-hidden select-none"
    >
      {/* Letterboxed Ken-Burns Stage Backdrop + Drifting Embers */}
      <div className="absolute inset-0 overflow-hidden">
        <img
          src={bgImage}
          alt={stageDisplayName}
          referrerPolicy="no-referrer"
          className="w-full h-full object-cover opacity-55 transition-transform duration-[11000ms] ease-out"
          style={{ transform: `scale(${1.06 + beatIndex * 0.03})` }}
        />
        <div
          className="absolute inset-0"
          style={{
            background: `radial-gradient(circle at 58% 40%, transparent 4%, ${fogColor} 60%, #040303 95%)`,
          }}
        />
        <div className="absolute inset-0 bg-gradient-to-t from-[#040303] via-transparent to-[#040303]/92" />

        {/* Ambient Ember Motes */}
        <div className="pointer-events-none absolute inset-x-0 bottom-20 h-48 overflow-hidden">
          {EMBER_SEEDS.map((e, i) => (
            <span
              key={i}
              className="animate-ember-drift absolute bottom-0 rounded-full bg-[#fb923c]"
              style={{
                left: e.left,
                width: e.size,
                height: e.size,
                animationDelay: e.delay,
                boxShadow: '0 0 8px rgba(249, 115, 22, 0.85)',
              }}
            />
          ))}
        </div>
      </div>

      {/* Top Cinema Letterbox Curtain */}
      <div className="relative z-10 border-b border-[#c9a66b]/25 bg-black/90 px-4 sm:px-10 py-3.5 sm:py-4 flex items-center justify-between gap-3">
        <div className="min-w-0">
          <div className="text-[11px] font-mono-num uppercase tracking-[0.2em] text-[#c9a66b] truncate">
            {locationLabel}
            {is3D ? ` · ${copy.mode3D}` : ''}
            {roadTier === 'nightmare' ? ` · ${copy.hudNightmare}` : ''}
          </div>
          <h2 className="font-display text-base sm:text-2xl font-bold tracking-[0.12em] text-[#ead3a8] mt-0.5 truncate">
            {title}
          </h2>
        </div>

        <button
          type="button"
          onClick={onComplete}
          className="flex items-center gap-2 min-h-[44px] px-4 rounded-[2px] ds-btn-secondary text-xs font-medium text-[#ead3a8] cursor-pointer whitespace-nowrap shrink-0"
        >
          <FastForward className="w-3.5 h-3.5 text-[#c9a66b]" />
          <span>{copy.skip}</span>
        </button>
      </div>

      {/* Center Dual Character Staging */}
      <div className="relative z-10 flex-1 flex flex-col items-center justify-end px-4 pb-3 pointer-events-none">
        <div className="w-full max-w-4xl flex items-end justify-between gap-4 px-2 sm:px-6">
          {/* Protagonist Portrait: Kaelen Noctis */}
          <div className="flex flex-col items-center gap-1.5">
            <div
              className={`w-20 h-24 sm:w-28 sm:h-32 rounded-[2px] border overflow-hidden transition-all duration-300 bg-[#080706] ${
                kaelenActive
                  ? 'border-[#c9a66b] scale-105 shadow-[0_0_26px_rgba(201,166,107,0.45)] opacity-100'
                  : 'border-[#c9a66b]/20 scale-95 opacity-45'
              }`}
            >
              {!kaelenImgFailed ? (
                <img
                  src="/src/assets/images/protagonist_portrait_1795869091758.jpg"
                  alt={copy.kaelenName}
                  referrerPolicy="no-referrer"
                  onError={() => setKaelenImgFailed(true)}
                  className="w-full h-full object-cover"
                />
              ) : (
                <div className="w-full h-full flex items-center justify-center font-display font-bold text-xl text-[#c9a66b]">
                  KN
                </div>
              )}
            </div>
            <span className="text-[10px] font-mono-num text-[#ead3a8] bg-[#070606]/90 border border-[#c9a66b]/30 px-2.5 py-0.5">
              {copy.kaelenName}
            </span>
          </div>

          {/* Right Speaker Portrait: Boss / Veiled Unknown / Chronicle */}
          <div className="flex flex-col items-center gap-1.5">
            {bossActive ? (
              <BossEmblemPortrait active={bossActive} moodColor={beat.moodColor} />
            ) : narratorActive ? (
              <NarratorSigilPortrait active={narratorActive} />
            ) : (
              <UnknownHoodedPortrait active={unknownActive} />
            )}
            <span className="text-[10px] font-mono-num text-[#ead3a8] bg-[#070606]/90 border border-[#c9a66b]/30 px-2.5 py-0.5">
              {bossActive || narratorActive ? beat.speaker : copy.unknownName}
            </span>
          </div>
        </div>
      </div>

      {/* Bottom Cinema Letterbox Curtain & Dark Souls Dialogue Chronicle */}
      <div className="relative z-10 px-3 sm:px-10 pb-4 sm:pb-7 pt-3 border-t border-[#c9a66b]/25 bg-black/92">
        <div
          onClick={handleAdvance}
          className="mx-auto max-w-4xl rounded-[2px] border border-[#c9a66b]/55 bg-gradient-to-b from-[#13100d]/96 to-[#070605]/98 p-4 sm:p-6 shadow-[0_18px_64px_rgba(0,0,0,0.95),inset_0_0_0_1px_rgba(201,166,107,0.14)] cursor-pointer relative overflow-hidden"
        >
          <GothicCornerThorns />

          <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
            <div className="flex flex-wrap items-center gap-2">
              <span
                className="font-display text-sm sm:text-lg font-bold tracking-wide"
                style={{ color: beat.moodColor }}
              >
                {beat.speaker}
              </span>
              <span className="text-[11px] font-mono-num text-[#9e9589]">
                · {beat.role}
              </span>
              {beat.tag && (
                <span className="text-[11px] font-mono-num font-bold text-[#ead3a8]">
                  · {beat.tag}
                </span>
              )}
            </div>

            <span className="text-[11px] font-mono-num text-[#c9a66b]">
              {beatIndex + 1} / {beats.length}
            </span>
          </div>

          <p className="text-sm sm:text-base text-[#ebe3d4] leading-relaxed min-h-[3.4rem]">
            {fullText.slice(0, revealedChars)}
          </p>

          <GothicDivider className="my-3" />

          <div className="flex items-center justify-between gap-3 text-xs text-[#9e9589]">
            <span className="hidden sm:inline font-mono-num">
              Enter / {glyphs.confirm} {copy.next} · Esc / {glyphs.cancel} {copy.skip}
            </span>

            <div className="ms-auto flex items-center gap-2">
              {beatIndex > 0 && (
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    setBeatIndex((i) => Math.max(0, i - 1));
                  }}
                  className="min-h-[44px] px-3.5 rounded-[2px] ds-btn-secondary text-[#ebe3d4] font-display text-xs uppercase tracking-wider cursor-pointer inline-flex items-center gap-1"
                >
                  {dir === 'rtl' ? <ChevronRight className="w-4 h-4" /> : <ChevronLeft className="w-4 h-4" />}
                  <span>{copy.tutorialPrev}</span>
                </button>
              )}

              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  handleAdvance();
                }}
                className="min-h-[44px] inline-flex items-center gap-1.5 px-5 rounded-[2px] ds-btn-primary text-[#ead3a8] font-display font-bold text-xs tracking-wider uppercase cursor-pointer whitespace-nowrap"
              >
                <span>{isLastBeat && !isTyping ? copy.enterBattle : copy.next}</span>
                {dir === 'rtl' ? <ChevronLeft className="w-4 h-4" /> : <ChevronRight className="w-4 h-4" />}
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
