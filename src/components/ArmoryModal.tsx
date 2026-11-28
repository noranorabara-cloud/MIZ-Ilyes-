import React, { useState } from 'react';
import {
  BookOpen,
  Check,
  ChevronDown,
  ChevronUp,
  Flame,
  GitBranch,
  Hammer,
  Lock,
  Shield,
  Skull,
  Sparkles,
  Swords,
} from 'lucide-react';
import { ENEMY_ARCHETYPES } from '../game/data/enemies';
import { RELICS, RUNES, SKILL_TREE_NODES } from '../game/data/progression';
import { WEAPON_ORDER, WEAPONS } from '../game/data/weapons';
import {
  BOSS_COPY,
  EXTRA_ENEMY_COPY,
  getDirection,
  getUiCopy,
  WEAPON_COPY,
} from '../game/i18n/translations';
import {
  getWeaponMilestoneTier,
  getWeaponUpgradeCost,
  MAX_WEAPON_LEVEL,
  ROMAN_RANKS,
} from '../game/storage/saveSystem';
import type {
  SaveData,
  SkillBranchId,
  SkillNodeDef,
  SkillNodeId,
  WeaponId,
} from '../game/types';
import { GothicBackdrop, GothicCloseButton, GothicDivider, GothicPanel } from './GothicFrame';

interface ArmoryModalProps {
  saveData: SaveData;
  onClose: () => void;
  onEquipWeapon: (w: WeaponId) => void;
  onUpgradeWeapon: (w: WeaponId) => void;
  onUnlockSkillNode: (id: SkillNodeId) => void;
  onToggleRune: (runeId: string) => void;
}

type TabId = 'arsenal' | 'skill_tree' | 'codex';
type CodexSection = 'relics' | 'bestiary';

const BRANCH_META: Record<SkillBranchId, { label: string; color: string; bg: string }> = {
  core: { label: 'Eclipse Core', color: '#ead3a8', bg: '#1d160c' },
  crimson: { label: 'Crimson Blade', color: '#f87171', bg: '#220c0e' },
  shadow: { label: 'Shadow Veil', color: '#c9a66b', bg: '#181410' },
  blood: { label: 'Blood Covenant', color: '#c084fc', bg: '#1d102a' },
};

