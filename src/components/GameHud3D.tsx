import React, { useState } from 'react';
import { Crosshair, Gamepad2, Music, Pause, Sparkles, Swords, Volume2, VolumeX } from 'lucide-react';
import { RELICS } from '../game/data/progression';
import {
  CONTROLLER_GLYPHS,
  getDirection,
  getUiCopy,
  resolveControllerVendor,
  WEAPON_COPY,
} from '../game/i18n/translations';
import { toRomanRank } from '../game/storage/saveSystem';
import type { ControllerPromptStyle, HudSnapshot, Language } from '../game/types';
import { StyleRankCrest } from './StyleRankCrest';

interface GameHud3DProps {
  hud: HudSnapshot;
  language: Language;
  controllerPromptStyle: ControllerPromptStyle;
  muted: boolean;
  customOstActive?: boolean;
  onPause: () => void;
  onToggleMute: () => void;
  onOpenOst: () => void;
}

export const GameHud3D: React.FC<GameHud3DProps> = ({
  hud,
  language,
  controllerPromptStyle,
  muted,
  customOstActive = false,
  onPause,
  onToggleMute,
  onOpenOst,
}) => {
  const [portraitFailed, setPortraitFailed] = useState(false);
  const hpPct = Math.max(0, Math.min(1, hud.hp / Math.max(1, hud.maxHp)));
  const enPct = Math.max(0, Math.min(1, hud.energy / Math.max(1, hud.maxEnergy)));

  const copy = getUiCopy(language);
  const dir = getDirection(language);
  const weaponCopy = WEAPON_COPY[language]?.[hud.weapon] ?? WEAPON_COPY.en.sword;
  const resolvedVendor = resolveControllerVendor(controllerPromptStyle, hud.gamepadVendor);
  const padGlyphs = CONTROLLER_GLYPHS[resolvedVendor];

  return (
    <div
      dir="ltr"
      className="pointer-events-none fixed inset-0 z-20 flex flex-col justify-between p-2.5 sm:p-5"
    >
      {/* TOP BAR */}
      <div className="flex items-start justify-between gap-2 sm:gap-3">
        {/* TOP-LEFT: Dark Souls Tarnished-Gold Portrait + Vitality & Focus */}
        <div className="flex flex-col items-start">
          <div className="flex items-center">
            <div className="relative z-10 w-12 h-12 sm:w-16 sm:h-16 rounded-full p-[2.5px] bg-gradient-to-b from-[#ead3a8] via-[#8c734b] to-[#261c12] shadow-[0_6px_18px_rgba(0,0,0,0.85)] shrink-0">
              <div className="w-full h-full rounded-full overflow-hidden border border-[#120e0a] bg-[#070606]">
                {!portraitFailed ? (
                  <img
                    src="/src/assets/images/protagonist_portrait_1795869091758.jpg"
                    alt={copy.kaelenName}
                    referrerPolicy="no-referrer"
                    onError={() => setPortraitFailed(true)}
                    className="w-full h-full object-cover"
                  />
                ) : (
                  <div className="w-full h-full flex items-center justify-center text-xs font-display text-[#c9a66b]">
                    KN
                  </div>
                )}
              </div>
            </div>

            <div className="-ml-3 flex flex-col gap-1 min-w-[150px] sm:min-w-[250px]">
              <div className="relative h-4 sm:h-4.5 pl-4 pr-2 bg-[#0a0807]/95 border border-[#c9a66b]/65 skew-x-[-14deg] overflow-hidden shadow-md">
                <div
                  className="h-full bg-gradient-to-r from-[#5c0d11] via-[#991b1b] to-[#dc2626] transition-transform duration-150 origin-left"
                  style={{ transform: `scaleX(${hpPct})` }}
                />
                <span className="absolute right-2 top-1/2 -translate-y-1/2 skew-x-[14deg] text-[10px] font-mono-num font-bold text-[#ebe3d4] drop-shadow">
                  {hud.hp}/{hud.maxHp}
                </span>
              </div>

              <div className="relative h-3 sm:h-3.5 w-[86%] pl-4 pr-2 bg-[#0a0807]/95 border border-[#c9a66b]/50 skew-x-[-14deg] overflow-hidden shadow-md">
                <div
                  className="h-full bg-gradient-to-r from-[#164e32] via-[#15803d] to-[#4ade80] transition-transform duration-150 origin-left"
                  style={{ transform: `scaleX(${enPct})` }}
                />
                <span className="absolute right-2 top-1/2 -translate-y-1/2 skew-x-[14deg] text-[9px] font-mono-num font-bold text-[#ebe3d4] drop-shadow">
                  {hud.energy}
                </span>
              </div>

              <div dir={dir} className="pl-4 flex flex-wrap items-center gap-x-2 text-[10px] font-mono-num uppercase">
                <span className="font-bold text-[#ead3a8]">
                  {weaponCopy.name} {toRomanRank(hud.weaponLevel || 1)}
                </span>
                {hud.eclipseTriggerActive && (
                  <span className="text-[#fbbf24] font-bold">· ECLIPSE</span>
                )}
              </div>
            </div>
          </div>

          {hud.activeRelics.length > 0 && (
            <div className="mt-2 hidden sm:flex items-center gap-1.5 text-[10px] text-[#ebe3d4]/85 bg-[#0a0807]/85 px-2.5 py-0.5 border border-[#c9a66b]/25">
              <Sparkles className="w-3 h-3 text-[#c9a66b] shrink-0" />
              <span className="truncate max-w-[220px]">
                {hud.activeRelics
                  .map((id) => RELICS.find((r) => r.id === id)?.name || id)
                  .join(' · ')}
              </span>
            </div>
          )}
        </div>

        {/* TOP-CENTER: Chamber & Enemies + Lock-On Target + Banner */}
        <div className="flex flex-col items-center">
          <div
            dir={dir}
            className="relative flex items-center gap-2 sm:gap-3 px-3.5 sm:px-6 py-1.5 bg-[#0a0807]/92 border border-[#c9a66b]/55 rounded-[2px] shadow-lg font-mono-num text-[11px] sm:text-sm text-[#ebe3d4]"
          >
            {hud.roadTier === 'nightmare' && (
              <span className="text-[#c084fc] font-bold uppercase">{copy.hudNightmare} ·</span>
            )}
            <span className="font-display tracking-wider text-[#ead3a8]">
              {copy.chamberLabel} {hud.chamberIndex ?? hud.waveIndex}/{hud.totalChambers ?? hud.totalWaves}
            </span>
            <span aria-hidden="true" className="text-[#c9a66b]/40">
              |
            </span>
            <span className="inline-flex items-center gap-1 text-[#ebe3d4]">
              <Swords className="w-3.5 h-3.5 text-[#dc2626]" />
              <span>{hud.enemiesRemaining}</span>
            </span>
          </div>

          {hud.lockTargetName && (
            <div className="mt-1.5 px-3 py-1 bg-[#0a0807]/90 border border-[#c9a66b]/55 rounded-[2px] flex items-center gap-2 text-[10px] font-mono-num">
              <Crosshair className="w-3 h-3 text-[#ead3a8]" />
              <span className="text-[#ead3a8] font-bold">{hud.lockTargetName}</span>
              <div className="w-16 h-1.5 bg-white/15 overflow-hidden">
                <div
                  className="h-full bg-[#dc2626] origin-left"
                  style={{ transform: `scaleX(${hud.lockTargetHpPct ?? 1})` }}
                />
              </div>
            </div>
          )}

          {hud.bannerText && (
            <div dir={dir} className="flex flex-col items-center text-center mt-2 animate-modal-reveal">
              <div className="px-6 py-1.5 bg-[#090706]/92 border-y border-[#c9a66b]/60 font-display text-xs sm:text-sm tracking-[0.14em] text-[#ead3a8]">
                {hud.bannerText}
              </div>
            </div>
          )}
        </div>

        {/* TOP-RIGHT: Shards + Forge Ore + Eclipse Cores + Controls */}
        <div className="pointer-events-auto flex items-center gap-1.5 sm:gap-2">
          {hud.gamepadConnected && (
            <span
              title={hud.gamepadName || padGlyphs.label}
              className="hidden sm:inline-flex items-center gap-1.5 text-[11px] font-mono-num text-[#c9a66b] px-2.5 py-1 bg-[#0a0807]/90 border border-[#c9a66b]/35"
            >
              <Gamepad2 className="w-3.5 h-3.5" />
              <span>{resolvedVendor === 'playstation' ? 'PS' : 'XBOX'}</span>
            </span>
          )}

          <div className="flex items-center gap-2 sm:gap-2.5 px-2.5 py-1.5 bg-[#0a0807]/92 border border-[#c9a66b]/45 rounded-[2px] shadow-lg font-mono-num font-bold text-xs text-[#ebe3d4]">
            <span className="inline-flex items-center gap-1" title={copy.shardsLabel}>
              <svg viewBox="0 0 24 24" className="w-3.5 h-3.5 shrink-0" aria-hidden="true">
                <polygon points="12,2 19,9 12,22 5,9" fill="#b91c1c" stroke="#c9a66b" strokeWidth="1.2" />
              </svg>
              <span>{hud.runShards}</span>
            </span>
            <span className="inline-flex items-center gap-1 text-[#fb923c]" title={copy.forgeOreLabel}>
              <span>⚒</span>
              <span>{hud.runForgeOre ?? 0}</span>
            </span>
            <span className="hidden sm:inline-flex items-center gap-1 text-[#c084fc]" title={copy.eclipseCoresLabel}>
              <span>✦</span>
              <span>{hud.runEclipseCores ?? 0}</span>
            </span>
          </div>

          <button
            type="button"
            onClick={onOpenOst}
            aria-label={copy.ost}
            className={`min-w-[44px] min-h-[44px] rounded-[2px] border flex items-center justify-center cursor-pointer transition-colors ${
              customOstActive
                ? 'border-[#c9a66b] bg-[#2a0c0f]/92 text-[#ead3a8] hover:text-white'
                : 'border-[#c9a66b]/35 bg-[#0a0807]/92 text-[#c9a66b] hover:text-[#ebe3d4] hover:border-[#c9a66b]'
            }`}
          >
            <Music className="w-4 h-4" />
          </button>

          <button
            type="button"
            onClick={onToggleMute}
            aria-label={copy.muteAll}
            className="min-w-[44px] min-h-[44px] rounded-[2px] border border-[#c9a66b]/35 bg-[#0a0807]/92 text-[#c9a66b] hover:text-[#ebe3d4] hover:border-[#c9a66b] flex items-center justify-center cursor-pointer transition-colors"
          >
            {muted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
          </button>

          <button
            type="button"
            onClick={onPause}
            aria-label={copy.gamePaused}
            className="min-w-[44px] min-h-[44px] rounded-[2px] border border-[#c9a66b]/65 bg-[#0a0807]/92 text-[#ead3a8] hover:border-[#ead3a8] hover:bg-[#1e1410] flex items-center justify-center cursor-pointer shadow-lg transition-colors"
          >
            <Pause className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* DMC5 RIGHT-FLANK DYNAMIC STYLE RANK CREST */}
      <StyleRankCrest hud={hud} />

      {/* DARK SOULS BOSS BAR + Desktop Controls Hint */}
      <div className="flex flex-col items-center gap-1.5">
        {hud.boss && (
          <div dir={dir} className="mx-auto w-full max-w-lg sm:max-w-2xl pb-1">
            <div className="flex items-baseline justify-between mb-1 px-1">
              <div className="flex items-center gap-2">
                <Swords className="w-4 h-4 text-[#c9a66b]" />
                <span className="font-display font-bold text-sm sm:text-base text-[#ebe3d4] tracking-[0.08em]">
                  {hud.boss.name}
                </span>
                {hud.boss.phase === 2 && (
                  <span className="text-[11px] font-mono-num text-[#ead3a8]">· II</span>
                )}
              </div>
              <span className="text-xs font-mono-num text-[#c9a66b]">
                {hud.boss.hp} / {hud.boss.maxHp}
              </span>
            </div>

            <div dir="ltr" className="h-3 w-full bg-[#070606]/95 border border-[#c9a66b]/70 overflow-hidden shadow-[0_0_16px_rgba(0,0,0,0.9)]">
              <div
                className="h-full bg-gradient-to-r from-[#5c0d11] via-[#991b1b] to-[#dc2626] transition-transform duration-100 origin-left"
                style={{
                  transform: `scaleX(${Math.max(0, hud.boss.hp / Math.max(1, hud.boss.maxHp))})`,
                }}
              />
            </div>

            <div dir="ltr" className="mt-1 h-1.5 w-full bg-[#070606]/90 border border-[#c9a66b]/25 overflow-hidden">
              <div
                className="h-full transition-transform duration-100 origin-left"
                style={{
                  backgroundColor: hud.boss.staggered ? '#ffffff' : '#c9a66b',
                  transform: `scaleX(${Math.max(0, hud.boss.poise / Math.max(1, hud.boss.maxPoise))})`,
                }}
              />
            </div>
          </div>
        )}

        <div className="hidden md:block text-[10px] font-mono-num text-[#ebe3d4]/60 bg-[#070606]/80 px-3 py-0.5 border border-[#c9a66b]/20">
          WASD Move · 1-4 Swap Weapons (Sword / Scythe / Dual Blades / Twin Pistols) · LClick/J Light · RClick/K Heavy · Space Jump · Shift Dodge · L Parry · U Art · R Eclipse · C Lock-On
        </div>
      </div>
    </div>
  );
};
