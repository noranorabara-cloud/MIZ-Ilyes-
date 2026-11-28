export type Language = 'en' | 'ar' | 'fr';

export type GameMode = '2d' | '3d';

export type Stage3DId = 'cathedral' | 'forest' | 'castle' | 'temple';

export type RoadTier = 'normal' | 'nightmare';

export type ControllerPromptStyle = 'auto' | 'playstation' | 'xbox';

export type GamepadVendor = 'none' | 'playstation' | 'xbox' | 'generic';

export type GameScreenState =
  | 'TITLE_MENU'
  | 'STAGES'
  | 'CUTSCENE'
  | 'PLAYING'
  | 'PAUSED'
  | 'ARMORY'
  | 'REWARD_PICK'
  | 'SETTINGS'
  | 'VICTORY'
  | 'GAME_OVER';

export type WeaponId = 'sword' | 'scythe' | 'dual_blades' | 'twin_pistols';

export type BiomeId =
  | 'cathedral'
  | 'forest'
  | 'catacombs'
  | 'courtyard'
  | 'castle'
  | 'opera'
  | 'belfry'
  | 'ossuary'
  | 'ballroom'
  | 'temple';

export type OathModifierId = 'standard' | 'blood_moon' | 'glass_duelist';

export type StyleRank = 'D' | 'C' | 'B' | 'A' | 'S' | 'SS' | 'SSS';

export type QualityPreset = 'low' | 'medium' | 'high' | 'ultra';

export type TargetFps = number;

export type InputAction =
  | 'light'
  | 'heavy'
  | 'jump'
  | 'dodge'
  | 'parry'
  | 'special'
  | 'switchWeapon'
  | 'lockOn'
  | 'eclipseTrigger';

export type PlayerActionState =
  | 'idle'
  | 'run'
  | 'jump'
  | 'fall'
  | 'land'
  | 'attack'
  | 'dodge'
  | 'parry'
  | 'counter'
  | 'hit'
  | 'dead';

export type SlashStyle =
  | 'diagonal_down'
  | 'diagonal_up'
  | 'horizontal'
  | 'uppercut'
  | 'thrust'
  | 'dive_slam'
  | 'crescent_360'
  | 'pull_hook'
  | 'flurry'
  | 'x_rend'
  | 'void_sever'
  | 'gunshot';

export interface AttackMoveDef {
  id: string;
  name: string;
  weapon: WeaponId;
  category: 'light' | 'heavy' | 'air_light' | 'air_heavy' | 'dash' | 'special' | 'counter';
  startup: number;
  active: number;
  recovery: number;
  damageMult: number;
  staggerDamage: number;
  hitCount: number;
  knockbackX: number;
  knockbackY: number;
  pullTowardPlayer?: number;
  lungeX: number;
  lungeY: number;
  gravityScale?: number;
  hitboxOffsetX: number;
  hitboxOffsetY: number;
  hitboxW: number;
  hitboxH: number;
  hitstop: number;
  shake: number;
  energyGain: number;
  energyCost: number;
  slashStyle: SlashStyle;
  slashColor: string;
  spawnWave?: boolean;
  spawnNeedles?: number;
  spawnsBullet?: boolean;
  bulletCount?: number;
  bulletSpread?: number;
  lifestealPerHit?: number;
  vortexPullRadius?: number;
  nextLight?: string;
  nextHeavy?: string;
  cancelableAfter: number;
  isFinisher?: boolean;
}

export interface WeaponComboEntry {
  name: string;
  input: string;
  desc: string;
}

export interface WeaponDef {
  id: WeaponId;
  name: string;
  subtitle: string;
  description: string;
  baseDamage: number;
  speedRating: number;
  rangeRating: number;
  controlRating: number;
  accentColor: string;
  secondaryColor: string;
  abilityTag: string;
  specialName: string;
  specialDesc: string;
  unlockCost: number;
  combos: WeaponComboEntry[];
  moves: Record<string, AttackMoveDef>;
  groundLightStart: string;
  groundHeavyStart: string;
  airLightStart: string;
  airHeavyStart: string;
  launcherMove: string;
  dashAttack: string;
  specialMove: string;
  counterMove: string;
}