const WeaponEvolutionPreview: React.FC<{
  weaponId: WeaponId;
  level: number;
  accentColor: string;
  secondaryColor: string;
}> = ({ weaponId, level, accentColor, secondaryColor }) => {
  const rank = Math.max(1, Math.min(MAX_WEAPON_LEVEL, level));
  const tier = getWeaponMilestoneTier(rank);
  const scale = 0.78 + Math.min(8, rank - 1) * 0.045;
  const glowAlpha = Math.min(0.82, 0.16 + (rank - 1) * 0.055);
  const gradId = `forgeGrad_${weaponId}_${rank}`;
  const filterId = `forgeGlow_${weaponId}_${rank}`;

  return (
    <div
      dir="ltr"
      className="relative h-24 w-full rounded-[2px] border border-[#c9a66b]/30 bg-[#070605] overflow-hidden flex items-center justify-center"
    >
      <div
        className="pointer-events-none absolute inset-0 transition-opacity duration-300"
        style={{
          background: `radial-gradient(circle at 50% 50%, ${accentColor}${Math.round(glowAlpha * 255)
            .toString(16)
            .padStart(2, '0')} 0%, transparent 72%)`,
        }}
      />

      <svg
        viewBox="0 0 220 90"
        className="relative z-10 w-full h-full overflow-visible"
        aria-hidden="true"
      >
        <defs>
          <linearGradient id={gradId} x1="0%" y1="0%" x2="100%" y2="0%">
            <stop offset="0%" stopColor={accentColor} />
            <stop offset="55%" stopColor={tier >= 2 ? '#ffffff' : secondaryColor} />
            <stop offset="100%" stopColor={tier >= 3 ? '#ead3a8' : secondaryColor} />
          </linearGradient>
          <filter id={filterId} x="-30%" y="-30%" width="160%" height="160%">
            <feGaussianBlur
              stdDeviation={tier >= 3 ? '3.5' : tier >= 1 ? '2.0' : '0.8'}
              result="blur"
            />
            <feMerge>
              <feMergeNode in="blur" />
              <feMergeNode in="SourceGraphic" />
            </feMerge>
          </filter>
        </defs>

        <g
          transform={`translate(110 45) scale(${scale}) translate(-110 -45)`}
          filter={`url(#${filterId})`}
        >
          {weaponId === 'sword' && (
            <g>
              <polygon points="22,45 30,39 36,45 30,51" fill="#c9a66b" />
              <rect
                x="35"
                y="42.5"
                width="22"
                height="5"
                rx="1.5"
                fill="#1b1612"
                stroke="#c9a66b"
                strokeWidth="1"
              />
              <polygon
                points={tier >= 1 ? '54,23 62,38 62,52 54,67 65,50 65,40' : '56,31 63,45 56,59 61,45'}
                fill="#c9a66b"
              />
              <polygon
                points={`62,38 ${168 + Math.min(6, tier * 2) * 4},39 ${186 + tier * 5},45 ${168 + Math.min(6, tier * 2) * 4},51 62,52`}
                fill={`url(#${gradId})`}
                stroke="#080705"
                strokeWidth="1.2"
              />
              <line
                x1="68"
                y1="45"
                x2={166 + tier * 4}
                y2="45"
                stroke="#ffffff"
                strokeWidth={tier >= 2 ? '2' : '1.2'}
                opacity="0.88"
              />
            </g>
          )}

          {weaponId === 'scythe' && (
            <g>
              <rect
                x="24"
                y="43"
                width="144"
                height="4.5"
                rx="2"
                fill="#1b161e"
                stroke="#c9a66b"
                strokeWidth="0.9"
              />
              <path
                d={`M144 43 Q188 42 ${176 + tier * 3} ${10 - tier} Q162 28 118 28 Q144 34 148 43 Z`}
                fill={`url(#${gradId})`}
                stroke="#080705"
                strokeWidth="1.2"
              />
              <circle
                cx="147"
                cy="45"
                r={tier >= 2 ? '5.5' : '4'}
                fill={tier >= 3 ? '#ead3a8' : secondaryColor}
              />
            </g>
          )}

          {weaponId === 'dual_blades' && (
            <g>
              <g transform="translate(0, -11) rotate(-7 110 45)">
                <rect
                  x="44"
                  y="42.5"
                  width="20"
                  height="4"
                  fill="#1b1612"
                  stroke="#c9a66b"
                  strokeWidth="0.9"
                />
                <polygon
                  points={`64,39 ${148 + tier * 5},38 ${172 + tier * 5},44 ${146 + tier * 5},49 64,47`}
                  fill={`url(#${gradId})`}
                />
              </g>
              <g transform="translate(0, 11) rotate(7 110 45)">
                <rect
                  x="44"
                  y="42.5"
                  width="20"
                  height="4"
                  fill="#1b1612"
                  stroke={accentColor}
                  strokeWidth="0.9"
                />
                <polygon
                  points={`64,43 ${146 + tier * 5},41 ${172 + tier * 5},46 ${148 + tier * 5},52 64,51`}
                  fill={`url(#${gradId})`}
                />
              </g>
            </g>
          )}

          {weaponId === 'twin_pistols' && (
            <g>
              {/* Ivory Pistol (Upper-Left, Silver & Gold) */}
              <g transform="translate(0, -10) rotate(-6 110 45)">
                <polygon points="56,42 66,42 61,60 49,59" fill="#1e1824" stroke="#c9a66b" strokeWidth="1" />
                <rect x="64" y="34" width="84" height="11" rx="1.5" fill="#e2e8f0" stroke="#c9a66b" strokeWidth="1.1" />
                <rect x="74" y="38" width="62" height="3" fill="#c9a66b" />
                <rect x="148" y="36" width="8" height="7" fill="#fbbf24" />
                <path d="M68 45 Q73 53 79 45" fill="none" stroke="#c9a66b" strokeWidth="1.4" />
              </g>
              {/* Nocturne Pistol (Lower-Right, Obsidian & Crimson) */}
              <g transform="translate(8, 12) rotate(5 110 45)">
                <polygon points="62,42 72,42 67,60 55,59" fill="#140c0c" stroke="#991b1b" strokeWidth="1" />
                <rect x="70" y="34" width="84" height="11" rx="1.5" fill="#18181f" stroke="#dc2626" strokeWidth="1.1" />
                <rect x="80" y="38" width="62" height="3" fill="#dc2626" />
                <rect x="154" y="36" width="8" height="7" fill="#fb7185" />
                <path d="M74 45 Q79 53 85 45" fill="none" stroke="#dc2626" strokeWidth="1.4" />
              </g>
            </g>
          )}
        </g>
      </svg>

      <div
        className="absolute bottom-1 right-2.5 text-[10px] font-mono-num uppercase tracking-wider"
        style={{ color: tier >= 2 ? '#ead3a8' : '#c9a66b' }}
      >
        Rank {ROMAN_RANKS[rank - 1]}
      </div>
    </div>
  );
};

