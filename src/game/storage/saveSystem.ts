import type { Language, SaveData, SkillNodeId, StyleRank, WeaponId } from '../types';

const STORAGE_KEY = 'nightfall_eclipse_save_v1';

const RANK_ORDER: StyleRank[] = ['D', 'C', 'B', 'A', 'S', 'SS', 'SSS'];

export const MAX_WEAPON_LEVEL = 12;

export const ROMAN_RANKS = ['I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI', 'XII'] as const;

export function toRomanRank(level: number): string {
  const idx = Math.max(0, Math.min(ROMAN_RANKS.length - 1, Math.round(level) - 1));
  return ROMAN_RANKS[idx] ?? 'I';
}

export function getWeaponMilestoneTier(level: number): 0 | 1 | 2 | 3 | 4 {
  if (level >= 12) return 4;
  if (level >= 9) return 3;
  if (level >= 6) return 2;
  if (level >= 3) return 1;
  return 0;
}

export interface WeaponUpgradeCost {
  shards: number;
  ore: number;
  cores: number;
}

export function detectDefaultLanguage(): Language {
  if (typeof navigator === 'undefined') return 'en';
  const lang = (navigator.language || 'en').toLowerCase();
  if (lang.startsWith('ar')) return 'ar';
  if (lang.startsWith('fr')) return 'fr';
  return 'en';
}

export function createDefaultSkillNodes(): Record<SkillNodeId, number> {
  return {
    skill_core: 0,
    skill_edge: 0,
    skill_reach: 0,
    skill_frenzy: 0,
    skill_gunner: 0,
    skill_elemental: 0,
    skill_execution: 0,
    skill_vitality: 0,
    skill_poise: 0,
    skill_reflex: 0,
    skill_undying: 0,
    skill_focus: 0,
    skill_greed: 0,
    skill_forgemaster: 0,
    skill_siphon: 0,
    skill_awakening: 0,
  };
}

export function createDefaultWeaponLevels(): Record<WeaponId, number> {
  return {
    sword: 1,
    scythe: 1,
    dual_blades: 1,
    twin_pistols: 1,
  };
}

export function createDefaultSave(): SaveData {
  return {
    version: 4,
    preferredMode: '3d',
    eclipseShards: 120,
    forgeOre: 6,
    eclipseCores: 0,
    unlockedWeapons: ['sword', 'scythe', 'dual_blades', 'twin_pistols'],
    equippedWeapon: 'sword',
    weaponLevels: createDefaultWeaponLevels(),
    unlockedRunes: ['rune_severance'],
    equippedRunes: ['rune_severance'],
    discoveredRelics: [],
    clearedBiomes: [],
    clearedNightmareBiomes: [],
    cleared3DStages: [],
    cleared3DNightmareStages: [],
    tutorialSeen: false,
    upgrades: {
      vitality: 0,
      edge: 0,
      focus: 0,
      poise_break: 0,
      greed: 0,
      second_wind: 0,
    },
    skillNodes: createDefaultSkillNodes(),
    bestStyleRank: 'D',
    bestScore: 0,
    runsCompleted: 0,
    totalKills: 0,
    enemyKillsById: {},
    bossesDefeated: [],
    bosses3DDefeated: [],
    settings: {
      language: detectDefaultLanguage(),
      musicVolume: 0.5,
      sfxVolume: 0.75,
      muted: false,
      quality: 'high',
      targetFps: 60,
      volumetricRays: true,
      dynamicBloom: true,
      floorReflections: true,
      ambientParticles: true,
      screenShakeScale: 1.0,
      vignetteIntensity: 0.68,
      resolutionScale: 1.5,
      touchControlsMode: 'auto',
      touchScale: 1.0,
      touchOpacity: 0.88,
      controllerPromptStyle: 'auto',
      gamepadVibration: true,
      showHitboxes: false,
      cameraDistance3D: 6.4,
      cameraSensitivity3D: 1.0,
      invertCameraY3D: false,
    },
    ost: {
      mode: 'builtin',
      activeTrack: null,
      bossTrack: null,
      savedTracks: [],
    },
  };
}