export type EnemyArchetypeId =
  | 'thrall'
  | 'stalker'
  | 'executioner'
  | 'acolyte'
  | 'gargoyle'
  | 'warden'
  | 'inquisitor'
  | 'plague_bomber'
  | 'bone_lancer'
  | 'void_wraith'
  | 'blood_hound'
  | 'crimson_crossbowman'
  | 'shadow_weaver'
  | 'nightmare_bat_swarm'
  | 'blood_flagellant'
  | 'vampire_duelist'
  | 'crimson_bat_lord'
  | 'blood_golem'
  | 'harbinger_miniboss'
  | 'boss_archbishop'
  | 'boss_necromancer'
  | 'boss_dread_knight'
  | 'boss_blood_duchess'
  | 'boss_eclipse_seraph';

export interface EnemyAttackPattern {
  id: string;
  name: string;
  windup: number;
  active: number;
  recovery: number;
  damage: number;
  range: number;
  hitboxW: number;
  hitboxH: number;
  hitboxOffsetX: number;
  hitboxOffsetY: number;
  lungeX: number;
  parryable: boolean;
  isRanged?: boolean;
  projectileSpeed?: number;
  projectileCount?: number;
  projectileSpread?: number;
  isSummon?: boolean;
  isShockwave?: boolean;
  multiHitSpin?: boolean;
  phaseRequired?: 1 | 2;
  weight: number;
}

export interface EnemyArchetypeDef {
  id: EnemyArchetypeId;
  name: string;
  title?: string;
  role: string;
  lore?: string;
  maxHp: number;
  maxPoise: number;
  speed: number;
  width: number;
  height: number;
  flying?: boolean;
  hasFrontShield?: boolean;
  isBoss?: boolean;
  isMiniBoss?: boolean;
  shardReward: number;
  primaryColor: string;
  accentColor: string;
  patterns: EnemyAttackPattern[];
}

export interface RelicDef {
  id: string;
  name: string;
  rarity: 'Common' | 'Rare' | 'Eclipse';
  description: string;
  effectTag: string;
  accentColor: string;
}

export interface RuneDef {
  id: string;
  name: string;
  slotType: 'Weapon' | 'Defense' | 'Soul';
  description: string;
  unlockCost: number;
}

export interface PermanentUpgradeDef {
  id: 'vitality' | 'edge' | 'focus' | 'poise_break' | 'greed' | 'second_wind';
  name: string;
  description: string;
  maxLevel: number;
  baseCost: number;
  costStep: number;
  perLevelLabel: string;
}

export type SkillBranchId = 'core' | 'crimson' | 'shadow' | 'blood';

export type SkillNodeId =
  | 'skill_core'
  | 'skill_edge'
  | 'skill_reach'
  | 'skill_frenzy'
  | 'skill_gunner'
  | 'skill_elemental'
  | 'skill_execution'
  | 'skill_vitality'
  | 'skill_poise'
  | 'skill_reflex'
  | 'skill_undying'
  | 'skill_focus'
  | 'skill_greed'
  | 'skill_forgemaster'
  | 'skill_siphon'
  | 'skill_awakening';

export interface SkillNodeDef {
  id: SkillNodeId;
  branch: SkillBranchId;
  name: string;
  description: string;
  effectPerRank: string;
  maxRank: number;
  baseCost: number;
  costStep: number;
  prereqIds: SkillNodeId[];
  /** Percentage coordinates on the interactive tree canvas (0..100) */
  x: number;
  y: number;
  isCapstone?: boolean;
}

export type StageObstacleType =
  | 'crimson_spikes'
  | 'cursed_pillar'
  | 'swinging_pendulum'
  | 'blood_vent';

export interface StageObstaclePlacement {
  type: StageObstacleType;
  x: number;
  /** Offset from floorY or ceiling depending on obstacle */
  yOffset?: number;
  width?: number;
  phaseOffset?: number;
}

export interface CutsceneBeat {
  speakerId: 'unknown' | 'kaelen' | 'boss' | 'narrator';
  speaker: string;
  role: string;
  text: string;
  moodColor: string;
  tag?: string;
}

export interface StageCutsceneDef {
  biomeId: BiomeId | Stage3DId;
  title: string;
  locationLabel: string;
  beats: CutsceneBeat[];
}

