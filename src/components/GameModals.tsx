import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ChevronDown,
  ChevronUp,
  Gamepad2,
  Globe,
  Heart,
  Music,
  RotateCcw,
  Sparkles,
  Swords,
  Trophy,
} from 'lucide-react';
import { RELICS, RUNES } from '../game/data/progression';
import { WEAPONS } from '../game/data/weapons';
import type { RunSummary } from '../game/engine/GameEngine';
import {
  CONTROLLER_GLYPHS,
  getDirection,
  getUiCopy,
  OATH_LABELS,
  resolveControllerVendor,
  WEAPON_COPY,
} from '../game/i18n/translations';
import type {
  GameSettings,
  HudSnapshot,
  Language,
  OathModifierId,
  QualityPreset,
  RelicDef,
  SaveData,
  TargetFps,
} from '../game/types';
import {
  GothicBackdrop,
  GothicCloseButton,
  GothicDivider,
  GothicPanel,
  ThornyMenuRow,
  ThornySpineDecor,
} from './GothicFrame';

interface PauseModalProps {
  hud: HudSnapshot | null;
  saveData: SaveData;
  onResume: () => void;
  onRestart: () => void;
  onOpenTutorial: () => void;
  onOpenSettings: () => void;
  onOpenOst: () => void;
  onQuitToTitle: () => void;
}