export const ArmoryModal: React.FC<ArmoryModalProps> = ({
  saveData,
  onClose,
  onEquipWeapon,
  onUpgradeWeapon,
  onUnlockSkillNode,
  onToggleRune,
}) => {
  const [tab, setTab] = useState<TabId>('arsenal');
  const [codexSection, setCodexSection] = useState<CodexSection>('bestiary');
  const [showMoveList, setShowMoveList] = useState(false);
  const [inspectedWeapon, setInspectedWeapon] = useState<WeaponId>(saveData.equippedWeapon);
  const [selectedNodeId, setSelectedNodeId] = useState<SkillNodeId>('skill_core');
  const [portraitFailed, setPortraitFailed] = useState(false);

  const language = saveData.settings.language ?? 'en';
  const copy = getUiCopy(language);
  const dir = getDirection(language);
  const weaponCopyMap = WEAPON_COPY[language] ?? WEAPON_COPY.en;
  const extraEnemyCopyMap = EXTRA_ENEMY_COPY[language] ?? EXTRA_ENEMY_COPY.en;
  const bossCopyMap = BOSS_COPY[language] ?? BOSS_COPY.en;

  const inspectedWeaponDef = WEAPONS[inspectedWeapon] ?? WEAPONS[saveData.equippedWeapon];
  const inspectedWeaponCopy = weaponCopyMap[inspectedWeaponDef.id] ?? weaponCopyMap.sword;
  const enemyList = Object.values(ENEMY_ARCHETYPES);

  const getNodeRank = (id: SkillNodeId) => saveData.skillNodes?.[id] ?? 0;

  const isNodeUnlocked = (node: SkillNodeDef) =>
    node.prereqIds.length === 0 || node.prereqIds.every((pid) => getNodeRank(pid) > 0);

  const selectedNode =
    SKILL_TREE_NODES.find((n) => n.id === selectedNodeId) ?? SKILL_TREE_NODES[0];
  const selectedRank = getNodeRank(selectedNode.id);
  const selectedUnlocked = isNodeUnlocked(selectedNode);
  const selectedMaxed = selectedRank >= selectedNode.maxRank;
  const selectedCost = selectedNode.baseCost + selectedRank * selectedNode.costStep;
  const canAffordSelectedNode = saveData.eclipseShards >= selectedCost;

  const totalSkillPoints = Object.values(saveData.skillNodes || {}).reduce((acc, v) => acc + v, 0);

  return (
    <GothicBackdrop>
      <GothicPanel className="max-w-6xl max-h-[93vh] flex flex-col">
        {/* Header */}
        <div
          dir={dir}
          className="flex items-center justify-between px-4 sm:px-7 py-3.5 border-b border-[#c9a66b]/25 bg-[#090706]/95"
        >
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 rounded-full p-[1.5px] bg-gradient-to-b from-[#ead3a8] to-[#7d643d] shrink-0">
              <div className="w-full h-full rounded-full overflow-hidden bg-[#060504]">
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

            <div className="min-w-0">
              <h2 className="font-display text-base sm:text-xl font-bold tracking-[0.14em] text-[#ead3a8] uppercase truncate">
                {copy.armoryTitle}
              </h2>
              <div className="flex flex-wrap items-center gap-x-2.5 gap-y-0.5 text-xs font-mono-num text-[#9e9589]">
                <span className="text-[#ead3a8] font-bold">
                  {saveData.eclipseShards} {copy.shardsLabel}
                </span>
                <span>·</span>
                <span className="text-[#fb923c] font-bold">
                  {saveData.forgeOre ?? 0} ⚒ {copy.forgeOreLabel}
                </span>
                <span>·</span>
                <span className="text-[#c084fc] font-bold">
                  {saveData.eclipseCores ?? 0} ✦ {copy.eclipseCoresLabel}
                </span>
                <span className="hidden sm:inline">·</span>
                <span className="hidden sm:inline">{totalSkillPoints} pts</span>
              </div>
            </div>
          </div>

          <GothicCloseButton onClick={onClose} label={copy.close} />
        </div>

        {/* 3 Dark Souls Forge Tabs */}
        <div
          dir={dir}
          className="flex items-center gap-2 px-4 sm:px-7 py-2.5 border-b border-[#c9a66b]/20 bg-[#070605] overflow-x-auto"
        >
          {(
            [
              { id: 'arsenal', label: `${copy.weaponsTab} & ${copy.runesTab}`, icon: Swords },
              { id: 'skill_tree', label: copy.skillTreeTab, icon: GitBranch },
              { id: 'codex', label: copy.bestiaryTab, icon: BookOpen },
            ] as const
          ).map((item) => {
            const Icon = item.icon;
            const active = tab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setTab(item.id)}
                className={`flex items-center gap-2 min-h-[44px] px-4 rounded-[2px] border text-xs font-display tracking-wider transition-all whitespace-nowrap shrink-0 cursor-pointer ${
                  active
                    ? 'ds-btn-primary text-[#ead3a8]'
                    : 'bg-transparent border-transparent text-[#9e9589] hover:text-[#ebe3d4] hover:border-[#c9a66b]/25'
                }`}
              >
                <Icon className={`w-3.5 h-3.5 ${active ? 'text-[#ead3a8]' : ''}`} />
                <span>{item.label}</span>
              </button>
            );
          })}
        </div>

        {/* Content Body */}
        <div dir={dir} className="flex-1 overflow-y-auto p-4 sm:p-6 space-y-6">
          {tab === 'arsenal' && (
            <>
              <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
                {WEAPON_ORDER.map((wId) => {
                  const w = WEAPONS[wId];
                  const wCopy = weaponCopyMap[wId] ?? weaponCopyMap.sword;
                  const isEquipped = saveData.equippedWeapon === wId;
                  const isInspected = inspectedWeapon === wId;
                  const level = Math.max(
                    1,
                    Math.min(MAX_WEAPON_LEVEL, saveData.weaponLevels?.[wId] ?? 1)
                  );
                  const tier = getWeaponMilestoneTier(level);
                  const milestoneBonusPct = [0, 5, 10, 16, 24][tier] ?? 0;
                  const totalDmgPct = Math.round((level - 1) * 14 + milestoneBonusPct);
                  const maxed = level >= MAX_WEAPON_LEVEL;
                  const upgradeCost = getWeaponUpgradeCost(level);
                  const canAfford =
                    saveData.eclipseShards >= upgradeCost.shards &&
                    (saveData.forgeOre ?? 0) >= upgradeCost.ore &&
                    (saveData.eclipseCores ?? 0) >= upgradeCost.cores;
                  const costLabel = [
                    `${upgradeCost.shards}♦`,
                    upgradeCost.ore > 0 ? `${upgradeCost.ore}⚒` : '',
                    upgradeCost.cores > 0 ? `${upgradeCost.cores}✦` : '',
                  ]
                    .filter(Boolean)
                    .join(' · ');

                  return (
                    <div
                      key={wId}
                      onClick={() => setInspectedWeapon(wId)}
                      className={`relative flex flex-col justify-between p-4 rounded-[2px] border transition-all cursor-pointer ${
                        isEquipped
                          ? 'border-[#c9a66b] bg-gradient-to-b from-[#201311] to-[#0b0908] shadow-[0_0_24px_rgba(153,27,27,0.3)]'
                          : isInspected
                            ? 'border-[#c9a66b]/60 bg-[#14100d]'
                            : 'border-[#c9a66b]/20 bg-[#0c0a08] hover:border-[#c9a66b]/45'
                      }`}
                    >
                      <div>
                        <div className="flex items-center justify-between gap-2 mb-2">
                          <span className="text-[11px] font-mono-num uppercase tracking-wider text-[#9e9589] truncate">
                            {wCopy.subtitle}
                          </span>
                          <span className="text-[11px] font-mono-num font-bold text-[#ead3a8] shrink-0">
                            {ROMAN_RANKS[level - 1]} / {ROMAN_RANKS[MAX_WEAPON_LEVEL - 1]}
                          </span>
                        </div>

                        <WeaponEvolutionPreview
                          weaponId={wId}
                          level={level}
                          accentColor={w.accentColor}
                          secondaryColor={w.secondaryColor}
                        />

                        {/* Milestone Ascension Pips (III / VI / IX / XII) */}
                        <div className="mt-2.5 flex items-center gap-1 text-[9px] font-mono-num">
                          {[3, 6, 9, 12].map((reqLvl, idx) => {
                            const reached = level >= reqLvl;
                            return (
                              <div
                                key={reqLvl}
                                className={`flex-1 py-0.5 text-center border ${
                                  reached
                                    ? 'border-[#c9a66b]/70 bg-[#2a1710] text-[#ead3a8]'
                                    : 'border-white/10 bg-[#080706] text-[#6d655c]'
                                }`}
                              >
                                {ROMAN_RANKS[reqLvl - 1]} +{idx === 0 ? 5 : idx === 1 ? 10 : idx === 2 ? 16 : 24}%
                              </div>
                            );
                          })}
                        </div>

                        <h3 className="font-display text-lg font-bold text-[#ebe3d4] mt-3">
                          {wCopy.name}
                        </h3>
                        <p className="text-xs text-[#9e9589] mt-1 leading-relaxed">
                          {wCopy.description}
                        </p>

                        <div className="mt-2.5 text-[11px] font-mono-num text-[#c9a66b]">
                          +{totalDmgPct}% DMG · +{Math.round((level - 1) * 5)}% Reach
                        </div>
                      </div>

                      <div className="mt-4 pt-3 border-t border-[#c9a66b]/15 space-y-2">
                        <button
                          type="button"
                          disabled={maxed || !canAfford}
                          onClick={(e) => {
                            e.stopPropagation();
                            setInspectedWeapon(wId);
                            onUpgradeWeapon(wId);
                          }}
                          className={`w-full min-h-[44px] rounded-[2px] text-xs font-mono-num flex items-center justify-center gap-1.5 border transition-colors whitespace-nowrap ${
                            maxed
                              ? 'bg-transparent text-[#ead3a8] border-[#c9a66b]/35 cursor-default'
                              : canAfford
                                ? 'ds-btn-secondary text-[#ead3a8] cursor-pointer'
                                : 'bg-transparent text-[#6d655c] border-white/10 cursor-not-allowed'
                          }`}
                        >
                          <Hammer className="w-3.5 h-3.5" />
                          <span>
                            {maxed
                              ? copy.maxLevel
                              : `${copy.upgrade} ${ROMAN_RANKS[level]} (${costLabel})`}
                          </span>
                        </button>

                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            setInspectedWeapon(wId);
                            onEquipWeapon(wId);
                          }}
                          className={`w-full min-h-[44px] rounded-[2px] text-xs font-display font-bold tracking-wider uppercase transition-colors cursor-pointer whitespace-nowrap ${
                            isEquipped
                              ? 'bg-[#c9a66b]/15 text-[#ead3a8] border border-[#c9a66b]'
                              : 'ds-btn-primary text-[#ead3a8]'
                          }`}
                        >
                          {isEquipped ? copy.equipped : copy.equip}
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>

              <GothicDivider />

              {/* Inscribed Runes */}
              <section className="space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <Shield className="w-4 h-4 text-[#c9a66b]" />
                    <h3 className="font-display text-sm font-bold tracking-wider uppercase text-[#ead3a8]">
                      {copy.runesTab}
                    </h3>
                  </div>
                  <span className="text-xs font-mono-num text-[#c9a66b]">
                    {saveData.equippedRunes.length} / 3
                  </span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                  {RUNES.map((rune) => {
                    const unlocked = saveData.unlockedRunes.includes(rune.id);
                    const equipped = saveData.equippedRunes.includes(rune.id);
                    const canAfford = saveData.eclipseShards >= rune.unlockCost;
                    return (
                      <div
                        key={rune.id}
                        className={`flex flex-col justify-between p-3.5 rounded-[2px] border transition-colors ${
                          equipped
                            ? 'border-[#c9a66b] bg-[#1a130e]'
                            : 'border-[#c9a66b]/18 bg-[#0c0a08]'
                        }`}
                      >
                        <div>
                          <div className="flex items-center justify-between gap-2">
                            <span className="font-display text-sm font-bold text-[#ebe3d4] truncate">
                              {rune.name}
                            </span>
                            <span className="text-[10px] font-mono-num text-[#c9a66b] shrink-0">
                              {rune.slotType}
                            </span>
                          </div>
                          <p className="text-[11px] text-[#9e9589] mt-1 leading-snug">
                            {rune.description}
                          </p>
                        </div>

                        <button
                          type="button"
                          disabled={!unlocked && !canAfford}
                          onClick={() => onToggleRune(rune.id)}
                          className={`mt-3 w-full min-h-[44px] rounded-[2px] text-xs font-medium flex items-center justify-center gap-1 border transition-colors whitespace-nowrap ${
                            equipped
                              ? 'bg-[#451115] border-[#c9a66b] text-[#ead3a8] cursor-pointer'
                              : unlocked
                                ? 'ds-btn-secondary text-[#ebe3d4] cursor-pointer'
                                : canAfford
                                  ? 'ds-btn-primary text-[#ead3a8] cursor-pointer'
                                  : 'bg-transparent border-white/10 text-[#6d655c] cursor-not-allowed'
                          }`}
                        >
                          {equipped && <Check className="w-3.5 h-3.5" />}
                          <span>
                            {equipped
                              ? copy.equipped
                              : unlocked
                                ? copy.equip
                                : `${copy.unlock} (${rune.unlockCost})`}
                          </span>
                        </button>
                      </div>
                    );
                  })}
                </div>
              </section>

              <GothicDivider />

              <section>
                <button
                  type="button"
                  onClick={() => setShowMoveList((v) => !v)}
                  className="w-full min-h-[44px] flex items-center justify-between py-2 text-start cursor-pointer group"
                >
                  <div className="flex items-center gap-2">
                    <Swords className="w-4 h-4 text-[#c9a66b]" />
                    <span className="font-display text-sm font-bold tracking-wider uppercase text-[#ead3a8] group-hover:text-white">
                      {inspectedWeaponCopy.name} ({inspectedWeaponDef.combos.length})
                    </span>
                  </div>
                  {showMoveList ? (
                    <ChevronUp className="w-4 h-4 text-[#c9a66b]" />
                  ) : (
                    <ChevronDown className="w-4 h-4 text-[#c9a66b]" />
                  )}
                </button>

                {showMoveList && (
                  <div className="mt-3 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-x-6 gap-y-3 pt-2 border-t border-[#c9a66b]/15">
                    {inspectedWeaponDef.combos.map((c) => (
                      <div key={c.name} className="pb-2 border-b border-white/5">
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-xs font-semibold text-[#ebe3d4]">{c.name}</span>
                          <span
                            className="text-[11px] font-mono-num font-bold shrink-0"
                            style={{ color: inspectedWeaponDef.accentColor }}
                          >
                            {c.input}
                          </span>
                        </div>
                        <p className="text-[11px] text-[#9e9589] mt-0.5 leading-snug">{c.desc}</p>
                      </div>
                    ))}
                  </div>
                )}
              </section>
            </>
          )}

          {tab === 'skill_tree' && (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
              {/* Constellation Skill Tree (LTR spatial graph) */}
              <div
                dir="ltr"
                className="lg:col-span-8 relative min-h-[380px] sm:min-h-[450px] rounded-[2px] border border-[#c9a66b]/30 bg-[#060504] overflow-hidden"
              >
                <div
                  className="pointer-events-none absolute inset-0"
                  style={{
                    background:
                      'radial-gradient(circle at 50% 48%, rgba(153,27,27,0.18), rgba(201,166,107,0.05) 48%, rgba(5,4,4,0.98) 86%)',
                  }}
                />

                <svg
                  viewBox="0 0 100 100"
                  preserveAspectRatio="none"
                  className="pointer-events-none absolute inset-0 w-full h-full"
                  aria-hidden="true"
                >
                  {SKILL_TREE_NODES.flatMap((node) =>
                    node.prereqIds.map((pid) => {
                      const parent = SKILL_TREE_NODES.find((n) => n.id === pid);
                      if (!parent) return null;
                      const bothActive = getNodeRank(node.id) > 0 && getNodeRank(parent.id) > 0;
                      const parentReady = getNodeRank(parent.id) > 0;
                      const branchColor = BRANCH_META[node.branch].color;
                      return (
                        <line
                          key={`${pid}_${node.id}`}
                          x1={parent.x}
                          y1={parent.y}
                          x2={node.x}
                          y2={node.y}
                          stroke={bothActive ? branchColor : parentReady ? '#8c734b' : '#28221d'}
                          strokeWidth={bothActive ? '0.9' : '0.55'}
                          strokeDasharray={parentReady ? undefined : '1.5 1.5'}
                          opacity={bothActive ? 0.95 : parentReady ? 0.65 : 0.45}
                        />
                      );
                    })
                  )}
                </svg>

                {SKILL_TREE_NODES.map((node) => {
                  const rank = getNodeRank(node.id);
                  const unlocked = isNodeUnlocked(node);
                  const maxed = rank >= node.maxRank;
                  const selected = selectedNode.id === node.id;
                  const meta = BRANCH_META[node.branch];

                  return (
                    <button
                      key={node.id}
                      type="button"
                      onClick={() => setSelectedNodeId(node.id)}
                      style={{
                        left: `${node.x}%`,
                        top: `${node.y}%`,
                        borderColor: selected
                          ? '#ead3a8'
                          : rank > 0
                            ? meta.color
                            : unlocked
                              ? 'rgba(201,166,107,0.4)'
                              : 'rgba(201,166,107,0.14)',
                        backgroundColor: rank > 0 ? meta.bg : '#0f0c0a',
                        boxShadow:
                          selected
                            ? `0 0 18px ${meta.color}`
                            : rank > 0
                              ? `0 0 10px ${meta.color}44`
                              : undefined,
                      }}
                      className={`absolute -translate-x-1/2 -translate-y-1/2 flex flex-col items-center justify-center border-2 transition-all cursor-pointer ${
                        node.isCapstone
                          ? 'w-12 h-12 sm:w-14 sm:h-14 rounded-[2px] rotate-45'
                          : node.id === 'skill_core'
                            ? 'w-14 h-14 sm:w-16 sm:h-16 rounded-full'
                            : 'w-11 h-11 sm:w-12 sm:h-12 rounded-full'
                      } ${!unlocked && rank === 0 ? 'opacity-50' : 'opacity-100'}`}
                      title={`${node.name} (${rank}/${node.maxRank})`}
                    >
                      <div
                        className={
                          node.isCapstone
                            ? '-rotate-45 flex flex-col items-center'
                            : 'flex flex-col items-center'
                        }
                      >
                        {!unlocked && rank === 0 ? (
                          <Lock className="w-3.5 h-3.5 text-[#7d643d]" />
                        ) : node.id === 'skill_core' || node.isCapstone ? (
                          <Flame className="w-4 h-4" style={{ color: meta.color }} />
                        ) : (
                          <Sparkles
                            className="w-3.5 h-3.5"
                            style={{ color: rank > 0 ? meta.color : '#c9a66b' }}
                          />
                        )}
                        <span
                          className="text-[9px] font-mono-num font-bold leading-none mt-0.5"
                          style={{ color: maxed ? '#ead3a8' : '#ebe3d4' }}
                        >
                          {rank}/{node.maxRank}
                        </span>
                      </div>
                    </button>
                  );
                })}
              </div>

              {/* Node Inspector */}
              <div className="lg:col-span-4 rounded-[2px] border border-[#c9a66b]/30 bg-[#0b0907] p-5 flex flex-col justify-between gap-4">
                <div className="space-y-4">
                  <div>
                    <div className="flex items-center justify-between gap-2 text-[11px] font-mono-num">
                      <span
                        className="uppercase tracking-wider font-semibold"
                        style={{ color: BRANCH_META[selectedNode.branch].color }}
                      >
                        {BRANCH_META[selectedNode.branch].label}
                      </span>
                      <span className="text-[#ead3a8]">
                        {selectedRank}/{selectedNode.maxRank}
                      </span>
                    </div>

                    <h3 className="font-display text-xl font-bold text-[#ebe3d4] mt-1">
                      {selectedNode.name}
                    </h3>

                    <div className="flex items-center gap-1 mt-2.5">
                      {Array.from({ length: selectedNode.maxRank }).map((_, idx) => (
                        <span
                          key={idx}
                          className="h-1 flex-1 transition-colors"
                          style={{
                            backgroundColor:
                              idx < selectedRank
                                ? BRANCH_META[selectedNode.branch].color
                                : 'rgba(201,166,107,0.14)',
                          }}
                        />
                      ))}
                    </div>
                  </div>

                  <p className="text-xs text-[#9e9589] leading-relaxed">
                    {selectedNode.description}
                  </p>

                  <GothicDivider />

                  <div>
                    <div className="text-xs font-mono-num font-semibold text-[#ead3a8]">
                      {selectedNode.effectPerRank}
                    </div>
                  </div>
                </div>

                <div className="pt-3 border-t border-[#c9a66b]/15">
                  <button
                    type="button"
                    disabled={!selectedUnlocked || selectedMaxed || !canAffordSelectedNode}
                    onClick={() => onUnlockSkillNode(selectedNode.id)}
                    className={`w-full min-h-[44px] rounded-[2px] text-xs font-display font-bold tracking-wider uppercase transition-all whitespace-nowrap ${
                      selectedMaxed
                        ? 'bg-[#c9a66b]/10 text-[#ead3a8] border border-[#c9a66b]/40 cursor-default'
                        : !selectedUnlocked
                          ? 'bg-transparent text-[#6d655c] border border-white/10 cursor-not-allowed'
                          : canAffordSelectedNode
                            ? 'ds-btn-primary text-[#ead3a8] cursor-pointer'
                            : 'bg-transparent text-[#9e9589] border border-white/10 cursor-not-allowed'
                    }`}
                  >
                    {selectedMaxed
                      ? copy.maxLevel
                      : !selectedUnlocked
                        ? '🔒'
                        : `${copy.unlock} (${selectedCost})`}
                  </button>
                </div>
              </div>
            </div>
          )}

          {tab === 'codex' && (
            <div className="space-y-4">
              <div className="flex items-center justify-between gap-4 border-b border-[#c9a66b]/20 pb-3">
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setCodexSection('bestiary')}
                    className={`min-h-[44px] px-3.5 rounded-[2px] border text-xs font-display tracking-wider cursor-pointer transition-colors ${
                      codexSection === 'bestiary'
                        ? 'border-[#c9a66b] bg-[#211510] text-[#ead3a8]'
                        : 'border-white/10 bg-transparent text-[#9e9589] hover:text-[#ebe3d4]'
                    }`}
                  >
                    {copy.bestiaryTab} ({enemyList.length})
                  </button>
                  <button
                    type="button"
                    onClick={() => setCodexSection('relics')}
                    className={`min-h-[44px] px-3.5 rounded-[2px] border text-xs font-display tracking-wider cursor-pointer transition-colors ${
                      codexSection === 'relics'
                        ? 'border-[#c9a66b] bg-[#211510] text-[#ead3a8]'
                        : 'border-white/10 bg-transparent text-[#9e9589] hover:text-[#ebe3d4]'
                    }`}
                  >
                    Relics ({RELICS.length})
                  </button>
                </div>
                <span className="text-[11px] font-mono-num text-[#c9a66b]">
                  {codexSection === 'relics'
                    ? `${saveData.discoveredRelics.length}/${RELICS.length}`
                    : `${saveData.totalKills} ${copy.killsLabel}`}
                </span>
              </div>

              {codexSection === 'relics' ? (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                  {RELICS.map((r) => {
                    const seen = saveData.discoveredRelics.includes(r.id);
                    return (
                      <div
                        key={r.id}
                        className="p-4 rounded-[2px] border border-[#c9a66b]/20 bg-[#0c0a08]"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-display font-bold text-sm text-[#ebe3d4]">
                            {r.name}
                          </span>
                          <span className="text-[11px] font-mono-num" style={{ color: r.accentColor }}>
                            {r.rarity} · {seen ? '✓' : '—'}
                          </span>
                        </div>
                        <p className="text-xs text-[#9e9589] mt-1.5 leading-relaxed">
                          {r.description}
                        </p>
                      </div>
                    );
                  })}
                </div>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                  {enemyList.map((e) => {
                    const kills = saveData.enemyKillsById?.[e.id] || 0;
                    const bossLoc = bossCopyMap[e.id];
                    const extraLoc = extraEnemyCopyMap[e.id];
                    const displayName = bossLoc?.name ?? extraLoc?.name ?? e.name;
                    const displayRole = bossLoc?.title ?? extraLoc?.role ?? e.role;
                    const displayLore = bossLoc?.lore ?? extraLoc?.lore ?? e.lore ?? e.role;

                    return (
                      <div
                        key={e.id}
                        className="p-4 rounded-[2px] border border-[#c9a66b]/20 bg-[#0c0a08] flex flex-col justify-between gap-2"
                      >
                        <div>
                          <div className="flex items-center justify-between gap-2">
                            <div className="flex items-center gap-2 min-w-0">
                              <Skull className="w-4 h-4 shrink-0" style={{ color: e.accentColor }} />
                              <span className="font-display font-bold text-sm text-[#ebe3d4] truncate">
                                {displayName}
                              </span>
                            </div>
                            <span
                              className="text-[10px] font-mono-num uppercase tracking-wider shrink-0"
                              style={{ color: e.accentColor }}
                            >
                              {displayRole}
                            </span>
                          </div>
                          <p className="text-xs text-[#9e9589] mt-1.5 leading-relaxed">
                            {displayLore}
                          </p>
                          {bossLoc?.trickHint && (
                            <p className="text-[11px] text-[#ead3a8] mt-1.5 leading-snug">
                              {bossLoc.trickHint}
                            </p>
                          )}
                        </div>

                        <div className="pt-2 border-t border-[#c9a66b]/15 flex items-center justify-between gap-2 text-[11px] font-mono-num text-[#9e9589]">
                          <span>
                            HP {e.maxHp} · Poise {e.maxPoise} · +{e.shardReward}
                          </span>
                          <span className={kills > 0 ? 'text-[#ead3a8]' : 'text-[#6d655c]'}>
                            {kills}
                          </span>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}
        </div>
      </GothicPanel>
    </GothicBackdrop>
  );
};
