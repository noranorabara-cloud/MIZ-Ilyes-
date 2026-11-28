import React, { useState } from 'react';
import { CheckCircle2, Flame, Lock, Play, ShieldAlert, Skull, Sparkles } from 'lucide-react';
import { STAGE_3D_ORDER, STAGES_3D } from '../game/engine3d/stage3dData';
import {
  getDirection,
  getUiCopy,
  OATH_LABELS,
  STAGE_3D_COPY,
} from '../game/i18n/translations';
import type { Language, OathModifierId, RoadTier, SaveData } from '../game/types';
import { GothicBackdrop, GothicCloseButton, GothicDivider, GothicPanel } from './GothicFrame';

interface Stages3DModalProps {
  saveData: SaveData;
  language: Language;
  initialStageIndex?: number;
  initialOath?: OathModifierId;
  initialRoadTier?: RoadTier;
  onLaunchStage: (stageIndex: number, oath: OathModifierId, roadTier: RoadTier) => void;
  onClose: () => void;
}

export const Stages3DModal: React.FC<Stages3DModalProps> = ({
  saveData,
  language,
  initialStageIndex = 0,
  initialOath = 'standard',
  initialRoadTier = 'normal',
  onLaunchStage,
  onClose,
}) => {
  const [selectedIdx, setSelectedIdx] = useState(
    Math.max(0, Math.min(STAGE_3D_ORDER.length - 1, initialStageIndex))
  );
  const [selectedOath, setSelectedOath] = useState<OathModifierId>(initialOath);

  const cleared3D = saveData.cleared3DStages ?? [];
  const clearedNightmare3D = saveData.cleared3DNightmareStages ?? [];
  const nightmareUnlocked = cleared3D.length >= STAGE_3D_ORDER.length;
  const [roadTier, setRoadTier] = useState<RoadTier>(
    initialRoadTier === 'nightmare' && nightmareUnlocked ? 'nightmare' : 'normal'
  );

  const copy = getUiCopy(language);
  const dir = getDirection(language);
  const stageCopyMap = STAGE_3D_COPY[language] ?? STAGE_3D_COPY.en;
  const oathLabels = OATH_LABELS[language] ?? OATH_LABELS.en;

  const selectedStageId = STAGE_3D_ORDER[selectedIdx] ?? 'cathedral';
  const selectedStage = STAGES_3D[selectedStageId];
  const selectedCopy = stageCopyMap[selectedStageId];
  const isNightmare = roadTier === 'nightmare';

  return (
    <GothicBackdrop>
      <GothicPanel className="max-w-5xl max-h-[94vh] flex flex-col">
        <div
          dir={dir}
          className="flex flex-wrap items-center justify-between gap-3 px-4 sm:px-7 py-3.5 border-b border-[#c9a66b]/25 bg-[#090706]/95"
        >
          <div className="min-w-0">
            <div className="text-[11px] font-mono-num uppercase tracking-[0.2em] text-[#c9a66b]">
              {copy.mode3D} ·{' '}
              {isNightmare
                ? `${copy.nightmareClearedLabel} · ${clearedNightmare3D.length}/${STAGE_3D_ORDER.length}`
                : `${copy.realmCleared3DLabel} · ${cleared3D.length}/${STAGE_3D_ORDER.length}`}
            </div>
            <h2 className="font-display text-lg sm:text-xl font-bold tracking-wider text-[#ead3a8] uppercase mt-0.5 truncate">
              {copy.road3DTitle}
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
                {copy.mode3D} (I–IV)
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
                <span>{copy.hudNightmare}</span>
              </button>
            </div>
            <GothicCloseButton onClick={onClose} label={copy.close} />
          </div>
        </div>

        <div
          dir={dir}
          className={`px-4 sm:px-7 py-2 text-xs border-b border-[#c9a66b]/15 flex items-center gap-2 ${
            isNightmare ? 'bg-[#1b0b28]/90 text-[#e9d5ff]' : 'bg-[#0a0807] text-[#ebe3d4]/85'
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
                ? copy.road3DSubtitle
                : copy.nightmare3DLockedTip}
          </span>
        </div>

        <div
          dir={dir}
          className="flex-1 min-h-0 overflow-y-auto p-4 sm:p-6 grid grid-cols-1 lg:grid-cols-12 gap-5"
        >
          <div className="lg:col-span-6 grid grid-cols-1 sm:grid-cols-2 gap-3 content-start">
            {STAGE_3D_ORDER.map((id, idx) => {
              const sDef = STAGES_3D[id];
              const sCopy = stageCopyMap[id];
              const selected = idx === selectedIdx;
              const cleared = isNightmare
                ? clearedNightmare3D.includes(id)
                : cleared3D.includes(id);

              return (
                <button
                  key={id}
                  type="button"
                  onClick={() => setSelectedIdx(idx)}
                  className={`group relative h-40 rounded-[2px] overflow-hidden border text-start transition-all cursor-pointer flex flex-col justify-end p-3.5 ${
                    selected
                      ? isNightmare
                        ? 'border-[#c084fc] shadow-[0_0_24px_rgba(192,132,252,0.5)]'
                        : 'border-[#c9a66b] shadow-[0_0_24px_rgba(201,166,107,0.45)]'
                      : 'border-[#c9a66b]/25 hover:border-[#c9a66b]/60'
                  }`}
                >
                  <img
                    src={sDef.bgPreview}
                    alt={sCopy.name}
                    referrerPolicy="no-referrer"
                    className="absolute inset-0 w-full h-full object-cover opacity-65 group-hover:scale-105 transition-transform duration-500"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-[#060504] via-[#060504]/65 to-transparent" />

                  <div className="relative z-10 flex items-center justify-between gap-2 mb-1">
                    <span className="text-[10px] font-mono-num text-[#c9a66b]">
                      3D · 0{idx + 1}
                    </span>
                    {cleared && <CheckCircle2 className="w-4 h-4 text-[#86efac]" />}
                  </div>
                  <div className="relative z-10 font-display text-sm sm:text-base font-bold text-[#ead3a8] leading-tight">
                    {sCopy.name}
                  </div>
                  <div className="relative z-10 text-[11px] text-[#ebe3d4]/85 truncate mt-0.5">
                    {sCopy.bossName}
                  </div>
                </button>
              );
            })}
          </div>

          <div className="lg:col-span-6 flex flex-col justify-between gap-4 rounded-[2px] border border-[#c9a66b]/30 bg-[#0b0907] p-4 sm:p-5">
            <div className="space-y-3.5">
              <div>
                <div className="text-[11px] font-mono-num uppercase tracking-wider text-[#c9a66b]">
                  {selectedStage.chambers.length} {copy.chamberLabel}S · 3D THIRD-PERSON
                </div>
                <h3 className="font-display text-xl font-bold text-[#ead3a8] mt-0.5">
                  {selectedCopy.name}
                </h3>
                <p className="text-xs text-[#9e9589] mt-1 leading-relaxed">
                  {selectedCopy.architectureSummary}
                </p>
              </div>

              <div className="text-[11px] font-mono-num text-[#c9a66b]">
                {selectedCopy.chambers.map((ch, i) => `${i + 1}. ${ch}`).join('  ·  ')}
              </div>

              <GothicDivider />

              <div className="space-y-1.5">
                <div className="flex items-center gap-1.5 text-[11px] font-mono-num uppercase tracking-wider text-[#dc2626]">
                  <Skull className="w-3.5 h-3.5 shrink-0" />
                  <span>
                    {copy.bossDossierLabel}: {selectedCopy.bossName} ({selectedCopy.bossTitle})
                  </span>
                </div>
                <p className="text-xs text-[#9e9589] leading-relaxed">{selectedCopy.bossLore}</p>
                <p className="text-xs text-[#ead3a8] bg-[#1a1308]/90 border border-[#c9a66b]/30 rounded-[2px] p-2.5 leading-relaxed">
                  {selectedCopy.bossTrick}
                </p>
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
                        <div className="text-[11px] font-semibold leading-tight">
                          {oathLabels[oathId].label}
                        </div>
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
