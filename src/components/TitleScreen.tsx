import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Box, Globe, Layers, Music, Smartphone, Volume2, VolumeX } from 'lucide-react';
import { BIOMES } from '../game/data/progression';
import { STAGE_3D_ORDER } from '../game/engine3d/stage3dData';
import { getDirection, getUiCopy, WEAPON_COPY } from '../game/i18n/translations';
import { MAX_WEAPON_LEVEL, toRomanRank } from '../game/storage/saveSystem';
import type { GameMode, Language, SaveData } from '../game/types';
import { GothicDivider, ThornySpineDecor } from './GothicFrame';

interface TitleScreenProps {
  saveData: SaveData;
  activeMode: GameMode;
  onSelectMode: (mode: GameMode) => void;
  onContinueHunt: () => void;
  onOpenStages: () => void;
  onOpenArmory: () => void;
  onOpenTutorial: () => void;
  onOpenSettings: () => void;
  onOpenOst: () => void;
  onOpenInstall: () => void;
  onChangeLanguage: (lang: Language) => void;
  onToggleMute: () => void;
}

export const TitleScreen: React.FC<TitleScreenProps> = ({
  saveData,
  activeMode,
  onSelectMode,
  onContinueHunt,
  onOpenStages,
  onOpenArmory,
  onOpenTutorial,
  onOpenSettings,
  onOpenOst,
  onOpenInstall,
  onChangeLanguage,
  onToggleMute,
}) => {
  const [imgFailed, setImgFailed] = useState(false);
  const [activeIndex, setActiveIndex] = useState(0);

  const language = saveData.settings.language ?? 'en';
  const copy = getUiCopy(language);
  const dir = getDirection(language);
  const weaponCopy = WEAPON_COPY[language]?.[saveData.equippedWeapon] ?? WEAPON_COPY.en.sword;

  const menuItems = useMemo(
    () => [
      { id: 'hunt', label: copy.enterEclipse, action: onContinueHunt },
      {
        id: 'stages',
        label: activeMode === '3d' ? copy.road3DTitle : copy.castleRoad,
        action: onOpenStages,
      },
      { id: 'armory', label: copy.armory, action: onOpenArmory },
      { id: 'tutorial', label: copy.tutorial, action: onOpenTutorial },
      { id: 'options', label: copy.options, action: onOpenSettings },
      { id: 'apk', label: copy.androidApkMenu, action: onOpenInstall },
    ],
    [
      activeMode,
      copy.androidApkMenu,
      copy.armory,
      copy.castleRoad,
      copy.enterEclipse,
      copy.options,
      copy.road3DTitle,
      copy.tutorial,
      onContinueHunt,
      onOpenArmory,
      onOpenInstall,
      onOpenSettings,
      onOpenStages,
      onOpenTutorial,
    ]
  );

  const triggerActive = useCallback(() => {
    menuItems[activeIndex]?.action();
  }, [activeIndex, menuItems]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.code === 'ArrowUp' || e.code === 'KeyW') {
        e.preventDefault();
        setActiveIndex((idx) => (idx - 1 + menuItems.length) % menuItems.length);
      } else if (e.code === 'ArrowDown' || e.code === 'KeyS') {
        e.preventDefault();
        setActiveIndex((idx) => (idx + 1) % menuItems.length);
      } else if (e.code === 'Enter' || e.code === 'Space') {
        e.preventDefault();
        triggerActive();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [menuItems.length, triggerActive]);

  const weaponLevel = Math.max(
    1,
    Math.min(MAX_WEAPON_LEVEL, saveData.weaponLevels?.[saveData.equippedWeapon] ?? 1)
  );

  return (
    <div
      dir={dir}
      className="relative w-full h-full overflow-y-auto overflow-x-hidden bg-[#060505] text-[#ebe3d4] select-none flex flex-col justify-between"
    >
      {/* Full-bleed Gothic Castle Backdrop */}
      {!imgFailed ? (
        <img
          src="/src/assets/images/bg_cursed_castle_1795869090705.jpg"
          alt="Blood Moon Gothic Citadel"
          referrerPolicy="no-referrer"
          onError={() => setImgFailed(true)}
          className="fixed inset-0 w-full h-full object-cover object-center opacity-72 scale-[1.03] pointer-events-none"
        />
      ) : (
        <div
          className="fixed inset-0 pointer-events-none"
          style={{
            background:
              'radial-gradient(circle at 64% 32%, rgba(153, 27, 27, 0.36), rgba(16, 10, 8, 0.96) 55%, #060505 100%)',
          }}
        />
      )}

      {/* Crimson Eclipse & Dark Atmospheric Mist Layers */}
      <svg
        viewBox="0 0 1600 900"
        preserveAspectRatio="xMidYMid slice"
        className="pointer-events-none fixed inset-0 w-full h-full"
        aria-hidden="true"
      >
        <defs>
          <radialGradient id="bloodMoonGlow" cx="50%" cy="50%" r="50%">
            <stop offset="0%" stopColor="rgba(220, 38, 38, 0.56)" />
            <stop offset="52%" stopColor="rgba(153, 27, 27, 0.28)" />
            <stop offset="100%" stopColor="rgba(0, 0, 0, 0)" />
          </radialGradient>
          <radialGradient id="bloodMoonOrb" cx="35%" cy="38%" r="65%">
            <stop offset="0%" stopColor="#dc2626" />
            <stop offset="50%" stopColor="#7f1d1d" />
            <stop offset="100%" stopColor="#260708" />
          </radialGradient>
        </defs>
        <circle cx="1060" cy="235" r="370" fill="url(#bloodMoonGlow)" />
        <circle cx="1060" cy="235" r="180" fill="url(#bloodMoonOrb)" opacity="0.6" />
        <path
          d="M 1068 58 A 180 180 0 0 1 1222 308 A 170 170 0 0 0 1068 58 Z"
          fill="rgba(234, 211, 168, 0.28)"
        />
      </svg>

      {/* Ember Vignette */}
      <div className="pointer-events-none fixed inset-0 bg-gradient-to-r from-[#050404]/96 via-[#080605]/65 to-[#060505]/35" />
      <div className="pointer-events-none fixed inset-0 bg-gradient-to-t from-[#040303]/96 via-transparent to-[#050404]/70" />

      {/* Top Bar: Tarnished Gold Crest + Language Switcher + APK/OST/Mute */}
      <header className="relative z-20 flex flex-wrap items-start justify-between gap-3 px-4 sm:px-10 pt-4 sm:pt-7">
        <div className="min-w-0 max-w-xl">
          <div className="flex items-center gap-2.5">
            <span className="inline-block w-3.5 h-3.5 rounded-full border border-[#c9a66b] relative shrink-0">
              <span className="absolute right-0 top-0 w-2.5 h-2.5 rounded-full bg-[#060505]" />
            </span>
            <h1 className="font-display text-lg sm:text-2xl font-bold tracking-[0.22em] text-[#ead3a8] uppercase truncate drop-shadow-[0_2px_10px_rgba(0,0,0,0.95)]">
              Nightfall : Eclipse
            </h1>
          </div>
          <p className="mt-1 text-xs text-[#ebe3d4]/80 leading-snug max-w-md">
            {copy.vampireLorePill}
          </p>
          <div className="mt-1.5 text-[11px] font-mono-num text-[#c9a66b]">
            {weaponCopy.name} {toRomanRank(weaponLevel)} · {saveData.eclipseShards} {copy.shardsLabel} ·{' '}
            {saveData.forgeOre ?? 0} ⚒ · {saveData.eclipseCores ?? 0} ✦
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          {/* Language Switcher */}
          <div
            className="flex items-center gap-1 p-1 rounded-[2px] border border-[#c9a66b]/35 bg-[#0a0807]/90"
            aria-label={copy.languageLabel}
          >
            <Globe className="w-3.5 h-3.5 text-[#c9a66b] mx-1 hidden sm:block" />
            {(
              [
                { id: 'en', label: 'EN' },
                { id: 'ar', label: 'عربي' },
                { id: 'fr', label: 'FR' },
              ] as const
            ).map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => onChangeLanguage(opt.id)}
                className={`min-h-[36px] min-w-[38px] px-2 rounded-[2px] text-[11px] font-bold transition-colors cursor-pointer ${
                  language === opt.id
                    ? 'bg-[#7f1d1d] text-[#ead3a8] border border-[#c9a66b]/55'
                    : 'text-[#9e9589] hover:text-[#ebe3d4]'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={onOpenInstall}
            className="flex items-center gap-1.5 min-h-[44px] px-3 rounded-[2px] ds-btn-secondary text-xs text-[#ead3a8] transition-colors cursor-pointer whitespace-nowrap"
          >
            <Smartphone className="w-3.5 h-3.5 text-[#c9a66b] shrink-0" />
            <span className="hidden md:inline">{copy.androidApp}</span>
            <span className="md:hidden">APK</span>
          </button>

          <button
            type="button"
            onClick={onOpenOst}
            aria-label={copy.ost}
            className="flex items-center gap-2 min-h-[44px] px-3 rounded-[2px] ds-btn-secondary text-xs text-[#ebe3d4] transition-colors cursor-pointer"
          >
            <Music className="w-4 h-4 text-[#c9a66b]" />
            <span className="hidden sm:inline max-w-[120px] truncate">
              {saveData.ost?.mode === 'custom' && saveData.ost.activeTrack
                ? saveData.ost.activeTrack.title
                : copy.ost}
            </span>
          </button>

          <button
            type="button"
            onClick={onToggleMute}
            aria-label={copy.muteAll}
            className="flex items-center justify-center min-w-[44px] min-h-[44px] rounded-[2px] ds-btn-secondary text-[#ebe3d4] transition-colors cursor-pointer"
          >
            {saveData.settings.muted ? (
              <VolumeX className="w-4 h-4 text-[#dc2626]" />
            ) : (
              <Volume2 className="w-4 h-4 text-[#c9a66b]" />
            )}
          </button>
        </div>
      </header>

      {/* Main Dark Souls Vertical Menu + 2D/3D Mode Switcher */}
      <div className="relative z-10 flex-1 flex flex-col justify-center px-4 sm:px-12 py-3 gap-4 max-w-2xl">
        {/* Realm Dimension Switcher: 2D Gothic Road vs 3D Soulslike Arena */}
        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={() => onSelectMode('2d')}
            className={`min-h-[54px] px-4 py-2 rounded-[2px] border text-start flex items-center gap-2.5 transition-all cursor-pointer ${
              activeMode === '2d'
                ? 'border-[#c9a66b] bg-gradient-to-b from-[#450d12]/95 to-[#1b0608]/95 text-[#ead3a8] shadow-[0_0_22px_rgba(153,27,27,0.45)]'
                : 'border-[#c9a66b]/25 bg-[#0b0908]/85 text-[#9e9589] hover:text-[#ebe3d4] hover:border-[#c9a66b]/55'
            }`}
          >
            <Layers className="w-4 h-4 text-[#c9a66b] shrink-0" />
            <div>
              <div className="font-display text-xs sm:text-sm font-bold tracking-wider">
                {copy.mode2D}
              </div>
              <div className="text-[10px] font-mono-num opacity-85">
                {copy.mode2DDesc} · {saveData.clearedBiomes?.length ?? 0}/{BIOMES.length}
              </div>
            </div>
          </button>

          <button
            type="button"
            onClick={() => onSelectMode('3d')}
            className={`min-h-[54px] px-4 py-2 rounded-[2px] border text-start flex items-center gap-2.5 transition-all cursor-pointer ${
              activeMode === '3d'
                ? 'border-[#c9a66b] bg-gradient-to-b from-[#2b1530]/95 to-[#120914]/95 text-[#ead3a8] shadow-[0_0_22px_rgba(201,166,107,0.35)]'
                : 'border-[#c9a66b]/25 bg-[#0b0908]/85 text-[#9e9589] hover:text-[#ebe3d4] hover:border-[#c9a66b]/55'
            }`}
          >
            <Box className="w-4 h-4 text-[#c9a66b] shrink-0" />
            <div>
              <div className="font-display text-xs sm:text-sm font-bold tracking-wider">
                {copy.mode3D}
              </div>
              <div className="text-[10px] font-mono-num opacity-85">
                {copy.mode3DDesc} · {saveData.cleared3DStages?.length ?? 0}/{STAGE_3D_ORDER.length}
              </div>
            </div>
          </button>
        </div>

        <GothicDivider className="max-w-sm" />

        <nav aria-label="Main Menu" className="relative flex items-stretch max-w-full">
          <ThornySpineDecor className="me-1" />

          <div className="flex flex-col justify-center gap-1 sm:gap-1.5 py-2">
            {menuItems.map((item, idx) => {
              const isSelected = activeIndex === idx;
              return (
                <button
                  key={item.id}
                  type="button"
                  onMouseEnter={() => setActiveIndex(idx)}
                  onFocus={() => setActiveIndex(idx)}
                  onClick={item.action}
                  className={`group relative flex items-center justify-between gap-5 w-[260px] sm:w-[330px] min-h-[48px] px-5 py-2.5 text-start transition-all cursor-pointer ${
                    isSelected ? 'text-[#ead3a8]' : 'text-[#9e9589] hover:text-[#ebe3d4]'
                  }`}
                >
                  {isSelected ? (
                    <span className="pointer-events-none absolute inset-0 ds-selection-beam" />
                  ) : (
                    <span className="pointer-events-none absolute bottom-0 left-4 right-4 h-px bg-gradient-to-r from-transparent via-[#c9a66b]/18 to-transparent" />
                  )}

                  <span className="relative z-10 flex items-center gap-2.5 min-w-0">
                    <span
                      className={`w-2 h-2 rotate-45 shrink-0 transition-opacity ${
                        isSelected
                          ? 'bg-[#dc2626] border border-[#ead3a8] opacity-100'
                          : 'opacity-0'
                      }`}
                      aria-hidden="true"
                    />
                    <span className="font-display text-sm sm:text-lg tracking-[0.08em] whitespace-nowrap truncate">
                      {item.label}
                    </span>
                  </span>
                </button>
              );
            })}
          </div>
        </nav>
      </div>

      {/* Footer Chronicle Bar */}
      <footer className="relative z-10 px-4 sm:px-10 pb-3 pt-2 border-t border-[#c9a66b]/15 bg-[#050404]/70 flex items-center justify-between gap-4 text-[11px] font-mono-num text-[#9e9589]">
        <span className="truncate">{copy.titleSub}</span>
        <span className="shrink-0 text-[#c9a66b]">
          {copy.bestRankLabel}: {saveData.bestStyleRank} · {saveData.clearedBiomes?.length ?? 0}/
          {BIOMES.length} 2D · {saveData.cleared3DStages?.length ?? 0}/{STAGE_3D_ORDER.length} 3D
        </span>
      </footer>
    </div>
  );
};
