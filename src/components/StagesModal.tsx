import React, { useState } from 'react';
import { CheckCircle2, Flame, Lock, Play, ShieldAlert, Skull, Sparkles } from 'lucide-react';
import { ENEMY_ARCHETYPES } from '../game/data/enemies';
import { BIOMES } from '../game/data/progression';
import {
  BIOME_COPY,
  BOSS_COPY,
  getDirection,
  getUiCopy,
  OATH_LABELS,
} from '../game/i18n/translations';
import type { Language, OathModifierId, RoadTier, SaveData } from '../game/types';
import { GothicBackdrop, GothicCloseButton, GothicDivider, GothicPanel } from './GothicFrame';

interface StagesModalProps {
  saveData: SaveData;
  language: Language;
  initialStageIndex?: number;
  initialOath?: OathModifierId;
  initialRoadTier?: RoadTier;
  onLaunchStage: (biomeIndex: number, oath: OathModifierId, roadTier: RoadTier) => void;
  onClose: () => void;
}

const CASTLE_ROAD_COORDS: { x: number; y: number }[] = [
  { x: 12, y: 80 },
  { x: 30, y: 69 },
  { x: 18, y: 52 },
  { x: 40, y: 42 },
  { x: 60, y: 55 },
  { x: 82, y: 66 },
  { x: 76, y: 42 },
  { x: 54, y: 26 },
  { x: 74, y: 17 },
  { x: 90, y: 31 },
];

const ROAD_PATH_D = CASTLE_ROAD_COORDS.map((pt, i) =>
  i === 0 ? `M ${pt.x} ${pt.y}` : `L ${pt.x} ${pt.y}`
).join(' ');