export function loadSaveData(): SaveData {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return createDefaultSave();
    const parsed = JSON.parse(raw) as Partial<SaveData>;
    const def = createDefaultSave();
    const mergedUpgrades = { ...def.upgrades, ...(parsed.upgrades || {}) };

    // Migrate legacy flat upgrades into the new Skill Tree if skillNodes is missing
    const migratedNodes = createDefaultSkillNodes();
    if (parsed.skillNodes) {
      Object.assign(migratedNodes, parsed.skillNodes);
    } else {
      migratedNodes.skill_edge = Math.min(8, mergedUpgrades.edge || 0);
      migratedNodes.skill_vitality = Math.min(7, mergedUpgrades.vitality || 0);
      migratedNodes.skill_poise = Math.min(6, mergedUpgrades.poise_break || 0);
      migratedNodes.skill_focus = Math.min(7, mergedUpgrades.focus || 0);
      migratedNodes.skill_greed = Math.min(6, mergedUpgrades.greed || 0);
      migratedNodes.skill_undying = Math.min(1, mergedUpgrades.second_wind || 0);
      if (
        migratedNodes.skill_edge > 0 ||
        migratedNodes.skill_vitality > 0 ||
        migratedNodes.skill_focus > 0
      ) {
        migratedNodes.skill_core = Math.max(1, migratedNodes.skill_core);
      }
    }

    const mergedLevels = {
      ...def.weaponLevels,
      ...(parsed.weaponLevels || {}),
    };
    (['sword', 'scythe', 'dual_blades', 'twin_pistols'] as WeaponId[]).forEach((id) => {
      mergedLevels[id] = Math.max(1, Math.min(MAX_WEAPON_LEVEL, Math.round(mergedLevels[id] || 1)));
    });

    const unlockedWeapons: WeaponId[] =
      Array.isArray(parsed.unlockedWeapons) && parsed.unlockedWeapons.length > 0
        ? [...parsed.unlockedWeapons]
        : [...def.unlockedWeapons];
    if (!unlockedWeapons.includes('twin_pistols')) {
      unlockedWeapons.push('twin_pistols');
    }

    const clampedFps = Math.max(
      30,
      Math.min(244, Math.round(Number(parsed.settings?.targetFps) || def.settings.targetFps))
    );
    const clampedTouchScale = Math.max(
      0.65,
      Math.min(1.45, Number(parsed.settings?.touchScale) || def.settings.touchScale)
    );
    const clampedTouchOpacity = Math.max(
      0.3,
      Math.min(1.0, Number(parsed.settings?.touchOpacity) || def.settings.touchOpacity)
    );
    const clampedCamDist = Math.max(
      4.2,
      Math.min(9.5, Number(parsed.settings?.cameraDistance3D) || def.settings.cameraDistance3D || 6.4)
    );
    const clampedCamSens = Math.max(
      0.4,
      Math.min(2.0, Number(parsed.settings?.cameraSensitivity3D) || def.settings.cameraSensitivity3D || 1.0)
    );

    const lang = parsed.settings?.language;
    const safeLang: Language = lang === 'ar' || lang === 'fr' || lang === 'en' ? lang : def.settings.language;

    return {
      ...def,
      ...parsed,
      version: 4,
      preferredMode: parsed.preferredMode === '2d' ? '2d' : '3d',
      forgeOre: Math.max(0, Math.round(Number(parsed.forgeOre ?? def.forgeOre))),
      eclipseCores: Math.max(0, Math.round(Number(parsed.eclipseCores ?? def.eclipseCores))),
      weaponLevels: mergedLevels,
      upgrades: mergedUpgrades,
      skillNodes: migratedNodes,
      clearedBiomes: Array.isArray(parsed.clearedBiomes) ? parsed.clearedBiomes : [],
      clearedNightmareBiomes: Array.isArray(parsed.clearedNightmareBiomes)
        ? parsed.clearedNightmareBiomes
        : [],
      cleared3DStages: Array.isArray(parsed.cleared3DStages) ? parsed.cleared3DStages : [],
      cleared3DNightmareStages: Array.isArray(parsed.cleared3DNightmareStages)
        ? parsed.cleared3DNightmareStages
        : [],
      tutorialSeen: typeof parsed.tutorialSeen === 'boolean' ? parsed.tutorialSeen : false,
      settings: {
        ...def.settings,
        ...(parsed.settings || {}),
        language: safeLang,
        targetFps: clampedFps,
        touchScale: clampedTouchScale,
        touchOpacity: clampedTouchOpacity,
        cameraDistance3D: clampedCamDist,
        cameraSensitivity3D: clampedCamSens,
        invertCameraY3D: Boolean(parsed.settings?.invertCameraY3D),
      },
      ost: {
        ...def.ost,
        ...(parsed.ost || {}),
        savedTracks: Array.isArray(parsed.ost?.savedTracks) ? parsed.ost!.savedTracks : [],
      },
      enemyKillsById: parsed.enemyKillsById ? { ...parsed.enemyKillsById } : {},
      unlockedWeapons,
      unlockedRunes: Array.isArray(parsed.unlockedRunes) ? parsed.unlockedRunes : def.unlockedRunes,
      equippedRunes: Array.isArray(parsed.equippedRunes) ? parsed.equippedRunes : def.equippedRunes,
      discoveredRelics: Array.isArray(parsed.discoveredRelics)
        ? parsed.discoveredRelics
        : def.discoveredRelics,
      bossesDefeated: Array.isArray(parsed.bossesDefeated)
        ? parsed.bossesDefeated
        : def.bossesDefeated,
      bosses3DDefeated: Array.isArray(parsed.bosses3DDefeated)
        ? parsed.bosses3DDefeated
        : def.bosses3DDefeated,
    };
  } catch {
    return createDefaultSave();
  }
}

export function persistSaveData(data: SaveData): void {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
  } catch {
    // Ignore storage quota errors cleanly
  }
}

export function resetSaveData(): SaveData {
  const def = createDefaultSave();
  persistSaveData(def);
  return def;
}

export function maxStyleRank(a: StyleRank, b: StyleRank): StyleRank {
  return RANK_ORDER.indexOf(a) >= RANK_ORDER.indexOf(b) ? a : b;
}

export function getWeaponUpgradeCost(currentLevel: number): WeaponUpgradeCost {
  const table: Record<number, WeaponUpgradeCost> = {
    1: { shards: 75, ore: 2, cores: 0 },
    2: { shards: 125, ore: 4, cores: 0 },
    3: { shards: 185, ore: 6, cores: 0 },
    4: { shards: 260, ore: 9, cores: 1 },
    5: { shards: 345, ore: 12, cores: 1 },
    6: { shards: 440, ore: 16, cores: 2 },
    7: { shards: 560, ore: 20, cores: 2 },
    8: { shards: 700, ore: 25, cores: 3 },
    9: { shards: 860, ore: 30, cores: 4 },
    10: { shards: 1050, ore: 36, cores: 5 },
    11: { shards: 1280, ore: 44, cores: 7 },
  };
  return table[currentLevel] ?? { shards: 9999, ore: 99, cores: 99 };
}
