import type {
  AttackMoveDef,
  BiomeId,
  EnemyArchetypeDef,
  EnemyAttackPattern,
  OathModifierId,
  PlayerActionState,
  RoadTier,
  SlashStyle,
  StageObstacleType,
  StyleRank,
  WeaponId,
} from '../types';

export interface WorldPlatform {
  x: number;
  y: number;
  w: number;
  h: number;
}

export interface StageObstacleEntity {
  id: number;
  type: StageObstacleType;
  x: number;
  y: number;
  width: number;
  height: number;
  hp: number;
  maxHp: number;
  destroyed: boolean;
  hitFlash: number;
  timer: number;
  phaseOffset: number;
  activeHazard: boolean;
  angle: number;
}

export interface LightBloom {
  x: number;
  y: number;
  radius: number;
  color: string;
  alpha: number;
  life: number;
  maxLife: number;
}

export interface PlayerEntity {
  x: number;
  y: number; // feet Y
  vx: number;
  vy: number;
  width: number;
  height: number;
  facing: 1 | -1;
  grounded: boolean;
  coyoteTimer: number;
  jumpBufferTimer: number;
  jumpsRemaining: number;

  hp: number;
  maxHp: number;
  energy: number;
  maxEnergy: number;

  weapon: WeaponId;
  weaponLevel: number;
  action: PlayerActionState;
  actionTimer: number;

  currentMove: AttackMoveDef | null;
  moveElapsed: number;
  moveHitTriggersDone: number;
  moveHitEnemyIds: Set<number>;
  bufferedLight: boolean;
  bufferedHeavy: boolean;
  bufferedDodge: boolean;
  bufferedParry: boolean;
  bufferedSpecial: boolean;

  dodgeCooldown: number;
  dodgeIframes: number;
  perfectDodgeWindow: number;
  perfectDodgeTriggered: boolean;

  parryCooldown: number;
  parryWindow: number;
  perfectParryThreshold: number;
  counterWindow: number;
  royalCharge: number;

  specialCooldown: number;
  eclipseTriggerTimer: number;
  eclipseTriggerCooldown: number;
  airHangTimer: number;
  enemyStepCooldown: number;
  invulnTimer: number;
  hitFlash: number;
  squashX: number;
  squashY: number;

  animTime: number;
  coatTrailAngle: number;
  hairTrailAngle: number;
  revivedUsed: boolean;
  switchBurstCooldown: number;
}

export type EnemyAIState =
  | 'idle'
  | 'chase'
  | 'evade'
  | 'windup'
  | 'active'
  | 'recovery'
  | 'staggered'
  | 'hit'
  | 'dead';

export interface EnemyEntity {
  id: number;
  def: EnemyArchetypeDef;
  x: number;
  y: number;
  vx: number;
  vy: number;
  facing: 1 | -1;
  grounded: boolean;
  tacticalRole: 'vanguard' | 'ranged' | 'flanker' | 'aerial' | 'boss';

  hp: number;
  maxHp: number;
  poise: number;
  maxPoise: number;

  aiState: EnemyAIState;
  stateTimer: number;
  attackCooldown: number;
  activePattern: EnemyAttackPattern | null;
  patternDidHit: boolean;
  telegraphSoundPlayed: boolean;

  isGuarding: boolean;
  airHangTimer: number;
  groundBounceArmed: boolean;
  tumbleAngle: number;
  flankSign: 1 | -1;
  behaviorTimer: number;
  blinkCooldown: number;
  cloakAlpha: number;
  isEnraged: boolean;
  summonCount: number;
  hoverAnchorY?: number;

  phase: 1 | 2;
  hitFlash: number;
  squashX: number;
  squashY: number;
  animTime: number;
  deathAlpha: number;
  freezeTimer: number;
  burnTimer: number;
  burnTickTimer: number;
  burnDamage: number;
}

export type ProjectileKind = 'orb' | 'flask' | 'skull' | 'wave' | 'needle' | 'star' | 'bullet';

export interface MaterialDropEntity {
  id: number;
  x: number;
  y: number;
  vx: number;
  vy: number;
  kind: 'ore' | 'core';
  amount: number;
  life: number;
  bobPhase: number;
}

export interface ProjectileEntity {
  id: number;
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
  damage: number;
  parryable: boolean;
  fromPlayer: boolean;
  color: string;
  kind: ProjectileKind;
  life: number;
  piercing?: boolean;
  hitEnemyIds?: number[];
}

export interface SlashArcEffect {
  x: number;
  y: number;
  facing: 1 | -1;
  weapon: WeaponId;
  style: SlashStyle;
  color: string;
  secondaryColor: string;
  isFinisher?: boolean;
  radius: number;
  life: number;
  maxLife: number;
}

export interface DelayedVoidCut {
  x: number;
  y: number;
  facing: 1 | -1;
  color: string;
  secondaryColor: string;
  delay: number;
  damage: number;
}

export interface AfterimageGhost {
  x: number;
  y: number;
  facing: 1 | -1;
  action: PlayerActionState;
  weapon: WeaponId;
  color: string;
  life: number;
  maxLife: number;
}

export interface Particle {
  active: boolean;
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  color: string;
  alpha: number;
  life: number;
  maxLife: number;
  gravity: number;
  kind: 'spark' | 'ring' | 'dust' | 'petal' | 'ambient';
}

export interface FloatingNumber {
  x: number;
  y: number;
  vy: number;
  text: string;
  color: string;
  scale: number;
  life: number;
  maxLife: number;
}

export interface GameWorldState {
  arenaWidth: number;
  floorY: number;
  platforms: WorldPlatform[];
  obstacles: StageObstacleEntity[];
  biomeIndex: number;
  biomeId: BiomeId;
  oath: OathModifierId;
  roadTier: RoadTier;
  waveIndex: number;
  isBossWave: boolean;

  cameraX: number;
  cameraY: number;
  cameraZoom: number;
  targetZoom: number;
  shakeTimer: number;
  shakeIntensity: number;
  hitstopTimer: number;
  timeScale: number;
  slowMoTimer: number;

  player: PlayerEntity;
  enemies: EnemyEntity[];
  projectiles: ProjectileEntity[];
  slashes: SlashArcEffect[];
  delayedVoidCuts: DelayedVoidCut[];
  ghosts: AfterimageGhost[];
  particles: Particle[];
  floatingNumbers: FloatingNumber[];
  lightBlooms: LightBloom[];

  comboCount: number;
  comboResetTimer: number;
  styleScore: number;
  styleRank: StyleRank;
  recentMoveIds: string[];
  lastMoveName: string;

  runShards: number;
  runForgeOre: number;
  runEclipseCores: number;
  materialDrops: MaterialDropEntity[];
  activeRelics: string[];
  equippedRunes: string[];
  lockedTargetId: number | null;
  runTimeSec: number;
  kills: number;
  perfectParries: number;
  perfectDodges: number;
  bannerText: string | null;
  bannerTimer: number;

  encounterClearDelay: number;
}