export const StagesModal: React.FC<StagesModalProps> = ({
  saveData,
  language,
  initialStageIndex = 0,
  initialOath = 'standard',
  initialRoadTier = 'normal',
  onLaunchStage,
  onClose,
}) => {
  const [selectedIdx, setSelectedIdx] = useState(
    Math.max(0, Math.min(BIOMES.length - 1, initialStageIndex))
  );
  const [selectedOath, setSelectedOath] = useState<OathModifierId>(initialOath);

  const normalClearedCount = saveData.clearedBiomes?.length ?? 0;
  const nightmareUnlocked = normalClearedCount >= BIOMES.length;
  const [roadTier, setRoadTier] = useState<RoadTier>(
    initialRoadTier === 'nightmare' && nightmareUnlocked ? 'nightmare' : 'normal'
  );

  const copy = getUiCopy(language);
  const dir = getDirection(language);
  const biomeCopyMap = BIOME_COPY[language] ?? BIOME_COPY.en;
  const bossCopyMap = BOSS_COPY[language] ?? BOSS_COPY.en;
  const oathLabels = OATH_LABELS[language] ?? OATH_LABELS.en;

  const selectedBiome = BIOMES[selectedIdx] ?? BIOMES[0];
  const selectedBiomeCopy = biomeCopyMap[selectedBiome.id];
  const rawBoss = ENEMY_ARCHETYPES[selectedBiome.bossId];
  const localizedBoss = bossCopyMap[selectedBiome.bossId];

  const nightmareClearedCount = saveData.clearedNightmareBiomes?.length ?? 0;
  const isNightmare = roadTier === 'nightmare';

  return (
    <GothicBackdrop>
      <GothicPanel className="max-w-6xl max-h-[94vh] flex flex-col">
        <div
          dir={dir}
          className="flex flex-wrap items-center justify-between gap-3 px-4 sm:px-7 py-3.5 border-b border-[#c9a66b]/25 bg-[#090706]/95"
        >
          <div className="min-w-0">
            <div className="text-[11px] font-mono-num uppercase tracking-[0.2em] text-[#c9a66b]">
              {isNightmare
                ? `${copy.nightmareClearedLabel} · ${nightmareClearedCount}/${BIOMES.length}`
                : `${copy.clearedLabel} · ${normalClearedCount}/${BIOMES.length}`}
            </div>
            <h2 className="font-display text-lg sm:text-xl font-bold tracking-wider text-[#ead3a8] uppercase mt-0.5 truncate">
              {copy.roadTitle}
            </h2>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <div className="flex items-center gap-1 p-1 rounded-[2px] border border-[#c9a66b]/25 bg-[#070605]">
              <button
                type="button"
                onClick={() => setRoadTier('normal')}
                className={`min-h-[40px] px-3 rounded-[2px] text-xs font-display font-bold transition-colors cursor-pointer whitespace-nowrap ${
                  !isNightmare
                    ? 'bg-[#6d151b] text-[#ead3a8] border border-[#c9a66b]/55'
                    : 'text-[#9e9589] hover:text-[#ebe3d4]'
                }`}
              >
                {copy.normalRoadTab}
              </button>
              <button
                type="button"
                disabled={!nightmareUnlocked}
                onClick={() => nightmareUnlocked && setRoadTier('nightmare')}
                className={`min-h-[40px] px-3 rounded-[2px] text-xs font-display font-bold flex items-center gap-1.5 transition-colors whitespace-nowrap ${
                  !nightmareUnlocked
                    ? 'text-[#6d655c] cursor-not-allowed'
                    : isNightmare
                      ? 'bg-[#4c1d95] text-[#ead3a8] border border-[#c9a66b]/55 cursor-pointer'
                      : 'text-[#c084fc] hover:text-white cursor-pointer'
                }`}
              >
                {!nightmareUnlocked && <Lock className="w-3.5 h-3.5 shrink-0" />}
                <span>{copy.nightmareRoadTab}</span>
              </button>
            </div>

            <GothicCloseButton onClick={onClose} label={copy.close} />
          </div>
        </div>

        <div
          dir={dir}
          className={`px-4 sm:px-7 py-2 text-xs border-b border-[#c9a66b]/15 flex items-center gap-2 ${
            isNightmare
              ? 'bg-[#1b0b28]/90 text-[#e9d5ff]'
              : 'bg-[#0a0807] text-[#ebe3d4]/85'
          }`}
        >
          {isNightmare ? (
            <Sparkles className="w-4 h-4 text-[#ead3a8] shrink-0" />
          ) : (
            <ShieldAlert className="w-4 h-4 text-[#c9a66b] shrink-0" />
          )}
          <span>
            {isNightmare
              ? copy.nightmareActiveBanner
              : nightmareUnlocked
                ? copy.roadSubtitle
                : copy.nightmareLockedTip}
          </span>
        </div>

        <div
          dir={dir}
          className="flex-1 min-h-0 overflow-y-auto p-4 sm:p-6 grid grid-cols-1 lg:grid-cols-12 gap-5"
        >
          {/* Left: Interactive Gothic Castle Road Map */}
          <div className="lg:col-span-7 flex flex-col gap-3">
            <div
              dir="ltr"
              className="relative w-full h-[300px] sm:h-[380px] rounded-[2px] border border-[#c9a66b]/35 bg-[#070605] overflow-hidden shadow-inner"
            >
              <img
                src={selectedBiome.bgImagePath}
                alt={selectedBiomeCopy?.name ?? selectedBiome.name}
                referrerPolicy="no-referrer"
                className="absolute inset-0 w-full h-full object-cover opacity-28 transition-all duration-500"
              />
              <div
                className="absolute inset-0"
                style={{
                  background: isNightmare
                    ? 'radial-gradient(circle at 70% 25%, rgba(126,34,206,0.28), rgba(7,6,5,0.92) 70%)'
                    : 'radial-gradient(circle at 70% 25%, rgba(153,27,27,0.26), rgba(7,6,5,0.92) 70%)',
                }}
              />

              <div
                className="pointer-events-none absolute right-8 top-6 w-20 h-20 rounded-full opacity-55"
                style={{
                  background: isNightmare
                    ? 'radial-gradient(circle, #a855f7 0%, #3b0764 60%, transparent 100%)'
                    : 'radial-gradient(circle, #dc2626 0%, #7f1d1d 60%, transparent 100%)',
                }}
              />

              <svg
                viewBox="0 0 100 100"
                preserveAspectRatio="none"
                className="pointer-events-none absolute inset-0 w-full h-full"
                aria-hidden="true"
              >
                <path
                  d={ROAD_PATH_D}
                  fill="none"
                  stroke={isNightmare ? 'rgba(168,85,247,0.35)' : 'rgba(201,166,107,0.32)'}
                  strokeWidth="2.8"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
                <path
                  d={ROAD_PATH_D}
                  fill="none"
                  stroke={isNightmare ? '#c084fc' : '#c9a66b'}
                  strokeWidth="0.9"
                  strokeDasharray="2.2 1.8"
                  strokeLinecap="round"
                />
              </svg>

              {BIOMES.map((b, idx) => {
                const pt = CASTLE_ROAD_COORDS[idx];
                const selected = idx === selectedIdx;
                const cleared = isNightmare
                  ? saveData.clearedNightmareBiomes?.includes(b.id)
                  : saveData.clearedBiomes?.includes(b.id);
                const bCopy = biomeCopyMap[b.id];

                return (
                  <button
                    key={b.id}
                    type="button"
                    onClick={() => setSelectedIdx(idx)}
                    style={{ left: `${pt.x}%`, top: `${pt.y}%` }}
                    className={`group absolute -translate-x-1/2 -translate-y-1/2 min-w-[44px] min-h-[44px] flex flex-col items-center justify-center cursor-pointer transition-transform ${
                      selected ? 'z-20 scale-115' : 'z-10 hover:scale-110'
                    }`}
                    title={bCopy?.name ?? b.name}
                  >
                    <div
                      className={`relative w-10 h-10 sm:w-11 sm:h-11 rounded-[2px] border-2 flex items-center justify-center shadow-lg transition-all ${
                        selected
                          ? isNightmare
                            ? 'border-[#e9d5ff] bg-[#3b0764] shadow-[0_0_20px_rgba(192,132,252,0.85)]'
                            : 'border-[#ead3a8] bg-[#6d151b] shadow-[0_0_20px_rgba(201,166,107,0.65)]'
                          : cleared
                            ? 'border-[#86efac]/70 bg-[#10261c]'
                            : 'border-[#c9a66b]/45 bg-[#110e0c]'
                      }`}
                    >
                      <svg viewBox="0 0 24 24" className="w-5 h-5" aria-hidden="true">
                        <path
                          d="M4 21V9l3-2v2h2V6l3-3 3 3v3h2V7l3 2v12H4zm6-3h4v-5h-4v5z"
                          fill={selected ? '#ead3a8' : cleared ? '#86efac' : '#c9a66b'}
                        />
                      </svg>

                      <span className="absolute -top-2 -right-2 w-4 h-4 rounded-full bg-[#090706] border border-[#c9a66b]/60 text-[9px] font-mono-num font-bold text-[#ead3a8] flex items-center justify-center">
                        {idx + 1}
                      </span>

                      {cleared && (
                        <CheckCircle2 className="absolute -bottom-1.5 -left-1.5 w-4 h-4 text-[#86efac] bg-[#070605] rounded-full" />
                      )}
                    </div>

                    <span
                      className={`mt-1 px-1.5 py-0.5 text-[9px] font-semibold max-w-[82px] truncate ${
                        selected
                          ? 'bg-[#090706]/95 text-[#ead3a8] border border-[#c9a66b]/45'
                          : 'bg-[#090706]/75 text-[#ebe3d4]/80'
                      }`}
                    >
                      {bCopy?.chapter ?? b.chapter}
                    </span>
                  </button>
                );
              })}
            </div>

            <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
              {BIOMES.map((b, idx) => {
                const selected = idx === selectedIdx;
                const cleared = isNightmare
                  ? saveData.clearedNightmareBiomes?.includes(b.id)
                  : saveData.clearedBiomes?.includes(b.id);
                const bCopy = biomeCopyMap[b.id];
                return (
                  <button
                    key={b.id}
                    type="button"
                    onClick={() => setSelectedIdx(idx)}
                    className={`min-h-[44px] px-3 rounded-[2px] border text-xs font-mono-num shrink-0 flex items-center gap-1.5 cursor-pointer transition-colors ${
                      selected
                        ? isNightmare
                          ? 'border-[#c084fc] bg-[#2e1065] text-[#ead3a8]'
                          : 'border-[#c9a66b] bg-[#3b0e12] text-[#ead3a8]'
                        : 'border-[#c9a66b]/20 bg-[#0b0908] text-[#9e9589] hover:text-[#ebe3d4]'
                    }`}
                  >
                    <span>{idx + 1}.</span>
                    <span className="max-w-[110px] truncate">{bCopy?.name ?? b.name}</span>
                    {cleared && <CheckCircle2 className="w-3.5 h-3.5 text-[#86efac]" />}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Right: Castle Dossier */}
          <div className="lg:col-span-5 flex flex-col justify-between gap-4 rounded-[2px] border border-[#c9a66b]/30 bg-[#0b0907] p-4 sm:p-5">
            <div className="space-y-3.5">
              <div className="relative h-32 rounded-[2px] overflow-hidden border border-[#c9a66b]/30 bg-[#060504]">
                <img
                  src={selectedBiome.bgImagePath}
                  alt={selectedBiomeCopy?.name ?? selectedBiome.name}
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover opacity-75"
                />
                <div
                  className="absolute inset-0"
                  style={{
                    background: `linear-gradient(to top, #0b0907 10%, ${selectedBiome.fogColor} 65%, rgba(5,4,4,0.35) 100%)`,
                  }}
                />
                <div className="absolute bottom-2.5 left-3 right-3">
                  <div className="text-[10px] font-mono-num uppercase tracking-wider text-[#c9a66b]">
                    {selectedBiomeCopy?.chapter ?? selectedBiome.chapter} · {selectedBiome.waves.length}{' '}
                    {copy.hudWave}
                  </div>
                  <h3 className="font-display text-lg font-bold text-[#ead3a8] leading-tight">
                    {selectedBiomeCopy?.name ?? selectedBiome.name}
                  </h3>
                  <p className="text-[11px] text-[#ebe3d4]/85 truncate">
                    {selectedBiomeCopy?.subtitle ?? selectedBiome.subtitle}
                  </p>
                </div>
              </div>

              <div className="space-y-2 text-xs">
                <div>
                  <span className="font-mono-num text-[10px] uppercase tracking-wider text-[#c9a66b]">
                    {copy.missionBriefLabel}:{' '}
                  </span>
                  <span className="text-[#ebe3d4]">{selectedBiomeCopy?.roadMission}</span>
                </div>
                <div>
                  <span className="font-mono-num text-[10px] uppercase tracking-wider text-[#dc2626]">
                    {copy.stageHazardLabel}:{' '}
                  </span>
                  <span className="text-[#9e9589]">
                    {selectedBiomeCopy?.hazardWarning}
                    {isNightmare ? ' (×2 Traps)' : ''}
                  </span>
                </div>
              </div>

              <GothicDivider />

              <div className="space-y-1.5">
                <div className="flex items-center gap-1.5 text-[11px] font-mono-num uppercase tracking-wider text-[#dc2626]">
                  <Skull className="w-3.5 h-3.5 shrink-0" />
                  <span>
                    {copy.bossDossierLabel}: {localizedBoss?.name ?? rawBoss?.name}
                  </span>
                </div>
                <p className="text-xs text-[#9e9589] leading-relaxed">
                  {localizedBoss?.lore ?? rawBoss?.lore}
                </p>
                {localizedBoss?.trickHint && (
                  <p className="text-xs text-[#ead3a8] bg-[#1a1308]/90 border border-[#c9a66b]/30 rounded-[2px] p-2.5 leading-relaxed">
                    {localizedBoss.trickHint}
                  </p>
                )}
              </div>

              <GothicDivider />

              <div className="space-y-2">
                <div className="flex items-center justify-between gap-2 text-xs">
                  <span className="inline-flex items-center gap-1.5 font-display uppercase tracking-wider text-[#ead3a8]">
                    <Flame className="w-3.5 h-3.5 text-[#dc2626]" />
                    {copy.oathTitle}
                  </span>
                  <span className="text-[11px] text-[#9e9589] truncate">
                    {oathLabels[selectedOath]?.desc}
                  </span>
                </div>
                <div className="grid grid-cols-3 gap-2">
                  {(['standard', 'blood_moon', 'glass_duelist'] as OathModifierId[]).map((oathId) => {
                    const active = selectedOath === oathId;
                    const oInfo = oathLabels[oathId];
                    return (
                      <button
                        key={oathId}
                        type="button"
                        onClick={() => setSelectedOath(oathId)}
                        className={`min-h-[44px] px-2 py-1.5 rounded-[2px] border text-center transition-all cursor-pointer ${
                          active
                            ? 'ds-btn-primary text-[#ead3a8]'
                            : 'bg-[#080706] border-[#c9a66b]/20 text-[#9e9589] hover:text-[#ebe3d4]'
                        }`}
                      >
                        <div className="text-[11px] font-semibold leading-tight">{oInfo.label}</div>
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>

            <button
              type="button"
              onClick={() => onLaunchStage(selectedIdx, selectedOath, roadTier)}
              className={`w-full min-h-[48px] py-3 px-5 rounded-[2px] font-display font-bold text-sm tracking-wider uppercase flex items-center justify-center gap-2 cursor-pointer transition-all whitespace-nowrap border ${
                isNightmare
                  ? 'bg-gradient-to-b from-[#6d28d9] to-[#4c1d95] hover:from-[#7c3aed] hover:to-[#5b21b6] border-[#c9a66b]/60 text-[#ead3a8]'
                  : 'ds-btn-primary text-[#ead3a8]'
              }`}
            >
              <Play className="w-4 h-4 fill-current" />
              <span>{isNightmare ? copy.beginNightmareHunt : copy.beginHunt}</span>
            </button>
          </div>
        </div>
      </GothicPanel>
    </GothicBackdrop>
  );
};