export interface BiomeDef {
  id: BiomeId;
  name: string;
  chapter: string;
  subtitle: string;
  bgImagePath: string;
  fogColor: string;
  ambientTint: string;
  floorColor: string;
  floorTrimColor: string;
  particleColor: string;
  particleMode: 'dust' | 'ash' | 'embers' | 'void' | 'petals' | 'mist';
  obstacles: StageObstaclePlacement[];
  waves: {
    enemies: EnemyArchetypeId[];
    label: string;
  }[];
  bossId: EnemyArchetypeId;
}

export interface GameSettings {
  language: Language;
  musicVolume: number; // 0..1
  sfxVolume: number; // 0..1
  muted: boolean;
  quality: QualityPreset;
  targetFps: TargetFps; // 30..244
  volumetricRays: boolean;
  dynamicBloom: boolean;
  floorReflections: boolean;
  ambientParticles: boolean;
  screenShakeScale: number; // 0..1.5
  vignetteIntensity: number; // 0.2..1.0
  resolutionScale: number; // 0.75..2.0
  touchControlsMode: 'auto' | 'always' | 'off';
  touchScale: number; // 0.65..1.45
  touchOpacity: number; // 0.3..1.0
  controllerPromptStyle: ControllerPromptStyle;
  gamepadVibration: boolean;
  showHitboxes: boolean;
  cameraDistance3D?: number; // 4.2..9.5
  cameraSensitivity3D?: number; // 0.4..2.0
  invertCameraY3D?: boolean;
}

export interface OstTrack {
  id: string;
  title: string;
  artist: string;
  album?: string;
  artworkUrl?: string;
  streamUrl: string;
  durationSec: number;
  isPreview?: boolean;
  provider: string;
}

export interface OstConfig {
  mode: 'builtin' | 'custom';
  activeTrack: OstTrack | null;
  bossTrack: OstTrack | null;
  savedTracks: OstTrack[];
}

export interface SaveData {
  version: number;
  preferredMode?: GameMode;
  eclipseShards: number;
  forgeOre: number;
  eclipseCores: number;
  unlockedWeapons: WeaponId[];
  equippedWeapon: WeaponId;
  weaponLevels: Record<WeaponId, number>; // Rank 1..10
  unlockedRunes: string[];
  equippedRunes: string[]; // up to 3
  discoveredRelics: string[];
  clearedBiomes: BiomeId[];
  clearedNightmareBiomes: BiomeId[];
  cleared3DStages?: Stage3DId[];
  cleared3DNightmareStages?: Stage3DId[];
  tutorialSeen: boolean;
  upgrades: Record<PermanentUpgradeDef['id'], number>;
  skillNodes: Record<SkillNodeId, number>;
  bestStyleRank: StyleRank;
  bestScore: number;
  runsCompleted: number;
  totalKills: number;
  enemyKillsById: Record<string, number>;
  bossesDefeated: string[];
  bosses3DDefeated?: string[];
  settings: GameSettings;
  ost: OstConfig;
}

export interface HudSnapshot {
  mode?: GameMode;
  hp: number;
  maxHp: number;
  energy: number;
  maxEnergy: number;
  weapon: WeaponId;
  weaponLevel: number;
  oath: OathModifierId;
  roadTier: RoadTier;
  comboCount: number;
  styleRank: StyleRank;
  styleTitle: string;
  stylePoints: number;
  royalCharge: number;
  lastMoveName: string;
  biomeIndex: number;
  biomeId: BiomeId;
  biomeName: string;
  waveIndex: number;
  totalWaves: number;
  chamberName?: string;
  chamberIndex?: number;
  totalChambers?: number;
  objectiveText?: string;
  lockTargetName?: string | null;
  lockTargetHpPct?: number;
  runShards: number;
  runForgeOre?: number;
  runEclipseCores?: number;
  activeRelics: string[];
  parryCooldownPct: number;
  specialCooldownPct: number;
  dodgeCooldownPct: number;
  switchBurstCooldownPct?: number;
  eclipseTriggerActive: boolean;
  eclipseTriggerCooldownPct: number;
  lockedOn: boolean;
  enemiesRemaining: number;
  boss: {
    name: string;
    title: string;
    hp: number;
    maxHp: number;
    poise: number;
    maxPoise: number;
    phase: 1 | 2;
    staggered: boolean;
  } | null;
  bannerText: string | null;
  gamepadConnected: boolean;
  gamepadVendor: GamepadVendor;
  gamepadName: string;
  fps: number;
  runTimeSec: number;
  perfectParries: number;
  perfectDodges: number;
  kills: number;
}