export const PauseModal: React.FC<PauseModalProps> = ({
  hud,
  saveData,
  onResume,
  onRestart,
  onOpenTutorial,
  onOpenSettings,
  onOpenOst,
  onQuitToTitle,
}) => {
  const [activeIndex, setActiveIndex] = useState(0);
  const [showCombos, setShowCombos] = useState(false);

  const language = saveData.settings.language ?? 'en';
  const copy = getUiCopy(language);
  const dir = getDirection(language);
  const oathLabels = OATH_LABELS[language] ?? OATH_LABELS.en;
  const activeWeapon = hud ? WEAPONS[hud.weapon] : WEAPONS[saveData.equippedWeapon];
  const weaponCopy = WEAPON_COPY[language]?.[activeWeapon.id] ?? WEAPON_COPY.en.sword;
  const equippedRunes = RUNES.filter((r) => saveData.equippedRunes.includes(r.id));
  const collectedRelics = RELICS.filter((r) => hud?.activeRelics.includes(r.id));

  const menuItems = useMemo(
    () => [
      { id: 'resume', label: copy.resume, action: onResume },
      { id: 'restart', label: copy.restartStage, action: onRestart },
      { id: 'tutorial', label: copy.tutorial, action: onOpenTutorial },
      {
        id: 'ost',
        label: copy.ost,
        hint:
          saveData.ost?.mode === 'custom' && saveData.ost.activeTrack
            ? saveData.ost.activeTrack.title
            : undefined,
        action: onOpenOst,
      },
      { id: 'settings', label: copy.options, action: onOpenSettings },
      { id: 'quit', label: copy.returnTitle, action: onQuitToTitle },
    ],
    [
      copy.options,
      copy.ost,
      copy.restartStage,
      copy.resume,
      copy.returnTitle,
      copy.tutorial,
      onOpenOst,
      onOpenSettings,
      onOpenTutorial,
      onQuitToTitle,
      onRestart,
      onResume,
      saveData.ost,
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
      } else if (e.code === 'Enter') {
        e.preventDefault();
        triggerActive();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [menuItems.length, triggerActive]);

  const formatDuration = (sec: number) => {
    const mins = Math.floor(sec / 60);
    const rem = Math.floor(sec % 60);
    return `${mins}:${rem.toString().padStart(2, '0')}`;
  };

  return (
    <GothicBackdrop>
      <GothicPanel className="max-w-3xl max-h-[92vh] flex flex-col">
        <div
          dir={dir}
          className="px-5 sm:px-6 py-4 border-b border-[#c9a66b]/25 bg-[#090706]/95 flex items-center justify-between gap-4"
        >
          <div className="min-w-0">
            <div className="text-[11px] font-mono-num uppercase tracking-[0.2em] text-[#c9a66b] truncate">
              {hud
                ? `${hud.biomeName} · ${hud.mode === '3d' ? copy.chamberLabel : copy.hudWave} ${
                    hud.mode === '3d' ? hud.chamberIndex ?? hud.waveIndex : hud.waveIndex
                  }/${hud.totalWaves}${hud.roadTier === 'nightmare' ? ` · ${copy.hudNightmare}` : ''}`
                : copy.gamePaused}
            </div>
            <h2 className="font-display text-lg sm:text-2xl font-bold tracking-[0.14em] text-[#ead3a8] uppercase mt-0.5 truncate">
              {copy.gamePaused}
            </h2>
          </div>

          <GothicCloseButton onClick={onResume} label={copy.resume} />
        </div>

        <div
          dir={dir}
          className="flex-1 min-h-0 overflow-y-auto p-4 sm:p-6 grid grid-cols-1 md:grid-cols-12 gap-5 items-start"
        >
          <nav aria-label="Pause Menu" className="md:col-span-6 flex items-stretch">
            <ThornySpineDecor className="me-1" />
            <div className="flex-1 flex flex-col justify-center gap-1 py-1">
              {menuItems.map((item, idx) => (
                <ThornyMenuRow
                  key={item.id}
                  label={item.label}
                  hint={item.hint}
                  selected={activeIndex === idx}
                  onMouseEnter={() => setActiveIndex(idx)}
                  onFocus={() => setActiveIndex(idx)}
                  onClick={item.action}
                />
              ))}
            </div>
          </nav>

          <div className="md:col-span-6 space-y-4 pt-1">
            {hud && (
              <div>
                <div className="text-[11px] font-mono-num uppercase tracking-wider text-[#c9a66b]">
                  {oathLabels[hud.oath]?.label}
                </div>
                <div className="mt-2 grid grid-cols-2 gap-x-4 gap-y-2 text-xs font-mono-num">
                  <div>
                    <span className="text-[#9e9589]">⏱ </span>
                    <span className="text-[#ebe3d4] font-semibold">
                      {formatDuration(hud.runTimeSec)}
                    </span>
                  </div>
                  <div>
                    <span className="text-[#9e9589]">{copy.bestRankLabel}: </span>
                    <span className="text-[#ead3a8] font-semibold">
                      {hud.styleRank} ({hud.comboCount})
                    </span>
                  </div>
                  <div>
                    <span className="text-[#9e9589]">{copy.killsLabel}: </span>
                    <span className="text-[#ebe3d4] font-semibold">
                      {hud.kills} · +{hud.runShards}♦
                    </span>
                  </div>
                  <div>
                    <span className="text-[#9e9589]">⚒ / ✦: </span>
                    <span className="text-[#fb923c] font-semibold">
                      +{hud.runForgeOre ?? 0} /{' '}
                      <span className="text-[#c084fc]">+{hud.runEclipseCores ?? 0}</span>
                    </span>
                  </div>
                </div>
              </div>
            )}

            <GothicDivider />

            <div className="space-y-2 text-xs">
              <div className="flex items-center justify-between gap-2">
                <span className="font-display uppercase tracking-wider text-[#ead3a8]">
                  {weaponCopy.name}
                </span>
                <span className="font-mono-num text-[11px] text-[#9e9589]">
                  {activeWeapon.specialName}
                </span>
              </div>

              <div className="text-[11px] text-[#9e9589]">
                <span className="text-[#c9a66b]">{copy.runesTab}: </span>
                {equippedRunes.length > 0 ? equippedRunes.map((r) => r.name).join(' · ') : '—'}
              </div>

              {collectedRelics.length > 0 && (
                <div className="text-[11px] text-[#9e9589]">
                  <span className="text-[#dc2626]">Relics: </span>
                  {collectedRelics.map((r) => r.name).join(' · ')}
                </div>
              )}
            </div>

            <GothicDivider />

            <div>
              <button
                type="button"
                onClick={() => setShowCombos((v) => !v)}
                className="w-full min-h-[44px] flex items-center justify-between py-1 text-xs font-display tracking-wider uppercase text-[#c9a66b] hover:text-[#ead3a8] cursor-pointer"
              >
                <span>
                  {weaponCopy.name} ({activeWeapon.combos.length})
                </span>
                {showCombos ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
              </button>

              {showCombos && (
                <div className="mt-2 space-y-1.5 max-h-40 overflow-y-auto pe-1">
                  {activeWeapon.combos.map((combo) => (
                    <div
                      key={combo.name}
                      className="flex items-center justify-between gap-2 py-1 border-b border-white/5 text-[11px]"
                    >
                      <span className="text-[#ebe3d4] truncate">{combo.name}</span>
                      <span
                        className="font-mono-num font-bold shrink-0"
                        style={{ color: activeWeapon.accentColor }}
                      >
                        {combo.input}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      </GothicPanel>
    </GothicBackdrop>
  );
};

interface RewardModalProps {
  choices: RelicDef[];
  language: Language;
  onPick: (id: string) => void;
}

export const RewardModal: React.FC<RewardModalProps> = ({ choices, language, onPick }) => {
  const copy = getUiCopy(language);
  const dir = getDirection(language);

  return (
    <GothicBackdrop>
      <GothicPanel className="max-w-3xl max-h-[92vh] overflow-y-auto">
        <div dir={dir} className="p-5 sm:p-7">
          <div className="text-center mb-5">
            <h2 className="font-display text-xl sm:text-2xl font-bold text-[#ead3a8] uppercase tracking-[0.14em]">
              {copy.chooseRelic}
            </h2>
            <GothicDivider className="mt-3 max-w-xs mx-auto" />
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {choices.map((relic) => (
              <button
                key={relic.id}
                type="button"
                onClick={() => onPick(relic.id)}
                className="relative min-h-[120px] text-start flex flex-col justify-between p-4 sm:p-5 rounded-[2px] border border-[#c9a66b]/30 bg-[#0d0a08] hover:border-[#ead3a8] hover:bg-[#1a120e] transition-all cursor-pointer"
              >
                <div>
                  <div className="flex items-center justify-between text-[11px] font-mono-num">
                    <span style={{ color: relic.accentColor }}>{relic.rarity}</span>
                    <Sparkles className="w-3.5 h-3.5" style={{ color: relic.accentColor }} />
                  </div>
                  <h3 className="font-display text-base font-bold text-[#ebe3d4] mt-2">
                    {relic.name}
                  </h3>
                  <p className="text-xs text-[#9e9589] mt-2 leading-relaxed">
                    {relic.description}
                  </p>
                </div>
                <div className="mt-4 pt-3 border-t border-[#c9a66b]/15 text-xs font-semibold text-[#ead3a8]">
                  {relic.effectTag}
                </div>
              </button>
            ))}

            {choices.length < 3 && (
              <button
                type="button"
                onClick={() => onPick('shrine_heal')}
                className="relative min-h-[120px] text-start flex flex-col justify-between p-4 sm:p-5 rounded-[2px] border border-[#c9a66b]/30 bg-[#0d0a08] hover:border-[#86efac]/80 hover:bg-[#101812] transition-all cursor-pointer"
              >
                <div>
                  <div className="flex items-center justify-between text-[11px] font-mono-num text-[#86efac]">
                    <span>+45 HP</span>
                    <Heart className="w-3.5 h-3.5" />
                  </div>
                  <h3 className="font-display text-base font-bold text-[#ebe3d4] mt-2">
                    {copy.healShrine}
                  </h3>
                  <p className="text-xs text-[#9e9589] mt-2 leading-relaxed">
                    {copy.healShrineDesc}
                  </p>
                </div>
              </button>
            )}
          </div>
        </div>
      </GothicPanel>
    </GothicBackdrop>
  );
};

interface EndRunModalProps {
  summary: RunSummary;
  language: Language;
  oath?: OathModifierId;
  onPlayAgain: () => void;
  onOpenArmory: () => void;
  onQuitToTitle: () => void;
}

export const EndRunModal: React.FC<EndRunModalProps> = ({
  summary,
  language,
  oath = 'standard',
  onPlayAgain,
  onOpenArmory,
  onQuitToTitle,
}) => {
  const copy = getUiCopy(language);
  const dir = getDirection(language);
  const oathLabels = OATH_LABELS[language] ?? OATH_LABELS.en;

  const soulsBanner = summary.victory
    ? language === 'ar'
      ? 'تـم تـدمـيـر سـيـد الـكـسـوف'
      : language === 'fr'
        ? 'SEIGNEUR DE L’ÉCLIPSE VAINCU'
        : 'HEIR OF ECLIPSE VANQUISHED'
    : language === 'ar'
      ? 'لـقـد مـتّ'
      : language === 'fr'
        ? 'VOUS AVEZ PÉRI'
        : 'YOU DIED';

  return (
    <GothicBackdrop>
      <GothicPanel className="max-w-lg max-h-[92vh] overflow-y-auto">
        <div dir={dir} className="p-5 sm:p-7 text-center">
          {/* Dark Souls Horizontal Fade Title Banner */}
          <div className="relative py-4 mb-4 border-y border-[#c9a66b]/35 bg-gradient-to-r from-transparent via-black/95 to-transparent">
            <div
              className={`mx-auto w-11 h-11 rounded-full border flex items-center justify-center mb-2 ${
                summary.victory
                  ? 'border-[#c9a66b] bg-[#1c140a]'
                  : 'border-[#991b1b] bg-[#1e0808]'
              }`}
            >
              {summary.victory ? (
                <Trophy className="w-5 h-5 text-[#ead3a8]" />
              ) : (
                <Swords className="w-5 h-5 text-[#dc2626]" />
              )}
            </div>

            <div
              className={`animate-ds-banner font-display text-2xl sm:text-3xl font-extrabold uppercase ${
                summary.victory ? 'text-[#ead3a8]' : 'text-[#b91c1c]'
              }`}
              style={{
                textShadow: summary.victory
                  ? '0 0 24px rgba(201,166,107,0.55), 0 3px 8px rgba(0,0,0,0.95)'
                  : '0 0 26px rgba(185,28,28,0.65), 0 3px 8px rgba(0,0,0,0.95)',
              }}
            >
              {soulsBanner}
            </div>
            <div className="text-xs font-display tracking-wider text-[#ebe3d4]/85 mt-1">
              {summary.victory ? copy.victoryTitle : copy.defeatTitle}
            </div>
            <p className="text-[11px] text-[#9e9589] mt-1 font-mono-num">
              {summary.biomeName}
              {summary.roadTier === 'nightmare' ? ` · ${copy.hudNightmare}` : ''}
              {oath !== 'standard' ? ` · ${oathLabels[oath]?.label}` : ''}
            </p>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 gap-y-3 gap-x-4 text-start font-mono-num text-xs">
            <div>
              <div className="text-[10px] uppercase tracking-wider text-[#9e9589]">
                {copy.bestRankLabel}
              </div>
              <div className="text-lg font-bold text-[#ead3a8]">{summary.bestStyleRank}</div>
            </div>
            <div>
              <div className="text-[10px] uppercase tracking-wider text-[#9e9589]">
                {copy.shardsBanked}
              </div>
              <div className="text-lg font-bold text-[#ebe3d4]">+{summary.shardsEarned}</div>
            </div>
            <div>
              <div className="text-[10px] uppercase tracking-wider text-[#9e9589]">
                {copy.killsLabel}
              </div>
              <div className="text-lg font-bold text-[#ebe3d4]">{summary.kills}</div>
            </div>
            <div>
              <div className="text-[10px] uppercase tracking-wider text-[#9e9589]">
                {copy.forgeOreLabel}
              </div>
              <div className="text-base font-bold text-[#fb923c]">
                +{summary.forgeOreEarned ?? 0} ⚒
              </div>
            </div>
            <div>
              <div className="text-[10px] uppercase tracking-wider text-[#9e9589]">
                {copy.eclipseCoresLabel}
              </div>
              <div className="text-base font-bold text-[#c084fc]">
                +{summary.eclipseCoresEarned ?? 0} ✦
              </div>
            </div>
            <div>
              <div className="text-[10px] uppercase tracking-wider text-[#9e9589]">
                Parry / Dash
              </div>
              <div className="text-base font-bold text-[#c9a66b]">
                {summary.perfectParries} / {summary.perfectDodges}
              </div>
            </div>
          </div>

          <div className="mt-6 flex flex-col gap-2">
            <button
              type="button"
              onClick={onPlayAgain}
              className="w-full min-h-[48px] rounded-[2px] ds-btn-primary text-[#ead3a8] text-sm font-display font-bold tracking-wider uppercase transition-all flex items-center justify-center gap-2 cursor-pointer whitespace-nowrap"
            >
              <RotateCcw className="w-4 h-4" />
              <span>{copy.retry}</span>
            </button>
            <button
              type="button"
              onClick={onOpenArmory}
              className="w-full min-h-[44px] rounded-[2px] ds-btn-secondary text-[#ebe3d4] text-sm font-display tracking-wider cursor-pointer whitespace-nowrap"
            >
              {copy.armory}
            </button>
            <button
              type="button"
              onClick={onQuitToTitle}
              className="w-full min-h-[44px] rounded-[2px] text-[#9e9589] hover:text-[#ead3a8] text-xs font-display tracking-wider uppercase cursor-pointer"
            >
              {copy.returnTitle}
            </button>
          </div>
        </div>
      </GothicPanel>
    </GothicBackdrop>
  );
};

interface SettingsModalProps {
  saveData: SaveData;
  hud: HudSnapshot | null;
  onUpdateSettings: (patch: Partial<GameSettings>) => void;
  onOpenOst: () => void;
  onResetSave: () => void;
  onClose: () => void;
}

export const SettingsModal: React.FC<SettingsModalProps> = ({
  saveData,
  hud,
  onUpdateSettings,
  onOpenOst,
  onResetSave,
  onClose,
}) => {
  const [showAdvanced, setShowAdvanced] = useState(false);
  const [confirmReset, setConfirmReset] = useState(false);

  const s = saveData.settings;
  const language = s.language ?? 'en';
  const copy = getUiCopy(language);
  const dir = getDirection(language);

  const touchScale = s.touchScale ?? 1;
  const touchOpacity = s.touchOpacity ?? 0.88;
  const controllerStyle = s.controllerPromptStyle ?? 'auto';
  const detectedVendor = hud?.gamepadVendor ?? 'none';
  const resolvedVendor = resolveControllerVendor(controllerStyle, detectedVendor);
  const glyphs = CONTROLLER_GLYPHS[resolvedVendor];

  return (
    <GothicBackdrop zIndexClass="z-50">
      <GothicPanel className="max-w-xl max-h-[92vh] flex flex-col">
        <div
          dir={dir}
          className="flex items-center justify-between px-5 sm:px-6 py-4 border-b border-[#c9a66b]/25 bg-[#090706]/95"
        >
          <h2 className="font-display text-lg font-bold tracking-[0.14em] text-[#ead3a8] uppercase">
            {copy.settingsTitle}
          </h2>
          <GothicCloseButton onClick={onClose} label={copy.close} />
        </div>

        <div dir={dir} className="px-5 sm:px-6 py-5 space-y-5 overflow-y-auto text-sm">
          {/* Language */}
          <section className="space-y-2.5">
            <div className="flex items-center gap-2 text-[11px] font-mono-num tracking-[0.2em] uppercase text-[#c9a66b]">
              <Globe className="w-3.5 h-3.5" />
              <span>{copy.languageLabel}</span>
            </div>
            <div className="grid grid-cols-3 gap-2">
              {(
                [
                  { id: 'en', label: 'English' },
                  { id: 'ar', label: 'العربية' },
                  { id: 'fr', label: 'Français' },
                ] as { id: Language; label: string }[]
              ).map((lang) => (
                <button
                  key={lang.id}
                  type="button"
                  onClick={() => onUpdateSettings({ language: lang.id })}
                  className={`min-h-[44px] rounded-[2px] border text-xs font-bold transition-colors cursor-pointer ${
                    language === lang.id
                      ? 'ds-btn-primary text-[#ead3a8]'
                      : 'bg-[#0e0b09] border-[#c9a66b]/20 text-[#9e9589] hover:text-[#ebe3d4]'
                  }`}
                >
                  {lang.label}
                </button>
              ))}
            </div>
          </section>

          <GothicDivider />

          {/* Touch Controls & Controller Support */}
          <section className="space-y-3.5 text-xs">
            <div className="flex items-center gap-2 text-[11px] font-mono-num tracking-[0.2em] uppercase text-[#c9a66b]">
              <Gamepad2 className="w-3.5 h-3.5" />
              <span>{copy.controlsTab}</span>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-[#ebe3d4]">{copy.touchMode}</span>
              <div className="flex gap-1.5">
                {(
                  [
                    { id: 'auto', label: copy.touchModeAuto },
                    { id: 'always', label: copy.touchModeAlways },
                    { id: 'off', label: copy.touchModeOff },
                  ] as const
                ).map((mode) => (
                  <button
                    key={mode.id}
                    type="button"
                    onClick={() => onUpdateSettings({ touchControlsMode: mode.id })}
                    className={`min-h-[44px] px-3 rounded-[2px] border cursor-pointer whitespace-nowrap ${
                      s.touchControlsMode === mode.id
                        ? 'ds-btn-primary text-[#ead3a8]'
                        : 'bg-[#0e0b09] border-[#c9a66b]/20 text-[#9e9589] hover:text-[#ebe3d4]'
                    }`}
                  >
                    {mode.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="space-y-1">
                <div className="flex items-center justify-between">
                  <span className="text-[#ebe3d4]">{copy.touchSize}</span>
                  <span className="font-mono-num text-[#ead3a8]">
                    {Math.round(touchScale * 100)}%
                  </span>
                </div>
                <input
                  type="range"
                  min={0.65}
                  max={1.45}
                  step={0.05}
                  value={touchScale}
                  onChange={(e) => onUpdateSettings({ touchScale: parseFloat(e.target.value) })}
                  className="w-full h-8 accent-[#991b1b] cursor-pointer"
                />
              </div>

              <div className="space-y-1">
                <div className="flex items-center justify-between">
                  <span className="text-[#ebe3d4]">{copy.touchOpacity}</span>
                  <span className="font-mono-num text-[#ead3a8]">
                    {Math.round(touchOpacity * 100)}%
                  </span>
                </div>
                <input
                  type="range"
                  min={0.3}
                  max={1.0}
                  step={0.05}
                  value={touchOpacity}
                  onChange={(e) => onUpdateSettings({ touchOpacity: parseFloat(e.target.value) })}
                  className="w-full h-8 accent-[#991b1b] cursor-pointer"
                />
              </div>
            </div>

            <div className="p-3 rounded-[2px] border border-[#c9a66b]/25 bg-[#070605] flex items-center justify-between gap-3">
              <span className="text-[11px] text-[#9e9589]">{copy.touchPreviewTitle}</span>
              <div
                dir="ltr"
                style={{ opacity: touchOpacity }}
                className="flex items-center gap-3 transition-opacity"
              >
                <div
                  style={{
                    width: Math.round(46 * touchScale),
                    height: Math.round(46 * touchScale),
                  }}
                  className="rounded-full border-2 border-[#c9a66b] bg-gradient-to-b from-[#6d151b] to-[#260507] flex items-center justify-center text-[9px] font-bold text-[#ead3a8]"
                >
                  {copy.touchHeavy}
                </div>
                <div
                  style={{
                    width: Math.round(42 * touchScale),
                    height: Math.round(42 * touchScale),
                  }}
                  className="rounded-[2px] border-2 border-[#ead3a8] bg-gradient-to-b from-[#422006] to-[#160c04] flex items-center justify-center text-[8px] font-bold text-[#ead3a8]"
                >
                  {copy.touchParry}
                </div>
              </div>
            </div>

            <div className="space-y-2 pt-1">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[#ebe3d4]">{copy.controllerStyle}</span>
                <span className="text-[11px] font-mono-num text-[#c9a66b]">
                  {glyphs.confirm}/{glyphs.cancel}/{glyphs.light}/{glyphs.heavy} · {glyphs.parry}/
                  {glyphs.special} · {glyphs.eclipse}
                </span>
              </div>

              <div className="grid grid-cols-3 gap-2">
                {(
                  [
                    { id: 'auto', label: copy.controllerAuto },
                    { id: 'playstation', label: copy.controllerPS },
                    { id: 'xbox', label: copy.controllerXbox },
                  ] as const
                ).map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => onUpdateSettings({ controllerPromptStyle: opt.id })}
                    className={`min-h-[44px] px-2 rounded-[2px] border text-[11px] font-medium cursor-pointer ${
                      controllerStyle === opt.id
                        ? 'ds-btn-primary text-[#ead3a8]'
                        : 'bg-[#0e0b09] border-[#c9a66b]/20 text-[#9e9589] hover:text-[#ebe3d4]'
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>

              <label className="flex items-center justify-between min-h-[44px] px-3 rounded-[2px] border border-[#c9a66b]/20 bg-[#0b0908] cursor-pointer">
                <span className="text-[#ebe3d4]">{copy.controllerVibration}</span>
                <input
                  type="checkbox"
                  checked={s.gamepadVibration ?? true}
                  onChange={(e) => onUpdateSettings({ gamepadVibration: e.target.checked })}
                  className="w-5 h-5 accent-[#991b1b]"
                />
              </label>

              <div className="text-[11px] font-mono-num text-[#9e9589]">
                {hud?.gamepadConnected
                  ? `${copy.detectedController}: ${hud.gamepadName || glyphs.label}`
                  : copy.noController}
              </div>

              <div className="pt-2 border-t border-[#c9a66b]/15 grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="space-y-1">
                  <div className="flex items-center justify-between">
                    <span className="text-[#ebe3d4]">{copy.cameraDistance3D}</span>
                    <span className="font-mono-num text-[#ead3a8]">
                      {(s.cameraDistance3D ?? 6.4).toFixed(1)}m
                    </span>
                  </div>
                  <input
                    type="range"
                    min={4.2}
                    max={9.5}
                    step={0.2}
                    value={s.cameraDistance3D ?? 6.4}
                    onChange={(e) =>
                      onUpdateSettings({ cameraDistance3D: parseFloat(e.target.value) })
                    }
                    className="w-full h-8 accent-[#c9a66b] cursor-pointer"
                  />
                </div>

                <div className="space-y-1">
                  <div className="flex items-center justify-between">
                    <span className="text-[#ebe3d4]">{copy.cameraSensitivity3D}</span>
                    <span className="font-mono-num text-[#ead3a8]">
                      {Math.round((s.cameraSensitivity3D ?? 1.0) * 100)}%
                    </span>
                  </div>
                  <input
                    type="range"
                    min={0.4}
                    max={2.0}
                    step={0.1}
                    value={s.cameraSensitivity3D ?? 1.0}
                    onChange={(e) =>
                      onUpdateSettings({ cameraSensitivity3D: parseFloat(e.target.value) })
                    }
                    className="w-full h-8 accent-[#c9a66b] cursor-pointer"
                  />
                </div>
              </div>

              <label className="flex items-center justify-between min-h-[42px] px-3 rounded-[2px] border border-[#c9a66b]/20 bg-[#0b0908] cursor-pointer">
                <span className="text-[#ebe3d4]">{copy.invertCameraY3D}</span>
                <input
                  type="checkbox"
                  checked={s.invertCameraY3D ?? false}
                  onChange={(e) => onUpdateSettings({ invertCameraY3D: e.target.checked })}
                  className="w-5 h-5 accent-[#c9a66b]"
                />
              </label>
            </div>
          </section>

          <GothicDivider />

          {/* Audio & Soundtrack */}
          <section className="space-y-3">
            <div className="text-[11px] font-mono-num tracking-[0.2em] uppercase text-[#c9a66b]">
              {copy.audioTab}
            </div>

            <div className="space-y-1">
              <div className="flex items-center justify-between text-xs">
                <span className="text-[#ebe3d4]">{copy.musicVolume}</span>
                <span className="font-mono-num text-[#c9a66b]">
                  {Math.round(s.musicVolume * 100)}%
                </span>
              </div>
              <input
                type="range"
                min={0}
                max={1}
                step={0.05}
                value={s.musicVolume}
                onChange={(e) => onUpdateSettings({ musicVolume: parseFloat(e.target.value) })}
                className="w-full h-8 accent-[#991b1b]"
              />
            </div>

            <div className="space-y-1">
              <div className="flex items-center justify-between text-xs">
                <span className="text-[#ebe3d4]">{copy.sfxVolume}</span>
                <span className="font-mono-num text-[#c9a66b]">
                  {Math.round(s.sfxVolume * 100)}%
                </span>
              </div>
              <input
                type="range"
                min={0}
                max={1}
                step={0.05}
                value={s.sfxVolume}
                onChange={(e) => onUpdateSettings({ sfxVolume: parseFloat(e.target.value) })}
                className="w-full h-8 accent-[#991b1b]"
              />
            </div>

            <div className="pt-1 flex items-center justify-between gap-3">
              <div className="min-w-0 text-xs text-[#9e9589] truncate">
                {saveData.ost?.mode === 'custom' && saveData.ost.activeTrack
                  ? saveData.ost.activeTrack.title
                  : copy.ost}
              </div>
              <button
                type="button"
                onClick={onOpenOst}
                className="min-h-[44px] px-3.5 rounded-[2px] ds-btn-secondary text-xs text-[#ead3a8] flex items-center gap-1.5 shrink-0 cursor-pointer whitespace-nowrap"
              >
                <Music className="w-3.5 h-3.5 text-[#c9a66b]" />
                <span>{copy.ost}</span>
              </button>
            </div>
          </section>

          <GothicDivider />

          {/* Display & FPS */}
          <section className="space-y-3">
            <div className="text-[11px] font-mono-num tracking-[0.2em] uppercase text-[#c9a66b]">
              {copy.visualTab}
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
              <span className="text-[#ebe3d4]">{copy.qualityLabel}</span>
              <div className="flex flex-wrap gap-1.5">
                {(['low', 'medium', 'high', 'ultra'] as QualityPreset[]).map((q) => (
                  <button
                    key={q}
                    type="button"
                    onClick={() => {
                      const presetMap: Record<QualityPreset, Partial<GameSettings>> = {
                        low: {
                          quality: 'low',
                          volumetricRays: false,
                          dynamicBloom: false,
                          floorReflections: false,
                          ambientParticles: false,
                          resolutionScale: 1.0,
                        },
                        medium: {
                          quality: 'medium',
                          volumetricRays: true,
                          dynamicBloom: false,
                          floorReflections: false,
                          ambientParticles: true,
                          resolutionScale: 1.25,
                        },
                        high: {
                          quality: 'high',
                          volumetricRays: true,
                          dynamicBloom: true,
                          floorReflections: true,
                          ambientParticles: true,
                          resolutionScale: 1.5,
                        },
                        ultra: {
                          quality: 'ultra',
                          volumetricRays: true,
                          dynamicBloom: true,
                          floorReflections: true,
                          ambientParticles: true,
                          resolutionScale: 2.0,
                        },
                      };
                      onUpdateSettings(presetMap[q]);
                    }}
                    className={`min-h-[44px] px-3 rounded-[2px] border text-xs capitalize cursor-pointer whitespace-nowrap ${
                      s.quality === q
                        ? 'ds-btn-primary text-[#ead3a8]'
                        : 'bg-[#0e0b09] border-[#c9a66b]/20 text-[#9e9589] hover:text-[#ebe3d4]'
                    }`}
                  >
                    {q}
                  </button>
                ))}
              </div>
            </div>

            <div className="space-y-2">
              <div className="flex items-center justify-between text-xs">
                <span className="text-[#ebe3d4]">{copy.fpsLabel}</span>
                <span className="font-mono-num font-bold text-[#ead3a8]">{s.targetFps} FPS</span>
              </div>
              <div className="flex flex-wrap gap-1.5">
                {([30, 60, 120, 144, 165, 240, 244] as TargetFps[]).map((fps) => (
                  <button
                    key={fps}
                    type="button"
                    onClick={() => onUpdateSettings({ targetFps: fps })}
                    className={`min-h-[40px] px-2.5 rounded-[2px] border text-[11px] font-mono-num cursor-pointer ${
                      s.targetFps === fps
                        ? 'ds-btn-primary text-[#ead3a8]'
                        : 'bg-[#0e0b09] border-[#c9a66b]/20 text-[#9e9589] hover:text-[#ebe3d4]'
                    }`}
                  >
                    {fps}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <button
                type="button"
                onClick={() => setShowAdvanced((v) => !v)}
                className="flex items-center justify-between w-full min-h-[44px] text-xs text-[#c9a66b] hover:text-[#ead3a8] cursor-pointer"
              >
                <span>{copy.screenShake} &amp; Shaders</span>
                {showAdvanced ? (
                  <ChevronUp className="w-4 h-4" />
                ) : (
                  <ChevronDown className="w-4 h-4" />
                )}
              </button>

              {showAdvanced && (
                <div className="mt-2 space-y-3 pt-2 border-t border-[#c9a66b]/15 text-xs">
                  <div className="space-y-1">
                    <div className="flex items-center justify-between">
                      <span className="text-[#9e9589]">Resolution Scale</span>
                      <span className="font-mono-num text-[#ebe3d4]">
                        {s.resolutionScale.toFixed(2)}x
                      </span>
                    </div>
                    <input
                      type="range"
                      min={0.75}
                      max={2.0}
                      step={0.05}
                      value={s.resolutionScale}
                      onChange={(e) =>
                        onUpdateSettings({ resolutionScale: parseFloat(e.target.value) })
                      }
                      className="w-full h-8 accent-[#991b1b]"
                    />
                  </div>

                  <div className="grid grid-cols-2 gap-x-4 gap-y-2 pt-1">
                    {(
                      [
                        { key: 'volumetricRays', label: 'Volumetric Rays' },
                        { key: 'dynamicBloom', label: 'Dynamic Bloom' },
                        { key: 'floorReflections', label: 'Floor Reflections' },
                        { key: 'ambientParticles', label: 'Ambient Particles' },
                        { key: 'showHitboxes', label: 'Debug Hitboxes' },
                      ] as const
                    ).map((item) => (
                      <label
                        key={item.key}
                        className="flex items-center justify-between gap-2 min-h-[40px] cursor-pointer"
                      >
                        <span className="text-[#ebe3d4] truncate">{item.label}</span>
                        <input
                          type="checkbox"
                          checked={Boolean(s[item.key])}
                          onChange={(e) => onUpdateSettings({ [item.key]: e.target.checked })}
                          className="w-5 h-5 accent-[#991b1b] shrink-0"
                        />
                      </label>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </section>

          <div className="pt-4 border-t border-[#c9a66b]/20 flex items-center justify-between gap-3">
            <button
              type="button"
              onClick={() => {
                if (!confirmReset) {
                  setConfirmReset(true);
                } else {
                  onResetSave();
                  setConfirmReset(false);
                }
              }}
              className="min-h-[44px] px-2 text-xs text-[#dc2626] hover:text-[#f87171] underline-offset-4 hover:underline cursor-pointer"
            >
              {confirmReset ? copy.resetConfirm : copy.resetSave}
            </button>
            <button
              type="button"
              onClick={onClose}
              className="min-h-[44px] px-6 rounded-[2px] ds-btn-primary text-[#ead3a8] text-xs font-display font-bold tracking-wider uppercase cursor-pointer whitespace-nowrap"
            >
              {copy.close}
            </button>
          </div>
        </div>
      </GothicPanel>
    </GothicBackdrop>
  );
};
