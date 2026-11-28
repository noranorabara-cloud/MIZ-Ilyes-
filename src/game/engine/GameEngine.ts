import { soundEngine } from '../audio/SoundEngine';
import { ENEMY_ARCHETYPES } from '../data/enemies';
import { BIOMES } from '../data/progression';
import { WEAPON_ORDER, WEAPONS } from '../data/weapons';
import { getWeaponMilestoneTier, MAX_WEAPON_LEVEL } from '../storage/saveSystem';
import type {
  AttackMoveDef,
  BiomeDef,
  EnemyArchetypeId,
  GamepadVendor,
  HudSnapshot,
  InputAction,
  OathModifierId,
  RoadTier,
  SaveData,
  SkillNodeId,
  StyleRank,
  WeaponId,
} from '../types';
import { GameRenderer, VIRTUAL_HEIGHT, VIRTUAL_WIDTH } from './Renderer';
import type {
  EnemyEntity,
  GameWorldState,
  MaterialDropEntity,
  Particle,
  PlayerEntity,
  ProjectileKind,
  StageObstacleEntity,
  WorldPlatform,
} from './worldTypes';

const GRAVITY = 1750;
const ARENA_WIDTH = 2200;
const FLOOR_Y = 596;
const PARTICLE_POOL_SIZE = 260;

const PLATFORMS: WorldPlatform[] = [
  { x: 260, y: 458, w: 230, h: 16 },
  { x: 760, y: 392, w: 260, h: 16 },
  { x: 1260, y: 454, w: 240, h: 16 },
  { x: 1710, y: 404, w: 220, h: 16 },
];

export interface EngineCallbacks {
  onHudUpdate: (hud: HudSnapshot) => void;
  onPauseRequest: () => void;
  onEncounterRewardRequest: () => void;
  onStageTransitionCutscene?: (nextBiomeIndex: number) => void;
  onRunVictory: (summary: RunSummary) => void;
  onRunGameOver: (summary: RunSummary) => void;
  onSaveProgress: (
    shardsEarned: number,
    kills: number,
    bestRank: StyleRank,
    bossId?: string,
    enemyId?: EnemyArchetypeId,
    clearedBiomeId?: BiomeDef['id'],
    roadTier?: RoadTier,
    forgeOreEarned?: number,
    eclipseCoresEarned?: number
  ) => void;
}

export interface RunSummary {
  victory: boolean;
  biomeName: string;
  roadTier: RoadTier;
  kills: number;
  shardsEarned: number;
  forgeOreEarned?: number;
  eclipseCoresEarned?: number;
  bestStyleRank: StyleRank;
  runTimeSec: number;
  perfectParries: number;
  perfectDodges: number;
}

export class GameEngine {
  private canvas: HTMLCanvasElement;
  private ctx: CanvasRenderingContext2D;
  private renderer = new GameRenderer();
  private callbacks: EngineCallbacks;
  private saveData: SaveData;

  private world: GameWorldState;
  private running = false;
  private paused = false;
  private rafId = 0;
  private lastTimestamp = 0;
  private accumulator = 0;
  private lastRenderTimestamp = 0;
  private hudThrottleTimer = 0;
  private fpsCounterFrames = 0;
  private fpsCounterTime = 0;
  private currentFps = 60;
  private nextEntityId = 1;
  private bestRankInRun: StyleRank = 'D';
  private pendingReinforcements: {
    archId: EnemyArchetypeId;
    role: EnemyEntity['tacticalRole'];
    side: 1 | -1;
  }[] = [];
  private waveReinforceThreshold = 0;

  // Input state
  private keysHeld = new Set<string>();
  private touchMoveX = 0;
  private touchMoveY = 0;
  private prevGamepadButtons: boolean[] = [];
  private gamepadConnected = false;
  private gamepadVendor: GamepadVendor = 'none';
  private gamepadName = '';

  // Listeners bound
  private onKeyDownBound: (e: KeyboardEvent) => void;
  private onKeyUpBound: (e: KeyboardEvent) => void;
  private onBlurBound: () => void;
  private onGamepadConnBound: (e: GamepadEvent) => void;

  constructor(canvas: HTMLCanvasElement, saveData: SaveData, callbacks: EngineCallbacks) {
    this.canvas = canvas;
    const context = canvas.getContext('2d', { alpha: false });
    if (!context) {
      throw new Error('2D Canvas context unavailable');
    }
    this.ctx = context;
    this.saveData = saveData;
    this.callbacks = callbacks;
    this.world = this.createInitialWorld(0, saveData.equippedWeapon);

    this.onKeyDownBound = this.handleKeyDown.bind(this);
    this.onKeyUpBound = this.handleKeyUp.bind(this);
    this.onBlurBound = this.handleWindowBlur.bind(this);
    this.onGamepadConnBound = this.handleGamepadConnection.bind(this);

    window.addEventListener('keydown', this.onKeyDownBound);
    window.addEventListener('keyup', this.onKeyUpBound);
    window.addEventListener('blur', this.onBlurBound);
    window.addEventListener('gamepadconnected', this.onGamepadConnBound);
    window.addEventListener('gamepaddisconnected', this.onGamepadConnBound);
  }

  public destroy(): void {
    this.stop();
    window.removeEventListener('keydown', this.onKeyDownBound);
    window.removeEventListener('keyup', this.onKeyUpBound);
    window.removeEventListener('blur', this.onBlurBound);
    window.removeEventListener('gamepadconnected', this.onGamepadConnBound);
    window.removeEventListener('gamepaddisconnected', this.onGamepadConnBound);
  }

  private getSkillLevel(id: SkillNodeId): number {
    return this.saveData.skillNodes?.[id] ?? 0;
  }

  private getWeaponLevel(weapon: WeaponId = this.world.player.weapon): number {
    return Math.max(1, Math.min(MAX_WEAPON_LEVEL, this.saveData.weaponLevels?.[weapon] ?? 1));
  }

  public updateSaveData(save: SaveData): void {
    this.saveData = save;
    this.world.equippedRunes = [...save.equippedRunes];
    this.world.player.weaponLevel = this.getWeaponLevel(this.world.player.weapon);
  }

  public startNewRun(
    startBiomeIndex = 0,
    oath: OathModifierId = 'standard',
    roadTier: RoadTier = 'normal'
  ): void {
    this.bestRankInRun = 'D';
    this.world = this.createInitialWorld(startBiomeIndex, this.saveData.equippedWeapon, oath, roadTier);
    this.spawnCurrentWave();
    this.paused = false;
    this.running = true;
    this.lastTimestamp = performance.now();
    soundEngine.setMusicMode(this.world.isBossWave ? 'boss' : 'combat');
    this.emitHud();
    if (!this.rafId) {
      this.rafId = requestAnimationFrame(this.loop);
    }
  }

  public resume(): void {
    this.paused = false;
    this.lastTimestamp = performance.now();
    soundEngine.setMusicMode(this.world.isBossWave ? 'boss' : 'combat');
    if (this.running && !this.rafId) {
      this.rafId = requestAnimationFrame(this.loop);
    }
  }

  public pause(): void {
    this.paused = true;
    this.keysHeld.clear();
  }

  public stop(): void {
    this.running = false;
    this.paused = false;
    if (this.rafId) {
      cancelAnimationFrame(this.rafId);
      this.rafId = 0;
    }
  }

  public setTouchMove(x: number, y: number): void {
    this.touchMoveX = Math.max(-1, Math.min(1, x));
    this.touchMoveY = Math.max(-1, Math.min(1, y));
  }

  public triggerAction(action: InputAction): void {
    if (!this.running || this.paused) return;
    soundEngine.unlock();
    this.handleActionPress(action);
  }

  public applyRelicReward(relicId: string): void {
    if (relicId === 'shrine_heal') {
      this.world.player.hp = Math.min(this.world.player.maxHp, this.world.player.hp + 45);
      this.spawnFloatingNumber(this.world.player.x, this.world.player.y - 90, '+45 HP', '#4ade80', 1.2);
    } else if (!this.world.activeRelics.includes(relicId)) {
      this.world.activeRelics.push(relicId);
    }
    this.advanceAfterReward();
  }

  public equipWeaponInRun(weapon: WeaponId): void {
    const p = this.world.player;
    if (p.weapon === weapon) return;
    const wasMidAttack = p.action === 'attack' || p.action === 'counter';
    p.weapon = weapon;
    p.weaponLevel = this.getWeaponLevel(weapon);
    p.currentMove = null;
    p.bufferedLight = false;
    p.bufferedHeavy = false;
    p.action = p.grounded ? 'idle' : 'fall';
    p.actionTimer = 0;

    if (wasMidAttack) {
      // DMC5 Switch Cancel keeps aerial/combo momentum!
      p.airHangTimer = Math.max(p.airHangTimer, p.grounded ? 0 : 0.22);
      this.spawnAfterimage(p, WEAPONS[weapon].accentColor);
      this.spawnSparkBurst(p.x, p.y - 48, WEAPONS[weapon].accentColor, 10);
      this.spawnLightBloom(p.x, p.y - 48, WEAPONS[weapon].accentColor, 110, 0.5, 0.18);
      this.boostStyle(18, 'switch_cancel_' + weapon);
    } else {
      this.boostStyle(14, 'switch_' + weapon);
    }

    // Trigger Weapon-Switch Signature Passive Burst
    if (p.switchBurstCooldown <= 0) {
      p.switchBurstCooldown = 0.9;
      this.triggerWeaponSwitchBurst(weapon, p.weaponLevel);
    } else {
      soundEngine.playUiClick(true);
      this.spawnFloatingNumber(
        p.x,
        p.y - 102,
        wasMidAttack ? `SWITCH CANCEL · ${WEAPONS[weapon].name.toUpperCase()}` : WEAPONS[weapon].name.toUpperCase(),
        WEAPONS[weapon].accentColor,
        1.0
      );
    }
    this.emitHud();
  }

  private triggerWeaponSwitchBurst(weapon: WeaponId, wRank: number): void {
    const p = this.world.player;
    const elemRank = this.getSkillLevel('skill_elemental');
    const elemMult = 1 + elemRank * 0.2 + (wRank - 1) * 0.08;

    if (weapon === 'scythe') {
      // Abyssal Vortex: pulls nearby enemies straight inward toward Kaelen
      const radius = 340 + elemRank * 28;
      const dmg = Math.round(14 * elemMult);
      soundEngine.playVortexPull();
      this.spawnRing(p.x, p.y - 48, '#c084fc', radius * 0.52);
      this.spawnLightBloom(p.x, p.y - 48, '#a855f7', 165, 0.68, 0.28);
      this.spawnFloatingNumber(p.x, p.y - 110, 'VORTEX PULL!', '#c084fc', 1.15);

      for (const e of this.world.enemies) {
        if (e.aiState === 'dead') continue;
        const dist = Math.hypot(e.x - p.x, (e.y - e.def.height * 0.5) - (p.y - 48));
        if (dist <= radius) {
          if (!e.def.isBoss && dist > 30) {
            e.vx = Math.sign(p.x - e.x) * 430;
            e.vy = -140;
            e.grounded = false;
            e.airHangTimer = 0.24;
          }
          e.hp -= dmg;
          e.hitFlash = 0.08;
          this.spawnSparkBurst(e.x, e.y - e.def.height * 0.5, '#c084fc', 8);
          this.spawnFloatingNumber(e.x, e.y - e.def.height - 8, `${dmg}`, '#c084fc', 0.95);
          if (e.hp <= 0) this.handleEnemyDeath(e);
        }
      }
    } else if (weapon === 'dual_blades') {
      // Frost Nova: freezes nearby enemies in place
      const radius = 255 + elemRank * 24;
      const dmg = Math.round(12 * elemMult);
      soundEngine.playIceFreeze();
      this.spawnRing(p.x, p.y - 48, '#38bdf8', radius * 0.58);
      this.spawnSparkBurst(p.x, p.y - 48, '#bae6fd', 18);
      this.spawnLightBloom(p.x, p.y - 48, '#38bdf8', 155, 0.72, 0.28);
      this.spawnFloatingNumber(p.x, p.y - 110, 'FROST NOVA!', '#38bdf8', 1.15);

      for (const e of this.world.enemies) {
        if (e.aiState === 'dead') continue;
        const dist = Math.hypot(e.x - p.x, (e.y - e.def.height * 0.5) - (p.y - 48));
        if (dist <= radius) {
          e.freezeTimer = e.def.isBoss ? 1.35 + elemRank * 0.15 : 2.8 + elemRank * 0.35;
          e.vx = 0;
          e.activePattern = null;
          e.hp -= dmg;
          e.hitFlash = 0.08;
          this.spawnSparkBurst(e.x, e.y - e.def.height * 0.5, '#bae6fd', 10);
          this.spawnFloatingNumber(e.x, e.y - e.def.height - 10, `FROZEN · ${dmg}`, '#7dd3fc', 1.0);
          if (e.hp <= 0) this.handleEnemyDeath(e);
        }
      }
    } else if (weapon === 'sword') {
      // Crimson Flame Cleave: fiery shockwave + burning DoT
      const radius = 240 + elemRank * 24;
      const dmg = Math.round(24 * elemMult);
      const dotDmg = Math.round((8 + elemRank * 3 + (wRank - 1) * 2));
      soundEngine.playFireBurst();
      this.spawnRing(p.x, p.y - 48, '#fb923c', radius * 0.62);
      this.spawnRing(p.x, p.y - 48, '#ef4444', radius * 0.42);
      this.spawnSparkBurst(p.x, p.y - 48, '#fb923c', 22);
      this.spawnLightBloom(p.x, p.y - 48, '#f97316', 180, 0.85, 0.3);
      this.world.shakeTimer = Math.max(this.world.shakeTimer, 0.16);
      this.world.shakeIntensity = Math.max(this.world.shakeIntensity, 6);
      this.spawnFloatingNumber(p.x, p.y - 110, 'FLAME CLEAVE!', '#fb923c', 1.2);

      for (const e of this.world.enemies) {
        if (e.aiState === 'dead') continue;
        const dist = Math.hypot(e.x - p.x, (e.y - e.def.height * 0.5) - (p.y - 48));
        if (dist <= radius) {
          e.hp -= dmg;
          e.burnTimer = 4.2 + elemRank * 0.5;
          e.burnTickTimer = 0.65;
          e.burnDamage = dotDmg;
          e.hitFlash = 0.1;
          e.vx = Math.sign(e.x - p.x || p.facing) * (e.def.isBoss ? 80 : 240);
          this.spawnSparkBurst(e.x, e.y - e.def.height * 0.5, '#fb923c', 12);
          this.spawnFloatingNumber(e.x, e.y - e.def.height - 10, `${dmg} BURN!`, '#fb923c', 1.1);
          if (e.hp <= 0) this.handleEnemyDeath(e);
        }
      }
    } else {
      // Twin Pistols: Snap Volley auto-targets nearby foes
      soundEngine.playGunshot(true);
      this.spawnRing(p.x, p.y - 48, '#f59e0b', 95);
      this.spawnLightBloom(p.x + p.facing * 24, p.y - 48, '#fbbf24', 140, 0.72, 0.2);
      this.spawnFloatingNumber(p.x, p.y - 110, 'SNAP VOLLEY!', '#fbbf24', 1.15);

      const targets = this.world.enemies
        .filter((e) => e.aiState !== 'dead')
        .sort((a, b) => Math.abs(a.x - p.x) - Math.abs(b.x - p.x));
      const gunnerMult = 1 + this.getSkillLevel('skill_gunner') * 0.14 + (wRank - 1) * 0.09;
      const dmg = Math.round(14 * gunnerMult * (1 + elemRank * 0.12));

      for (let i = 0; i < 4; i++) {
        const tgt = targets.length > 0 ? targets[i % targets.length] : null;
        let vx = p.facing * 980;
        let vy = (i - 1.5) * 90;
        if (tgt) {
          const dx = tgt.x - p.x;
          const dy = tgt.y - tgt.def.height * 0.55 - (p.y - 48);
          const len = Math.max(1, Math.hypot(dx, dy));
          vx = (dx / len) * 1050;
          vy = (dy / len) * 1050;
        }
        this.world.projectiles.push({
          id: this.nextEntityId++,
          x: p.x + Math.sign(vx || p.facing) * 24,
          y: p.y - 48 + (i % 2 === 0 ? -5 : 5),
          vx,
          vy,
          radius: 8,
          damage: dmg,
          parryable: false,
          fromPlayer: true,
          color: i % 2 === 0 ? '#f8fafc' : '#fbbf24',
          kind: 'bullet',
          life: 0.72,
        });
      }
    }
  }

  // === WORLD CREATION ===
  private createInitialWorld(
    biomeIndex: number,
    weapon: WeaponId,
    oath: OathModifierId = 'standard',
    roadTier: RoadTier = 'normal'
  ): GameWorldState {
    const biome = BIOMES[biomeIndex] || BIOMES[0];
    const hasVoidflow = this.saveData.equippedRunes.includes('rune_voidflow');
    const maxHp = 120 + this.getSkillLevel('skill_core') * 15 + this.getSkillLevel('skill_vitality') * 24;
    const maxEnergy = 100 + this.getSkillLevel('skill_focus') * 18;
    const startEnergy =
      30 + (hasVoidflow ? 25 : 0) + (this.getSkillLevel('skill_awakening') > 0 ? 25 : 0);

    const particles: Particle[] = [];
    for (let i = 0; i < PARTICLE_POOL_SIZE; i++) {
      particles.push({
        active: false,
        x: 0,
        y: 0,
        vx: 0,
        vy: 0,
        size: 3,
        color: '#ffffff',
        alpha: 1,
        life: 0,
        maxLife: 1,
        gravity: 0,
        kind: 'spark',
      });
    }

    const player: PlayerEntity = {
      x: 420,
      y: FLOOR_Y,
      vx: 0,
      vy: 0,
      width: 38,
      height: 88,
      facing: 1,
      grounded: true,
      coyoteTimer: 0,
      jumpBufferTimer: 0,
      jumpsRemaining: 2,
      hp: maxHp,
      maxHp,
      energy: Math.min(maxEnergy, startEnergy),
      maxEnergy,
      weapon,
      weaponLevel: this.getWeaponLevel(weapon),
      action: 'idle',
      actionTimer: 0,
      currentMove: null,
      moveElapsed: 0,
      moveHitTriggersDone: 0,
      moveHitEnemyIds: new Set(),
      bufferedLight: false,
      bufferedHeavy: false,
      bufferedDodge: false,
      bufferedParry: false,
      bufferedSpecial: false,
      dodgeCooldown: 0,
      dodgeIframes: 0,
      perfectDodgeWindow: 0,
      perfectDodgeTriggered: false,
      parryCooldown: 0,
      parryWindow: 0,
      perfectParryThreshold:
        (this.saveData.equippedRunes.includes('rune_riposte') ? 0.23 : 0.18) +
        this.getSkillLevel('skill_reflex') * 0.018,
      counterWindow: 0,
      royalCharge: 0,
      specialCooldown: 0,
      eclipseTriggerTimer: 0,
      eclipseTriggerCooldown: 0,
      airHangTimer: 0,
      enemyStepCooldown: 0,
      invulnTimer: 0,
      hitFlash: 0,
      squashX: 1,
      squashY: 1,
      animTime: 0,
      coatTrailAngle: 0,
      hairTrailAngle: 0,
      revivedUsed: false,
      switchBurstCooldown: 0,
    };

    return {
      arenaWidth: ARENA_WIDTH,
      floorY: FLOOR_Y,
      platforms: PLATFORMS,
      obstacles: this.buildBiomeObstacles(biome, roadTier),
      biomeIndex,
      biomeId: biome.id,
      oath,
      roadTier,
      waveIndex: 0,
      isBossWave: false,
      cameraX: 0,
      cameraY: 0,
      cameraZoom: 1,
      targetZoom: 1,
      shakeTimer: 0,
      shakeIntensity: 0,
      hitstopTimer: 0,
      timeScale: 1,
      slowMoTimer: 0,
      player,
      enemies: [],
      projectiles: [],
      slashes: [],
      delayedVoidCuts: [],
      ghosts: [],
      particles,
      floatingNumbers: [],
      lightBlooms: [],
      comboCount: 0,
      comboResetTimer: 0,
      styleScore: 0,
      styleRank: 'D',
      recentMoveIds: [],
      lastMoveName: '',
      runShards: 0,
      runForgeOre: 0,
      runEclipseCores: 0,
      materialDrops: [],
      activeRelics: [],
      equippedRunes: [...this.saveData.equippedRunes],
      lockedTargetId: null,
      runTimeSec: 0,
      kills: 0,
      perfectParries: 0,
      perfectDodges: 0,
      bannerText: `${roadTier === 'nightmare' ? 'NIGHTMARE · ' : ''}${biome.chapter}: ${biome.name}`,
      bannerTimer: 2.6,
      encounterClearDelay: 0,
    };
  }

  private buildBiomeObstacles(biome: BiomeDef, roadTier: RoadTier = 'normal'): StageObstacleEntity[] {
    const baseDefs = [...(biome.obstacles || [])];
    if (roadTier === 'nightmare') {
      baseDefs.push(
        { type: 'swinging_pendulum', x: 840, phaseOffset: 1.1 },
        { type: 'crimson_spikes', x: 1210, width: 108 },
        { type: 'blood_vent', x: 1840, width: 92, phaseOffset: 0.7 }
      );
    }
    return baseDefs.map((obs) => {
      if (obs.type === 'cursed_pillar') {
        return {
          id: this.nextEntityId++,
          type: 'cursed_pillar',
          x: obs.x,
          y: FLOOR_Y,
          width: obs.width ?? 46,
          height: 92,
          hp: 55,
          maxHp: 55,
          destroyed: false,
          hitFlash: 0,
          timer: 0,
          phaseOffset: obs.phaseOffset ?? 0,
          activeHazard: false,
          angle: 0,
        };
      }
      if (obs.type === 'swinging_pendulum') {
        return {
          id: this.nextEntityId++,
          type: 'swinging_pendulum',
          x: obs.x,
          y: 26,
          width: 72,
          height: 270,
          hp: 9999,
          maxHp: 9999,
          destroyed: false,
          hitFlash: 0,
          timer: 0,
          phaseOffset: obs.phaseOffset ?? 0,
          activeHazard: true,
          angle: 0,
        };
      }
      if (obs.type === 'blood_vent') {
        return {
          id: this.nextEntityId++,
          type: 'blood_vent',
          x: obs.x,
          y: FLOOR_Y,
          width: obs.width ?? 86,
          height: 170,
          hp: 9999,
          maxHp: 9999,
          destroyed: false,
          hitFlash: 0,
          timer: obs.phaseOffset ?? 0,
          phaseOffset: obs.phaseOffset ?? 0,
          activeHazard: false,
          angle: 0,
        };
      }
      return {
        id: this.nextEntityId++,
        type: 'crimson_spikes',
        x: obs.x,
        y: FLOOR_Y,
        width: obs.width ?? 98,
        height: 28,
        hp: 9999,
        maxHp: 9999,
        destroyed: false,
        hitFlash: 0,
        timer: 0,
        phaseOffset: obs.phaseOffset ?? 0,
        activeHazard: true,
        angle: 0,
      };
    });
  }

  private getEnemyTacticalRole(archId: EnemyArchetypeId): EnemyEntity['tacticalRole'] {
    const def = ENEMY_ARCHETYPES[archId];
    if (def.isBoss) return 'boss';
    if (def.flying) return 'aerial';
    if (archId === 'acolyte' || archId === 'plague_bomber' || archId === 'crimson_crossbowman' || archId === 'shadow_weaver') {
      return 'ranged';
    }
    if (archId === 'warden' || archId === 'executioner' || archId === 'bone_lancer' || archId === 'blood_flagellant' || archId === 'harbinger_miniboss' || archId === 'blood_golem') {
      return 'vanguard';
    }
    return 'flanker';
  }

  private getAdaptiveAmbushPool(): EnemyArchetypeId[] {
    if (this.world.roadTier === 'nightmare') {
      return ['vampire_duelist', 'crimson_bat_lord', 'blood_golem', 'shadow_weaver', 'nightmare_bat_swarm'];
    }
    if (this.world.biomeIndex <= 1) {
      return ['blood_hound', 'nightmare_bat_swarm', 'crimson_crossbowman', 'vampire_duelist'];
    }
    if (this.world.biomeIndex <= 4) {
      return ['blood_hound', 'nightmare_bat_swarm', 'crimson_crossbowman', 'vampire_duelist', 'crimson_bat_lord'];
    }
    return ['shadow_weaver', 'nightmare_bat_swarm', 'blood_flagellant', 'void_wraith', 'vampire_duelist', 'crimson_bat_lord'];
  }

  private spawnCurrentWave(): void {
    const biome = BIOMES[this.world.biomeIndex];
    this.world.enemies = [];
    this.world.projectiles = [];
    this.world.delayedVoidCuts = [];
    this.world.materialDrops = [];
    this.pendingReinforcements = [];
    this.waveReinforceThreshold = 0;

    if (this.world.waveIndex < biome.waves.length) {
      this.world.isBossWave = false;
      const wave = biome.waves[this.world.waveIndex];
      this.world.bannerText = `${biome.name} — ${wave.label}`;
      this.world.bannerTimer = 2.1;

      const px = this.world.player.x;
      let rangedUsedPlatforms = 0;
      let vanguardIdx = 0;
      let flankerIdx = 0;
      let aerialIdx = 0;

      // Shuffle non-fixed wave composition slightly on higher waves/Blood Moon/Nightmare Road
      const baseRoster = [...wave.enemies];
      if (this.world.roadTier === 'nightmare') {
        const nightmareExtras: EnemyArchetypeId[] = ['vampire_duelist', 'crimson_bat_lord', 'blood_golem'];
        baseRoster.push(nightmareExtras[this.world.waveIndex % nightmareExtras.length]);
        if (this.world.waveIndex >= 1) {
          baseRoster.push('nightmare_bat_swarm');
        }
      }
      if (this.world.oath === 'blood_moon' || this.world.biomeIndex >= 2 || this.world.roadTier === 'nightmare') {
        const pool = this.getAdaptiveAmbushPool();
        const extraCount =
          (this.world.roadTier === 'nightmare' ? 2 : 0) +
          (this.world.oath === 'blood_moon' ? 2 : this.world.waveIndex >= 1 ? 1 : 0);
        for (let r = 0; r < extraCount; r++) {
          const picked = pool[Math.floor(Math.random() * pool.length)];
          this.pendingReinforcements.push({
            archId: picked,
            role: this.getEnemyTacticalRole(picked),
            side: r % 2 === 0 ? -1 : 1,
          });
        }
        this.waveReinforceThreshold = Math.max(1, Math.floor(baseRoster.length * 0.45));
      }

      baseRoster.forEach((archId) => {
        const role = this.getEnemyTacticalRole(archId);
        let spawnX = px + 360;
        let spawnY = FLOOR_Y;

        if (role === 'ranged') {
          // Position casters, arbalests & hexweavers on elevated stone balconies for crossfire!
          const sortedPlats = [...PLATFORMS].sort(
            (a, b) => Math.abs(a.x + a.w * 0.5 - px) - Math.abs(b.x + b.w * 0.5 - px)
          );
          const plat = sortedPlats[Math.min(sortedPlats.length - 1, 1 + (rangedUsedPlatforms % 3))];
          rangedUsedPlatforms++;
          spawnX = plat.x + plat.w * 0.5 + (rangedUsedPlatforms % 2 === 0 ? -34 : 34);
          spawnY = plat.y;
        } else if (role === 'vanguard') {
          // Hold frontline formation between player and ranged units
          const side = vanguardIdx % 2 === 0 ? 1 : -1;
          spawnX = px + side * (245 + Math.floor(vanguardIdx / 2) * 145);
          vanguardIdx++;
        } else if (role === 'aerial') {
          // Stagger aerial units at alternating canopy heights & opposite flanks
          const side = aerialIdx % 2 === 0 ? 1 : -1;
          spawnX = px + side * (300 + aerialIdx * 135);
          spawnY = FLOOR_Y - (135 + (aerialIdx % 2) * 65);
          aerialIdx++;
        } else {
          // Fast hounds, stalkers & thralls pinch from both sides
          const side = flankerIdx % 2 === 0 ? -1 : 1;
          spawnX = px + side * (285 + Math.floor(flankerIdx / 2) * 140);
          flankerIdx++;
        }

        const clampedX = Math.max(100, Math.min(this.world.arenaWidth - 100, spawnX));
        this.spawnEnemy(archId, clampedX, spawnY, role);
      });
      soundEngine.setMusicMode('combat');
    } else {
      // Boss Encounter!
      this.world.isBossWave = true;
      const bossDef = ENEMY_ARCHETYPES[biome.bossId];
      const spawnX = Math.min(this.world.arenaWidth - 260, this.world.player.x + 420);
      this.spawnEnemy(biome.bossId, spawnX, FLOOR_Y, 'boss');
      this.world.bannerText = `${bossDef.name} — ${bossDef.title || 'Boss'}`;
      this.world.bannerTimer = 3.0;
      soundEngine.setMusicMode('boss');
    }
  }

  private spawnEnemy(
    archId: EnemyArchetypeId,
    x: number,
    y?: number,
    tacticalRole?: EnemyEntity['tacticalRole']
  ): void {
    const def = ENEMY_ARCHETYPES[archId];
    const scaleMult = (1 + this.world.biomeIndex * 0.1) * (this.world.roadTier === 'nightmare' ? 1.55 : 1.0);
    const hp = Math.round(def.maxHp * scaleMult);
    const spawnY = y ?? (def.flying ? FLOOR_Y - 140 : FLOOR_Y);
    const enemy: EnemyEntity = {
      id: this.nextEntityId++,
      def,
      x,
      y: spawnY,
      vx: 0,
      vy: 0,
      facing: x > this.world.player.x ? -1 : 1,
      grounded: !def.flying,
      tacticalRole: tacticalRole ?? this.getEnemyTacticalRole(archId),
      hp,
      maxHp: hp,
      poise: def.maxPoise,
      maxPoise: def.maxPoise,
      aiState: 'chase',
      stateTimer: 0,
      attackCooldown: 0.55 + Math.random() * 0.5,
      activePattern: null,
      patternDidHit: false,
      telegraphSoundPlayed: false,
      isGuarding: def.hasFrontShield ?? false,
      airHangTimer: 0,
      groundBounceArmed: false,
      tumbleAngle: 0,
      flankSign: this.world.enemies.length % 2 === 0 ? 1 : -1,
      behaviorTimer: 0.8 + Math.random() * 1.4,
      blinkCooldown: 1.5 + Math.random() * 1.2,
      cloakAlpha: 1,
      isEnraged: false,
      summonCount: 0,
      hoverAnchorY: def.flying ? spawnY : undefined,
      phase: 1,
      hitFlash: 0,
      squashX: 1,
      squashY: 1,
      animTime: Math.random() * 5,
      deathAlpha: 1,
      freezeTimer: 0,
      burnTimer: 0,
      burnTickTimer: 0,
      burnDamage: 0,
    };
    this.world.enemies.push(enemy);
  }

  private updateWaveReinforcements(): void {
    if (this.pendingReinforcements.length === 0) return;
    const alive = this.world.enemies.filter((e) => e.aiState !== 'dead').length;
    if (alive > this.waveReinforceThreshold) return;

    const px = this.world.player.x;
    const batch = this.pendingReinforcements.splice(0, this.pendingReinforcements.length);
    for (let idx = 0; idx < batch.length; idx++) {
      const item = batch[idx];
      let spawnX = px + item.side * (340 + idx * 110);
      let spawnY = FLOOR_Y;
      if (item.role === 'aerial') {
        spawnY = FLOOR_Y - (165 + (idx % 2) * 50);
      } else if (item.role === 'ranged') {
        const farPlat = [...PLATFORMS].sort(
          (a, b) => Math.abs(b.x + b.w * 0.5 - px) - Math.abs(a.x + a.w * 0.5 - px)
        )[idx % PLATFORMS.length];
        spawnX = farPlat.x + farPlat.w * 0.5;
        spawnY = farPlat.y;
      }
      spawnX = Math.max(95, Math.min(this.world.arenaWidth - 95, spawnX));
      this.spawnEnemy(item.archId, spawnX, spawnY, item.role);
      this.spawnRing(spawnX, spawnY - 40, '#e11d48', 58);
      this.spawnSparkBurst(spawnX, spawnY - 40, '#fb7185', 12);
    }
    this.spawnFloatingNumber(px, this.world.player.y - 122, 'SHADOW AMBUSH!', '#fb7185', 1.2);
  }

  private advanceAfterReward(): void {
    if (this.world.isBossWave) {
      if (this.world.biomeIndex + 1 < BIOMES.length) {
        this.world.biomeIndex += 1;
        const nextBiome = BIOMES[this.world.biomeIndex];
        this.world.biomeId = nextBiome.id;
        this.world.waveIndex = 0;
        this.world.obstacles = this.buildBiomeObstacles(nextBiome, this.world.roadTier);
        this.world.player.x = 420;
        this.world.player.y = FLOOR_Y;
        this.world.player.hp = Math.min(this.world.player.maxHp, this.world.player.hp + 35);
        if (this.world.equippedRunes.includes('rune_voidflow')) {
          this.world.player.energy = Math.min(this.world.player.maxEnergy, this.world.player.energy + 30);
        }
        this.spawnCurrentWave();
        this.emitHud();
        if (this.callbacks.onStageTransitionCutscene) {
          this.paused = true;
          this.callbacks.onStageTransitionCutscene(this.world.biomeIndex);
          return;
        }
      } else {
        this.finishRun(true);
        return;
      }
    } else {
      this.world.waveIndex += 1;
      if (this.world.equippedRunes.includes('rune_voidflow')) {
        this.world.player.energy = Math.min(this.world.player.maxEnergy, this.world.player.energy + 25);
      }
      this.spawnCurrentWave();
    }
    this.paused = false;
    this.lastTimestamp = performance.now();
    this.emitHud();
  }

  // === MAIN SIMULATION LOOP (30..244 FPS) ===
  private loop = (timestamp: number): void => {
    if (!this.running) {
      this.rafId = 0;
      return;
    }

    const targetFps = Math.max(30, Math.min(244, this.saveData.settings.targetFps || 60));
    const targetFrameMs = 1000 / targetFps;

    // Frame-rate pacing limiter when targetFps <= 60 (or lower than monitor refresh rate)
    if (targetFps <= 62 && this.lastRenderTimestamp > 0) {
      const elapsedSinceRender = timestamp - this.lastRenderTimestamp;
      if (elapsedSinceRender < targetFrameMs * 0.9) {
        this.rafId = requestAnimationFrame(this.loop);
        return;
      }
    }

    const rawDt = (timestamp - this.lastTimestamp) / 1000;
    this.lastTimestamp = timestamp;
    this.lastRenderTimestamp = timestamp;
    const clampedDt = Math.min(Math.max(rawDt, 0.0005), 0.05);

    this.fpsCounterFrames++;
    this.fpsCounterTime += rawDt;
    if (this.fpsCounterTime >= 0.45) {
      this.currentFps = Math.min(targetFps, Math.round(this.fpsCounterFrames / this.fpsCounterTime));
      this.fpsCounterFrames = 0;
      this.fpsCounterTime = 0;
    }

    if (!this.paused) {
      this.pollGamepad();
      if (targetFps > 62) {
        // High refresh rate (120..244 FPS): step simulation smoothly per rendered frame
        const maxSubStep = 1 / 60;
        let remaining = clampedDt;
        let substeps = 0;
        while (remaining > 0.0001 && substeps < 3) {
          const slice = Math.min(remaining, maxSubStep);
          this.update(slice);
          remaining -= slice;
          substeps++;
        }
      } else {
        const stepInterval = 1 / targetFps;
        this.accumulator += clampedDt;
        let steps = 0;
        while (this.accumulator >= stepInterval && steps < 3) {
          this.update(stepInterval);
          this.accumulator -= stepInterval;
          steps++;
        }
        if (steps >= 3) this.accumulator = 0;
      }
    } else {
      this.accumulator = 0;
    }

    this.syncCanvasSize();
    this.renderer.render(
      this.ctx,
      this.canvas.width,
      this.canvas.height,
      this.world,
      this.saveData.settings
    );

    this.hudThrottleTimer += clampedDt;
    if (this.hudThrottleTimer >= 0.05) {
      this.hudThrottleTimer = 0;
      this.emitHud();
    }

    this.rafId = requestAnimationFrame(this.loop);
  };

  private syncCanvasSize(): void {
    const resCap =
      this.saveData.settings.resolutionScale ??
      (this.saveData.settings.quality === 'low' ? 1 : this.saveData.settings.quality === 'ultra' ? 2 : 1.5);
    const dpr = Math.min(window.devicePixelRatio || 1, resCap);
    const w = Math.max(320, Math.floor(this.canvas.clientWidth * dpr));
    const h = Math.max(200, Math.floor(this.canvas.clientHeight * dpr));
    if (this.canvas.width !== w || this.canvas.height !== h) {
      this.canvas.width = w;
      this.canvas.height = h;
    }
  }

  // === UPDATE STEP ===
  private update(dt: number): void {
    const w = this.world;
    w.runTimeSec += dt;

    if (w.bannerTimer > 0) {
      w.bannerTimer -= dt;
      if (w.bannerTimer <= 0) w.bannerText = null;
    }
    if (w.shakeTimer > 0) {
      w.shakeTimer = Math.max(0, w.shakeTimer - dt);
    }

    // Hit-stop freezes simulation cleanly while keeping shake decaying
    if (w.hitstopTimer > 0) {
      w.hitstopTimer = Math.max(0, w.hitstopTimer - dt);
      return;
    }

    // Slow-mo scaling
    if (w.slowMoTimer > 0) {
      w.slowMoTimer = Math.max(0, w.slowMoTimer - dt);
      w.timeScale = 0.42;
    } else {
      w.timeScale = 1.0;
    }

    const simDt = dt * w.timeScale;

    this.updateAmbientParticles(simDt);
    this.updateObstacles(simDt);
    this.updatePlayer(simDt);
    this.updateEnemies(simDt);
    this.updateMaterialDrops(simDt);
    this.updateWaveReinforcements();
    this.updateProjectiles(simDt);
    this.updateEffects(simDt);
    this.updateStyleAndCombo(simDt);
    this.updateCamera(dt);
    this.checkEncounterCompletion(dt);
  }

  // === PLAYER UPDATE & COMBAT STATE MACHINE ===
  private updatePlayer(dt: number): void {
    const p = this.world.player;
    p.animTime += dt;

    // Cooldowns & timers
    p.dodgeCooldown = Math.max(0, p.dodgeCooldown - dt);
    p.dodgeIframes = Math.max(0, p.dodgeIframes - dt);
    p.perfectDodgeWindow = Math.max(0, p.perfectDodgeWindow - dt);
    p.parryCooldown = Math.max(0, p.parryCooldown - dt);
    p.specialCooldown = Math.max(0, p.specialCooldown - dt);
    p.eclipseTriggerCooldown = Math.max(0, p.eclipseTriggerCooldown - dt);
    p.switchBurstCooldown = Math.max(0, p.switchBurstCooldown - dt);
    p.airHangTimer = Math.max(0, p.airHangTimer - dt);
    p.enemyStepCooldown = Math.max(0, p.enemyStepCooldown - dt);
    if (p.eclipseTriggerTimer > 0) {
      p.eclipseTriggerTimer = Math.max(0, p.eclipseTriggerTimer - dt);
      p.hp = Math.min(p.maxHp, p.hp + 3.2 * dt);
    }
    p.invulnTimer = Math.max(0, p.invulnTimer - dt);
    p.hitFlash = Math.max(0, p.hitFlash - dt);
    p.counterWindow = Math.max(0, p.counterWindow - dt);
    p.coyoteTimer = Math.max(0, p.coyoteTimer - dt);
    p.jumpBufferTimer = Math.max(0, p.jumpBufferTimer - dt);

    // Passive energy focus regeneration
    const energyRegen = 3.5 + this.getSkillLevel('skill_focus') * 1.2;
    p.energy = Math.min(p.maxEnergy, p.energy + energyRegen * dt);

    // Keep Lock-On valid
    if (this.world.lockedTargetId !== null) {
      const target = this.world.enemies.find(
        (e) => e.id === this.world.lockedTargetId && e.aiState !== 'dead'
      );
      if (!target) {
        const nextTarget = this.findNearestEnemy();
        this.world.lockedTargetId = nextTarget ? nextTarget.id : null;
      }
    }

    // Smooth squash & stretch recovery
    p.squashX += (1 - p.squashX) * Math.min(1, dt * 16);
    p.squashY += (1 - p.squashY) * Math.min(1, dt * 16);

    // Spring physics for Victorian coat & hair
    const targetTrail = Math.max(-1, Math.min(1, (-p.vx * p.facing) / 380));
    p.coatTrailAngle += (targetTrail - p.coatTrailAngle) * Math.min(1, dt * 10);
    p.hairTrailAngle += (targetTrail * 0.85 - p.hairTrailAngle) * Math.min(1, dt * 14);

    if (p.action === 'dead') {
      p.vy += GRAVITY * dt;
      this.moveAndCollidePlayer(dt, false);
      return;
    }

    const moveInput = this.getMoveX();
    const dropDown = this.getMoveY() > 0.65;
    const speedBonus =
      (this.world.equippedRunes.includes('rune_velocity') ? 1.14 : 1.0) *
      (p.eclipseTriggerTimer > 0 ? 1.16 : 1.0);
    const maxRunSpeed = 355 * speedBonus;

    p.actionTimer += dt;

    if (p.action === 'hit') {
      p.vx *= Math.pow(0.08, dt);
      if (p.actionTimer >= 0.24) {
        p.action = p.grounded ? 'idle' : 'fall';
        p.actionTimer = 0;
      }
    } else if (p.action === 'dodge') {
      if (Math.floor(p.actionTimer * 45) !== Math.floor((p.actionTimer - dt) * 45)) {
        this.spawnAfterimage(p, WEAPONS[p.weapon].accentColor);
      }
      if (p.actionTimer >= 0.24) {
        p.action = p.grounded ? 'idle' : 'fall';
        p.actionTimer = 0;
        p.vx *= 0.45;
      }
    } else if (p.action === 'parry') {
      p.vx *= Math.pow(0.02, dt);
      if (p.actionTimer >= p.parryWindow) {
        p.action = p.grounded ? 'idle' : 'fall';
        p.actionTimer = 0;
      }
    } else if ((p.action === 'attack' || p.action === 'counter') && p.currentMove) {
      const m = p.currentMove;
      p.moveElapsed += dt;

      // Active window hit triggers
      const activeStart = m.startup;
      const activeEnd = m.startup + m.active;
      if (p.moveElapsed >= activeStart && p.moveElapsed <= activeEnd) {
        const progress = (p.moveElapsed - activeStart) / Math.max(0.01, m.active);
        const expectedHits = Math.min(m.hitCount, Math.floor(progress * m.hitCount) + 1);
        while (p.moveHitTriggersDone < expectedHits) {
          p.moveHitTriggersDone++;
          if (m.hitCount > 1) {
            // Allow multi-hit moves to hit same targets on subsequent ticks
            p.moveHitEnemyIds.clear();
          }
          this.evaluatePlayerAttackHits(m);
        }
      }

      // Friction during lunge
      p.vx *= Math.pow(0.04, dt);

      const totalDur = m.startup + m.active + m.recovery;
      const cancelTime = m.startup + m.active + m.recovery * m.cancelableAfter;

      // Check buffered cancels once past active/cancelable threshold
      if (p.moveElapsed >= cancelTime) {
        if (p.bufferedDodge) {
          p.bufferedDodge = false;
          this.performDodge();
          return;
        }
        if (p.bufferedParry) {
          p.bufferedParry = false;
          this.performParry();
          return;
        }
        if (p.bufferedSpecial) {
          p.bufferedSpecial = false;
          this.performSpecial();
          return;
        }
        if (p.bufferedLight && m.nextLight) {
          p.bufferedLight = false;
          this.startAttackMove(WEAPONS[p.weapon].moves[m.nextLight]);
          return;
        }
        if (p.bufferedHeavy && m.nextHeavy) {
          p.bufferedHeavy = false;
          this.startAttackMove(WEAPONS[p.weapon].moves[m.nextHeavy]);
          return;
        }
      }

      if (p.moveElapsed >= totalDur) {
        p.currentMove = null;
        p.action = p.grounded ? 'idle' : 'fall';
        p.actionTimer = 0;
        p.bufferedLight = false;
        p.bufferedHeavy = false;
      }
    } else {
      // Free movement (idle / run / jump / fall)
      if (Math.abs(moveInput) > 0.12) {
        p.facing = moveInput > 0 ? 1 : -1;
        p.vx = moveInput * maxRunSpeed;
        if (p.grounded) p.action = 'run';
      } else {
        p.vx *= Math.pow(0.001, dt);
        if (Math.abs(p.vx) < 8) p.vx = 0;
        if (p.grounded) p.action = 'idle';
      }

      // Check buffered actions
      if (p.bufferedDodge) {
        p.bufferedDodge = false;
        this.performDodge();
      } else if (p.bufferedParry) {
        p.bufferedParry = false;
        this.performParry();
      } else if (p.bufferedSpecial) {
        p.bufferedSpecial = false;
        this.performSpecial();
      } else if (p.bufferedLight) {
        p.bufferedLight = false;
        this.handleActionPress('light');
      } else if (p.bufferedHeavy) {
        p.bufferedHeavy = false;
        this.handleActionPress('heavy');
      }
    }

    // Jump buffering + Coyote time + DMC5 Enemy Step execution
    if (p.jumpBufferTimer > 0 && p.action !== 'hit') {
      if (p.grounded || p.coyoteTimer > 0) {
        this.executeJump(true);
      } else {
        const stepTarget =
          p.enemyStepCooldown <= 0
            ? this.world.enemies.find(
                (e) =>
                  e.aiState !== 'dead' &&
                  Math.abs(e.x - p.x) <= e.def.width * 0.85 + 36 &&
                  p.y >= e.y - e.def.height - 30 &&
                  p.y <= e.y + 24
              )
            : null;
        if (stepTarget) {
          this.executeEnemyStep(stepTarget);
        } else if (p.jumpsRemaining > 0) {
          this.executeJump(false);
        }
      }
    }

    // Gravity (with DMC5 mid-air juggle suspension!)
    const gravScale =
      p.airHangTimer > 0 && p.currentMove?.slashStyle !== 'dive_slam'
        ? 0.18
        : (p.currentMove?.gravityScale ?? 1);
    p.vy += GRAVITY * gravScale * dt;
    if (p.airHangTimer > 0 && p.vy > 85 && p.currentMove?.slashStyle !== 'dive_slam') {
      p.vy = 85;
    }
    if (p.vy > 1100) p.vy = 1100;

    const wasGrounded = p.grounded;
    this.moveAndCollidePlayer(dt, dropDown);

    if (!wasGrounded && p.grounded) {
      // Landing squash & dust burst
      p.jumpsRemaining = 2;
      p.squashX = 1.24;
      p.squashY = 0.78;
      this.spawnDustBurst(p.x, p.y, 7);
      if (p.action === 'jump' || p.action === 'fall') {
        p.action = 'idle';
      }
    } else if (!p.grounded) {
      if (wasGrounded) {
        p.coyoteTimer = 0.11;
      }
      if (p.action !== 'attack' && p.action !== 'dodge' && p.action !== 'parry' && p.action !== 'hit') {
        p.action = p.vy < 0 ? 'jump' : 'fall';
      }
    }
  }

  private moveAndCollidePlayer(dt: number, dropThroughPlatforms: boolean): void {
    const p = this.world.player;
    const prevY = p.y;
    p.x += p.vx * dt;
    p.y += p.vy * dt;

    p.x = Math.max(36, Math.min(this.world.arenaWidth - 36, p.x));
    p.grounded = false;

    // One-way elevated platforms
    if (!dropThroughPlatforms && p.vy >= 0) {
      for (const plat of this.world.platforms) {
        if (
          p.x + p.width * 0.3 >= plat.x &&
          p.x - p.width * 0.3 <= plat.x + plat.w &&
          prevY <= plat.y + 8 &&
          p.y >= plat.y
        ) {
          p.y = plat.y;
          p.vy = 0;
          p.grounded = true;
          break;
        }
      }
    }

    // Main stone floor
    if (p.y >= this.world.floorY) {
      p.y = this.world.floorY;
      p.vy = 0;
      p.grounded = true;
    }
  }

  // === INPUT ACTIONS ===
  private handleActionPress(action: InputAction): void {
    const p = this.world.player;
    if (p.action === 'dead') return;

    if (action === 'switchWeapon') {
      const idx = WEAPON_ORDER.indexOf(p.weapon);
      const next = WEAPON_ORDER[(idx + 1) % WEAPON_ORDER.length];
      this.equipWeaponInRun(next);
      return;
    }

    if (action === 'lockOn') {
      this.toggleLockOn();
      return;
    }

    if (action === 'eclipseTrigger') {
      this.performEclipseTrigger();
      return;
    }

    if (action === 'jump') {
      p.jumpBufferTimer = 0.14;
      return;
    }

    if (action === 'dodge') {
      if (p.action === 'attack' || p.action === 'counter') {
        p.bufferedDodge = true;
      } else {
        this.performDodge();
      }
      return;
    }

    if (action === 'parry') {
      if (p.action === 'attack' || p.action === 'counter') {
        p.bufferedParry = true;
      } else {
        this.performParry();
      }
      return;
    }

    if (action === 'special') {
      if (p.action === 'attack' || p.action === 'counter') {
        p.bufferedSpecial = true;
      } else {
        this.performSpecial();
      }
      return;
    }

    const wDef = WEAPONS[p.weapon];

    // Counterattack right after Perfect Parry!
    if ((action === 'light' || action === 'heavy') && p.counterWindow > 0) {
      p.counterWindow = 0;
      this.startAttackMove(wDef.moves[wDef.counterMove], true);
      return;
    }

    if (p.action === 'attack' && p.currentMove) {
      if (action === 'light') p.bufferedLight = true;
      if (action === 'heavy') p.bufferedHeavy = true;
      return;
    }

    if (p.action === 'hit') {
      if (action === 'light') p.bufferedLight = true;
      if (action === 'heavy') p.bufferedHeavy = true;
      return;
    }

    // Dash attack if currently dodging!
    if (p.action === 'dodge') {
      this.startAttackMove(wDef.moves[wDef.dashAttack]);
      return;
    }

    // Start fresh ground or aerial attack (with Up+Heavy Launcher & Air Down+Attack Dive Slam shortcuts!)
    const moveY = this.getMoveY();
    const holdingUp = this.keysHeld.has('KeyW') || this.keysHeld.has('ArrowUp') || moveY < -0.55;
    const holdingDown = this.keysHeld.has('KeyS') || this.keysHeld.has('ArrowDown') || moveY > 0.55;

    let moveKey: string;
    if (!p.grounded) {
      moveKey = holdingDown || action === 'heavy' ? wDef.airHeavyStart : wDef.airLightStart;
    } else if (action === 'heavy' && holdingUp) {
      moveKey = wDef.launcherMove;
    } else {
      moveKey = action === 'light' ? wDef.groundLightStart : wDef.groundHeavyStart;
    }
    this.startAttackMove(wDef.moves[moveKey]);
  }

  private executeJump(isGroundJump: boolean): void {
    const p = this.world.player;
    p.jumpBufferTimer = 0;
    p.coyoteTimer = 0;
    p.grounded = false;
    p.airHangTimer = 0;
    p.vy = isGroundJump ? -680 : -620;
    p.jumpsRemaining = isGroundJump ? 1 : 0;
    p.squashX = 0.8;
    p.squashY = 1.24;
    if (p.action === 'attack') {
      p.currentMove = null;
    }
    p.action = 'jump';
    p.actionTimer = 0;
    this.spawnDustBurst(p.x, p.y, 5);
    soundEngine.playSwing(p.weapon, false);
  }

  private executeEnemyStep(target: EnemyEntity): void {
    const p = this.world.player;
    p.jumpBufferTimer = 0;
    p.grounded = false;
    p.vy = -660;
    p.jumpsRemaining = 1; // Refreshes double jump for endless air rave!
    p.enemyStepCooldown = 0.28;
    p.airHangTimer = 0.16;
    p.currentMove = null;
    p.bufferedLight = false;
    p.bufferedHeavy = false;
    p.action = 'jump';
    p.actionTimer = 0;
    p.squashX = 0.78;
    p.squashY = 1.26;

    if (!target.def.isBoss && !target.grounded) {
      target.vy = Math.max(target.vy, 110);
    }
    target.poise = Math.max(1, target.poise - 10);
    target.hitFlash = 0.05;

    this.spawnRing(p.x, p.y - 6, '#38bdf8', 46);
    this.spawnSparkBurst(p.x, p.y - 6, '#fb7185', 10);
    this.spawnFloatingNumber(p.x, p.y - 88, 'ENEMY STEP!', '#38bdf8', 1.05);
    this.boostStyle(18, 'enemy_step_' + target.id);
    soundEngine.playDodge(true);
  }

  private performDodge(): void {
    const p = this.world.player;
    if (p.dodgeCooldown > 0 || p.action === 'dodge' || p.action === 'hit') return;
    const relicMult = this.world.activeRelics.includes('shattered_hourglass') ? 0.7 : 1.0;
    const cdMult = relicMult * (1 - this.getSkillLevel('skill_reflex') * 0.07);
    const velRune = this.world.equippedRunes.includes('rune_velocity');

    const moveDir = this.getMoveX();
    if (Math.abs(moveDir) > 0.15) {
      p.facing = moveDir > 0 ? 1 : -1;
    }

    p.currentMove = null;
    p.action = 'dodge';
    p.actionTimer = 0;
    p.dodgeCooldown = 0.42 * cdMult;
    p.dodgeIframes = velRune ? 0.28 : 0.22;
    p.perfectDodgeWindow = (velRune ? 0.19 : 0.14) + this.getSkillLevel('skill_reflex') * 0.015;
    p.perfectDodgeTriggered = false;
    p.vx = p.facing * (velRune ? 660 : 590);
    p.vy = Math.min(0, p.vy * 0.2);
    p.squashX = 1.25;
    p.squashY = 0.82;
    this.spawnDustBurst(p.x, p.y, 5);
    soundEngine.playDodge(false);
  }

  private performParry(): void {
    const p = this.world.player;
    if (p.parryCooldown > 0 || p.action === 'parry' || p.action === 'hit') return;
    const relicMult = this.world.activeRelics.includes('shattered_hourglass') ? 0.7 : 1.0;
    const cdMult = relicMult * (1 - this.getSkillLevel('skill_reflex') * 0.07);

    p.currentMove = null;
    p.action = 'parry';
    p.actionTimer = 0;
    p.parryWindow = 0.32;
    p.parryCooldown = 0.55 * cdMult;
    p.squashX = 0.9;
    p.squashY = 1.08;
    soundEngine.playSwing('sword', false);
  }

  private toggleLockOn(): void {
    if (this.world.lockedTargetId !== null) {
      this.world.lockedTargetId = null;
      soundEngine.playUiClick(false);
    } else {
      const target = this.findNearestEnemy();
      if (target) {
        this.world.lockedTargetId = target.id;
        soundEngine.playUiClick(true);
      }
    }
    this.emitHud();
  }

  private findNearestEnemy(): EnemyEntity | null {
    const p = this.world.player;
    let best: EnemyEntity | null = null;
    let bestDist = Infinity;
    for (const e of this.world.enemies) {
      if (e.aiState === 'dead') continue;
      const d = Math.abs(e.x - p.x);
      if (d < bestDist) {
        bestDist = d;
        best = e;
      }
    }
    return best;
  }

  private performEclipseTrigger(): void {
    const p = this.world.player;
    if (p.eclipseTriggerTimer > 0 || p.eclipseTriggerCooldown > 0) return;
    if (p.energy < 50) {
      this.spawnFloatingNumber(p.x, p.y - 98, 'NEED 50 ENERGY', '#fb7185', 0.9);
      return;
    }
    p.energy -= 50;
    p.eclipseTriggerTimer = this.getSkillLevel('skill_awakening') > 0 ? 10.5 : 7.5;
    p.eclipseTriggerCooldown = 12.0;
    this.world.shakeTimer = 0.25;
    this.world.shakeIntensity = 8 * (this.saveData.settings.screenShakeScale ?? 1);
    this.world.slowMoTimer = 0.2;
    this.world.targetZoom = 1.08;
    this.spawnLightBloom(p.x, p.y - 46, '#e11d48', 180, 0.75, 0.4);
    this.spawnRing(p.x, p.y - 46, '#e11d48', 110);
    this.spawnSparkBurst(p.x, p.y - 46, '#fb7185', 22);
    this.spawnFloatingNumber(p.x, p.y - 108, 'ECLIPSE AWAKENING', '#fb7185', 1.25);
    soundEngine.playStagger();
    this.boostStyle(32, 'eclipse_trigger');
    this.emitHud();
  }

  private performSpecial(): void {
    const p = this.world.player;
    const wDef = WEAPONS[p.weapon];
    const special = wDef.moves[wDef.specialMove];
    if (p.specialCooldown > 0 || p.energy < special.energyCost) {
      this.spawnFloatingNumber(p.x, p.y - 96, 'LOW ENERGY', '#94a3b8', 0.85);
      return;
    }
    const relicMult = this.world.activeRelics.includes('shattered_hourglass') ? 0.7 : 1.0;
    const cdMult = relicMult * (1 - this.getSkillLevel('skill_reflex') * 0.07);
    p.energy -= special.energyCost;
    p.specialCooldown = 2.4 * cdMult;
    this.startAttackMove(special);
    this.spawnAfterimage(p, special.slashColor);
  }

  private startAttackMove(move: AttackMoveDef, isCounter = false): void {
    const p = this.world.player;
    const moveDir = this.getMoveX();
    if (Math.abs(moveDir) > 0.2) {
      p.facing = moveDir > 0 ? 1 : -1;
    } else if (this.world.lockedTargetId !== null) {
      const target = this.world.enemies.find(
        (e) => e.id === this.world.lockedTargetId && e.aiState !== 'dead'
      );
      if (target && Math.abs(target.x - p.x) > 8) {
        p.facing = target.x >= p.x ? 1 : -1;
      }
    }
    p.action = isCounter ? 'counter' : 'attack';
    p.actionTimer = 0;
    p.currentMove = move;
    p.moveElapsed = 0;
    p.moveHitTriggersDone = 0;
    p.moveHitEnemyIds.clear();
    p.bufferedLight = false;
    p.bufferedHeavy = false;

    let lungeX = move.lungeX;
    // DMC5 Stinger / Streak gap-closer when Dash Attacking toward a distant locked target!
    if (move.category === 'dash' && this.world.lockedTargetId !== null) {
      const target = this.world.enemies.find(
        (e) => e.id === this.world.lockedTargetId && e.aiState !== 'dead'
      );
      if (target) {
        const distToTarget = Math.abs(target.x - p.x);
        if (distToTarget > 90 && distToTarget < 380) {
          lungeX = Math.max(lungeX, Math.min(760, distToTarget * 2.6));
          this.spawnAfterimage(p, move.slashColor);
        }
      }
    }

    p.vx = p.facing * lungeX;
    if (move.lungeY !== 0) {
      p.vy = move.lungeY;
      p.grounded = false;
    } else if (!p.grounded && (move.category === 'air_light' || move.category === 'air_heavy')) {
      p.vy = Math.min(p.vy, 55);
      p.airHangTimer = Math.max(p.airHangTimer, 0.22);
    }
    p.squashX = 1.15;
    p.squashY = 0.88;

    soundEngine.playSwing(move.weapon, move.category === 'heavy' || move.category === 'special');

    const weaponDef = WEAPONS[move.weapon];
    const wRank = this.getWeaponLevel(move.weapon);
    const arcScale = 1 + (wRank - 1) * 0.09 + this.getSkillLevel('skill_reach') * 0.06;

    // Spawn Dual-Tone Weapon Slash Arc Visual (scales up with weapon rank!)
    this.world.slashes.push({
      x: p.x + p.facing * (move.hitboxOffsetX * 0.55),
      y: p.y + move.hitboxOffsetY,
      facing: p.facing,
      weapon: move.weapon,
      style: move.slashStyle,
      color: move.slashColor,
      secondaryColor: weaponDef.secondaryColor,
      isFinisher: move.isFinisher,
      radius: Math.max(46, move.hitboxW * 0.52 * arcScale),
      life: move.isFinisher ? 0.24 : 0.18,
      maxLife: move.isFinisher ? 0.24 : 0.18,
    });

    // High-speed mirage afterimages on flurries, dashes, and void severs
    if (move.slashStyle === 'flurry' || move.slashStyle === 'void_sever' || move.category === 'dash') {
      this.spawnAfterimage(p, move.slashColor);
    }

    // Weapon Ability 1 (Sword): Crimson Drive Piercing Wave + Eclipse Sever Delayed Void Cuts
    if (move.spawnWave) {
      const waveDmg = Math.round(weaponDef.baseDamage * (move.category === 'special' ? 1.55 : 1.15));
      this.world.projectiles.push({
        id: this.nextEntityId++,
        x: p.x + p.facing * 44,
        y: p.y - 48,
        vx: p.facing * 640,
        vy: 0,
        radius: move.category === 'special' ? 28 : 22,
        damage: waveDmg,
        parryable: false,
        fromPlayer: true,
        color: weaponDef.accentColor,
        kind: 'wave',
        life: 0.95,
        piercing: true,
        hitEnemyIds: [],
      });
    }

    if (move.id === 'sword_special') {
      for (let i = 0; i < 3; i++) {
        this.world.delayedVoidCuts.push({
          x: Math.max(60, Math.min(this.world.arenaWidth - 60, p.x + p.facing * (70 + i * 75))),
          y: p.y - 48,
          facing: p.facing,
          color: weaponDef.accentColor,
          secondaryColor: weaponDef.secondaryColor,
          delay: 0.22 + i * 0.12,
          damage: Math.round(weaponDef.baseDamage * 0.85),
        });
      }
    }

    // Weapon Ability 2 (Scythe): Abyssal Vacuum Maelstrom pulls nearby enemies inward
    if (move.vortexPullRadius) {
      this.spawnRing(p.x, p.y - 48, weaponDef.secondaryColor, move.vortexPullRadius * 0.55);
      for (const e of this.world.enemies) {
        if (e.aiState === 'dead' || e.def.isBoss) continue;
        const dist = Math.abs(e.x - p.x);
        if (dist <= move.vortexPullRadius && dist > 28) {
          e.vx = Math.sign(p.x - e.x) * 340;
          if (e.grounded) {
            e.vy = -120;
            e.grounded = false;
          }
        }
      }
    }

    // Weapon Ability 3 (Dual Blades): Phantom Frost Needles barrage
    if (move.spawnNeedles && move.spawnNeedles > 0) {
      const target =
        this.world.lockedTargetId !== null
          ? this.world.enemies.find((e) => e.id === this.world.lockedTargetId && e.aiState !== 'dead')
          : this.findNearestEnemy();
      const baseAngle =
        target && Math.sign(target.x - p.x || p.facing) === p.facing
          ? Math.atan2(target.y - target.def.height * 0.5 - (p.y - 48), target.x - p.x)
          : p.facing === 1
            ? 0
            : Math.PI;
      const count = move.spawnNeedles;
      for (let n = 0; n < count; n++) {
        const spread = count === 1 ? 0 : (n - (count - 1) * 0.5) * 0.11;
        const a = baseAngle + spread;
        const spd = 760 + n * 35;
        this.world.projectiles.push({
          id: this.nextEntityId++,
          x: p.x + p.facing * 26,
          y: p.y - 48 + (n % 2 === 0 ? -6 : 6),
          vx: Math.cos(a) * spd,
          vy: Math.sin(a) * spd,
          radius: 11,
          damage: Math.round(weaponDef.baseDamage * 0.62 * (1 + (wRank - 1) * 0.08)),
          parryable: false,
          fromPlayer: true,
          color: n % 2 === 0 ? weaponDef.accentColor : weaponDef.secondaryColor,
          kind: 'needle',
          life: 0.72,
        });
      }
    }

    // Weapon Ability 4 (Twin Pistols): Nocturne & Ivory bullet volleys + Rainstorm downward spiral!
    if (move.spawnsBullet && move.bulletCount && move.bulletCount > 0) {
      const target =
        this.world.lockedTargetId !== null
          ? this.world.enemies.find((e) => e.id === this.world.lockedTargetId && e.aiState !== 'dead')
          : this.findNearestEnemy();
      const gunnerMult = 1 + this.getSkillLevel('skill_gunner') * 0.14 + (wRank - 1) * 0.1;
      const bulletDmg = Math.max(
        3,
        Math.round((weaponDef.baseDamage * move.damageMult * gunnerMult) / Math.max(1, move.bulletCount * 0.75))
      );
      const isRainstorm = move.id === 'pistols_air_h';
      const isSpecial = move.category === 'special';
      const count = move.bulletCount;

      if (isRainstorm) {
        for (let b = 0; b < count; b++) {
          const fanAngle = Math.PI * 0.5 + (b - (count - 1) * 0.5) * 0.22;
          const spd = 880 + (b % 2) * 90;
          this.world.projectiles.push({
            id: this.nextEntityId++,
            x: p.x + (b - (count - 1) * 0.5) * 8,
            y: p.y - 26,
            vx: Math.cos(fanAngle) * spd,
            vy: Math.sin(fanAngle) * spd,
            radius: 7.5,
            damage: bulletDmg,
            parryable: false,
            fromPlayer: true,
            color: b % 2 === 0 ? '#f8fafc' : '#fbbf24',
            kind: 'bullet',
            life: 0.62,
          });
        }
      } else {
        const baseAngle =
          target && Math.sign(target.x - p.x || p.facing) === p.facing
            ? Math.atan2(target.y - target.def.height * 0.52 - (p.y - 48), target.x - p.x)
            : p.facing === 1
              ? 0
              : Math.PI;
        for (let b = 0; b < count; b++) {
          const spreadAngle = count === 1 ? 0 : (b - (count - 1) * 0.5) * (move.bulletSpread ?? 0.08);
          const a = baseAngle + spreadAngle;
          const spd = isSpecial ? 1120 : 960;
          this.world.projectiles.push({
            id: this.nextEntityId++,
            x: p.x + p.facing * 26,
            y: p.y - 48 + (b % 2 === 0 ? -5 : 4),
            vx: Math.cos(a) * spd,
            vy: Math.sin(a) * spd,
            radius: isSpecial ? 9.5 : 7,
            damage: bulletDmg,
            parryable: false,
            fromPlayer: true,
            color: b % 2 === 0 ? '#f8fafc' : '#f59e0b',
            kind: 'bullet',
            life: 0.78,
            piercing: isSpecial,
            hitEnemyIds: isSpecial ? [] : undefined,
          });
        }
      }
      this.spawnLightBloom(p.x + p.facing * 28, p.y - 48, '#fbbf24', 95, 0.55, 0.14);
    }
  }

  private evaluatePlayerAttackHits(move: AttackMoveDef): void {
    const p = this.world.player;
    const wDef = WEAPONS[move.weapon];
    const wRank = this.getWeaponLevel(move.weapon);
    const hasSeverance = this.world.equippedRunes.includes('rune_severance');
    const reachMult =
      (hasSeverance ? 1.18 : 1.0) + (wRank - 1) * 0.08 + this.getSkillLevel('skill_reach') * 0.06;

    const hx = p.x + p.facing * move.hitboxOffsetX - (move.hitboxW * reachMult) * 0.5;
    const hy = p.y + move.hitboxOffsetY - (move.hitboxH * reachMult) * 0.5;
    const hw = move.hitboxW * reachMult;
    const hh = move.hitboxH * reachMult;

    let hitSomething = false;

    // Damage breakable cursed obsidian pillars for HP & Shards!
    for (const obs of this.world.obstacles) {
      if (obs.destroyed || obs.type !== 'cursed_pillar') continue;
      const ox = obs.x - obs.width * 0.5;
      const oy = obs.y - obs.height;
      if (hx < ox + obs.width && hx + hw > ox && hy < oy + obs.height && hy + hh > oy) {
        obs.hp -= Math.round(wDef.baseDamage * move.damageMult);
        obs.hitFlash = 0.09;
        hitSomething = true;
        this.spawnSparkBurst(obs.x, obs.y - obs.height * 0.5, '#cbd5e1', 7);
        if (obs.hp <= 0) {
          this.destroyPillarObstacle(obs);
        }
      }
    }

    // Also allow player attacks to reflect/destroy parryable enemy projectiles on swing!
    for (const proj of this.world.projectiles) {
      if (proj.fromPlayer) continue;
      if (
        proj.x + proj.radius >= hx &&
        proj.x - proj.radius <= hx + hw &&
        proj.y + proj.radius >= hy &&
        proj.y - proj.radius <= hy + hh
      ) {
        proj.fromPlayer = true;
        proj.vx = p.facing * 560;
        proj.vy = 0;
        proj.color = '#fde047';
        proj.damage *= 2;
        this.spawnSparkBurst(proj.x, proj.y, '#fde047', 8);
      }
    }

    for (const e of this.world.enemies) {
      if (e.aiState === 'dead' || p.moveHitEnemyIds.has(e.id)) continue;

      const ex = e.x - e.def.width * 0.5;
      const ey = e.y - e.def.height;
      if (hx < ex + e.def.width && hx + hw > ex && hy < ey + e.def.height && hy + hh > ey) {
        p.moveHitEnemyIds.add(e.id);
        hitSomething = true;

        // Check Bastion Warden Front Shield block (Light ground hits bounce; Heavy/Launcher/Special/Aerial Slam crush guard!)
        const hittingFromFront = Math.sign(p.x - e.x) === e.facing;
        const shielded =
          (e.isGuarding || e.def.hasFrontShield) &&
          e.aiState !== 'staggered' &&
          hittingFromFront &&
          move.category === 'light';

        if (shielded) {
          e.vx = -hittingFromFront * 70;
          this.spawnSparkBurst(e.x + e.facing * 24, e.y - 48, '#94a3b8', 7);
          this.spawnFloatingNumber(e.x, e.y - e.def.height - 10, 'BLOCKED', '#94a3b8', 0.9);
          soundEngine.playParry(false);
          continue;
        }

        if (e.isGuarding && e.def.hasFrontShield && hittingFromFront && move.category !== 'light') {
          e.isGuarding = false;
          e.poise -= 26;
          this.spawnSparkBurst(e.x + e.facing * 24, e.y - 52, '#facc15', 14);
          this.spawnFloatingNumber(e.x, e.y - e.def.height - 18, 'GUARD CRUSH!', '#facc15', 1.15);
        }

        // Compute Damage with weapon rank, skill tree, runes, relics, Oath modifier, Eclipse Trigger, Royal Release
        let royalBonusStacks = 0;
        if ((move.category === 'counter' || move.category === 'special') && p.royalCharge > 0) {
          royalBonusStacks = p.royalCharge;
        }

        let dmg = wDef.baseDamage * move.damageMult;
        const milestoneBonus = [0, 0.05, 0.1, 0.16, 0.24][getWeaponMilestoneTier(wRank)] ?? 0;
        dmg *= 1 + (wRank - 1) * 0.14 + milestoneBonus;
        dmg *= 1 + this.getSkillLevel('skill_core') * 0.05 + this.getSkillLevel('skill_edge') * 0.1;
        if (move.weapon === 'twin_pistols') {
          dmg *= 1 + this.getSkillLevel('skill_gunner') * 0.12;
        }
        if (this.getSkillLevel('skill_elemental') > 0) {
          dmg *= 1 + this.getSkillLevel('skill_elemental') * 0.06;
        }
        if (this.world.oath === 'glass_duelist') dmg *= 1.25;
        if (p.eclipseTriggerTimer > 0) dmg *= 1.35;
        if (royalBonusStacks > 0) dmg *= 1 + royalBonusStacks * 0.4;
        if (hasSeverance) dmg *= 1.12;
        if (
          this.world.equippedRunes.includes('rune_bloodfire') &&
          (move.isFinisher || move.category === 'special')
        ) {
          dmg *= 1.25;
        }
        if (
          this.getSkillLevel('skill_execution') > 0 &&
          (move.isFinisher || move.category === 'special')
        ) {
          dmg *= 1.25;
        }
        if (
          move.category === 'counter' &&
          this.world.equippedRunes.includes('rune_riposte')
        ) {
          dmg *= 1.4;
        }
        if (
          this.world.activeRelics.includes('blood_pendulum') &&
          (move.category === 'air_light' || move.category === 'air_heavy')
        ) {
          dmg *= 1.45;
        }
        if (
          this.world.activeRelics.includes('storm_sigil') &&
          (move.category === 'heavy' || move.isFinisher)
        ) {
          dmg *= 1.28;
        }
        if (e.aiState === 'staggered') {
          let stagMult = this.world.activeRelics.includes('executioners_seal') ? 1.5 : 1.35;
          if (this.getSkillLevel('skill_execution') > 0) stagMult += 0.35;
          dmg *= stagMult;
        }

        let isCrit = false;
        const critChance =
          (this.world.activeRelics.includes('ashen_crown') ? 0.2 : 0) +
          this.getSkillLevel('skill_frenzy') * 0.08;
        if (critChance > 0 && Math.random() < critChance) {
          dmg *= 1.6;
          isCrit = true;
        }

        const finalDmg = Math.max(1, Math.round(dmg / Math.max(1, move.hitCount)));
        e.hp -= finalDmg;
        e.hitFlash = 0.09;
        e.squashX = 0.84;
        e.squashY = 1.18;

        // Poise / Stagger calculation
        let poiseDmg = (move.staggerDamage + royalBonusStacks * 28) / Math.max(1, move.hitCount);
        poiseDmg *= 1 + (wRank - 1) * 0.1 + this.getSkillLevel('skill_poise') * 0.14;
        if (this.world.equippedRunes.includes('rune_stagger')) poiseDmg *= 1.3;
        if (this.world.activeRelics.includes('executioners_seal')) poiseDmg *= 1.25;

        if (e.aiState !== 'staggered') {
          e.poise -= poiseDmg;
          if (e.poise <= 0) {
            e.aiState = 'staggered';
            e.isGuarding = false;
            e.stateTimer = e.def.isBoss ? 2.2 : 1.8;
            e.activePattern = null;
            e.poise = e.maxPoise;
            this.spawnRing(e.x, e.y - e.def.height * 0.5, '#fde047', 65);
            this.spawnFloatingNumber(e.x, e.y - e.def.height - 24, 'STAGGER!', '#fde047', 1.25);
            soundEngine.playStagger();
          }
        }

        // Knockback, Pull, Air Juggling & Ground Bounce (DMC5 physics!)
        const kbMult = e.def.isBoss ? 0.22 : 1.0;
        if (move.pullTowardPlayer) {
          const dirToPlayer = Math.sign(p.x - e.x);
          e.vx = dirToPlayer * move.pullTowardPlayer * kbMult;
        } else {
          e.vx = p.facing * move.knockbackX * kbMult;
        }

        if (!e.def.isBoss) {
          if (move.slashStyle === 'dive_slam' && !e.grounded) {
            e.vy = 760;
            e.airHangTimer = 0;
            e.groundBounceArmed = true;
          } else if (move.knockbackY < -140) {
            // Launcher!
            e.vy = move.knockbackY * 0.88;
            e.grounded = false;
            e.airHangTimer = 0.36;
            e.tumbleAngle = -p.facing * 0.28;
            if (
              move.id === wDef.launcherMove &&
              (this.keysHeld.has('KeyW') || this.keysHeld.has('ArrowUp') || this.getMoveY() < -0.5)
            ) {
              // DMC5 High Time Follow-Up Leap!
              p.vy = -610;
              p.grounded = false;
              p.airHangTimer = 0.28;
              p.jumpsRemaining = 1;
            }
          } else if (!e.grounded) {
            // Air Rave Juggle Hang!
            e.vy = Math.min(e.vy, -135);
            e.airHangTimer = 0.3;
            e.tumbleAngle = (Math.random() > 0.5 ? 1 : -1) * 0.25;
            p.airHangTimer = Math.max(p.airHangTimer, 0.26);
          } else if (move.knockbackY !== 0) {
            e.vy = move.knockbackY * 0.7;
            e.grounded = false;
          }
        }

        if (!e.def.isBoss && e.aiState !== 'staggered' && e.aiState !== 'windup') {
          e.aiState = 'hit';
          e.stateTimer = e.grounded ? 0.25 : 0.42;
        }

        // Energy & Style & Weapon Lifesteal / Skill Tree Siphon
        const energyMult = this.world.equippedRunes.includes('rune_voidflow') ? 1.35 : 1.0;
        p.energy = Math.min(p.maxEnergy, p.energy + (move.energyGain / move.hitCount) * energyMult);
        const siphonHeal =
          (move.lifestealPerHit || 0) +
          (move.isFinisher || move.category === 'counter' ? this.getSkillLevel('skill_siphon') * 2 : 0);
        if (siphonHeal > 0 && p.hp < p.maxHp) {
          p.hp = Math.min(p.maxHp, p.hp + siphonHeal);
          this.spawnSparkBurst(p.x, p.y - 48, wDef.secondaryColor, 4);
          this.spawnFloatingNumber(p.x, p.y - 96, `+${siphonHeal}`, wDef.secondaryColor, 0.85);
        }
        this.world.comboCount += 1;
        this.world.comboResetTimer = 4.4;
        this.world.lastMoveName = royalBonusStacks > 0 ? `ROYAL ${move.name.toUpperCase()}` : move.name;
        this.boostStyle(22 + (move.isFinisher ? 20 : 0) + royalBonusStacks * 18, move.id);

        if (royalBonusStacks > 0) {
          this.spawnRing(e.x, e.y - e.def.height * 0.5, '#fde047', 105);
          this.spawnFloatingNumber(p.x, p.y - 118, 'ROYAL RELEASE!', '#fde047', 1.35);
        }

        // VFX & Floating Damage
        this.spawnSparkBurst(
          e.x,
          e.y - e.def.height * 0.55,
          isCrit || royalBonusStacks > 0 ? '#fde047' : move.slashColor,
          move.isFinisher || royalBonusStacks > 0 ? 16 : 8
        );
        this.spawnFloatingNumber(
          e.x + (Math.random() * 24 - 12),
          e.y - e.def.height * 0.85,
          isCrit || royalBonusStacks > 0 ? `${finalDmg}!` : `${finalDmg}`,
          isCrit || royalBonusStacks > 0
            ? '#fde047'
            : move.category === 'heavy' || move.isFinisher
              ? '#fb7185'
              : '#f8fafc',
          isCrit || move.isFinisher || royalBonusStacks > 0 ? 1.28 : 1.0
        );

        // Phase 2 Boss Transition
        if (e.def.isBoss && e.phase === 1 && e.hp > 0 && e.hp <= e.maxHp * 0.55) {
          e.phase = 2;
          this.world.bannerText = `${e.def.name} — ECLIPSE PHASE II`;
          this.world.bannerTimer = 2.4;
          this.world.shakeTimer = 0.35;
          this.world.shakeIntensity = 9;
          this.spawnRing(e.x, e.y - e.def.height * 0.5, e.def.accentColor, 125);
          this.spawnLightBloom(e.x, e.y - e.def.height * 0.5, e.def.accentColor, 220, 0.85, 0.35);
          soundEngine.playStagger();
          if (this.world.enemies.filter((other) => other.aiState !== 'dead').length < 3) {
            const escort: EnemyArchetypeId =
              e.def.id === 'boss_necromancer' || e.def.id === 'boss_eclipse_seraph'
                ? 'nightmare_bat_swarm'
                : 'blood_hound';
            const escortX = Math.max(100, Math.min(this.world.arenaWidth - 100, e.x - e.facing * 150));
            this.spawnEnemy(escort, escortX, escort === 'nightmare_bat_swarm' ? FLOOR_Y - 160 : FLOOR_Y);
            this.spawnRing(escortX, FLOOR_Y - 80, e.def.accentColor, 64);
          }
        }

        // Kill check
        if (e.hp <= 0) {
          this.handleEnemyDeath(e);
        }
      }
    }

    if (hitSomething) {
      if ((move.category === 'counter' || move.category === 'special') && p.royalCharge > 0) {
        p.royalCharge = 0;
        this.world.targetZoom = 1.09;
        this.world.hitstopTimer = 0.085;
      } else {
        this.world.hitstopTimer = Math.max(this.world.hitstopTimer, move.hitstop);
      }
      this.world.shakeTimer = Math.max(this.world.shakeTimer, 0.14);
      this.world.shakeIntensity = Math.max(
        this.world.shakeIntensity,
        move.shake * (this.saveData.settings.screenShakeScale ?? 1)
      );
      if (move.isFinisher || move.category === 'special') {
        this.world.targetZoom = Math.max(this.world.targetZoom, 1.055);
        this.spawnLightBloom(
          p.x + p.facing * move.hitboxOffsetX * 0.7,
          p.y + move.hitboxOffsetY,
          move.slashColor,
          145,
          0.65,
          0.24
        );
      } else {
        this.spawnLightBloom(
          p.x + p.facing * move.hitboxOffsetX * 0.65,
          p.y + move.hitboxOffsetY,
          move.slashColor,
          85,
          0.42,
          0.16
        );
      }
      soundEngine.playHit(move.category === 'heavy' || !!move.isFinisher, false);
      if (move.category === 'heavy' || move.isFinisher || move.category === 'special' || move.category === 'counter') {
        this.triggerRumble(0.45, 0.25, 110);
      } else {
        this.triggerRumble(0.15, 0.1, 55);
      }
    }
  }

  private destroyPillarObstacle(obs: StageObstacleEntity): void {
    obs.destroyed = true;
    obs.hp = 0;
    this.spawnRing(obs.x, obs.y - 42, '#fb7185', 62);
    this.spawnSparkBurst(obs.x, obs.y - 42, '#fbbf24', 18);
    this.spawnDustBurst(obs.x, obs.y, 10);
    const p = this.world.player;
    const healAmt = 18;
    const bonusShards = Math.round(12 * (1 + this.getSkillLevel('skill_greed') * 0.2));
    p.hp = Math.min(p.maxHp, p.hp + healAmt);
    this.world.runShards += bonusShards;
    this.callbacks.onSaveProgress(bonusShards, 0, this.bestRankInRun);
    this.spawnFloatingNumber(obs.x, obs.y - 78, `+${healAmt} HP · +${bonusShards} SHARDS`, '#4ade80', 1.05);
    soundEngine.playStagger();
  }

  private updateObstacles(dt: number): void {
    const p = this.world.player;
    const px = p.x - p.width * 0.45;
    const pw = p.width * 0.9;
    const py = p.y - p.height;

    for (const obs of this.world.obstacles) {
      if (obs.destroyed) continue;
      obs.hitFlash = Math.max(0, obs.hitFlash - dt);
      obs.timer += dt;

      if (obs.type === 'swinging_pendulum') {
        obs.angle = Math.sin(this.world.runTimeSec * 1.9 + obs.phaseOffset) * 1.05;
        const bobX = obs.x + Math.sin(obs.angle) * 265;
        const bobY = obs.y + Math.cos(obs.angle) * 265;
        // Damage player if sweeping blade hits player torso (respects dodge/invuln/parry)
        if (
          p.action !== 'dead' &&
          p.dodgeIframes <= 0 &&
          p.invulnTimer <= 0 &&
          Math.abs(p.x - bobX) < 38 &&
          p.y - p.height * 0.5 < bobY + 32 &&
          p.y > bobY - 32
        ) {
          this.resolveIncomingHitOnPlayer(16, true, null);
        }
      } else if (obs.type === 'blood_vent') {
        const cycle = obs.timer % 4.4;
        obs.activeHazard = cycle >= 3.2 && cycle <= 4.1;
        if (
          obs.activeHazard &&
          p.action !== 'dead' &&
          p.dodgeIframes <= 0 &&
          p.invulnTimer <= 0 &&
          p.x > obs.x - obs.width * 0.4 &&
          p.x < obs.x + obs.width * 0.4 &&
          p.y > obs.y - obs.height
        ) {
          p.vy = -420;
          p.grounded = false;
          this.resolveIncomingHitOnPlayer(14, false, null);
        }
      } else if (obs.type === 'crimson_spikes') {
        if (
          p.action !== 'dead' &&
          p.dodgeIframes <= 0 &&
          p.invulnTimer <= 0 &&
          p.x + p.width * 0.3 > obs.x - obs.width * 0.45 &&
          p.x - p.width * 0.3 < obs.x + obs.width * 0.45 &&
          p.y >= obs.y - 14
        ) {
          p.vy = -380;
          p.grounded = false;
          this.resolveIncomingHitOnPlayer(12, false, null);
        }
        // Knocked enemies also suffer spike damage!
        for (const e of this.world.enemies) {
          if (e.aiState === 'dead' || e.def.isBoss || e.def.flying) continue;
          if (
            e.hitFlash <= 0 &&
            e.x > obs.x - obs.width * 0.45 &&
            e.x < obs.x + obs.width * 0.45 &&
            e.y >= obs.y - 10
          ) {
            e.hp -= 12;
            e.vy = -290;
            e.grounded = false;
            e.hitFlash = 0.25;
            this.spawnSparkBurst(e.x, obs.y - 12, '#e11d48', 6);
            this.spawnFloatingNumber(e.x, e.y - e.def.height, '12 SPIKES', '#fb7185', 0.95);
            if (e.hp <= 0) this.handleEnemyDeath(e);
          }
        }
      } else if (obs.type === 'cursed_pillar') {
        // Gentle body separation from unbroken pillar so it feels physical yet navigable
        if (
          px + pw > obs.x - obs.width * 0.42 &&
          px < obs.x + obs.width * 0.42 &&
          py + p.height > obs.y - obs.height + 10
        ) {
          // Allow jumping over freely; gently nudge horizontal walk if blocked low
          if (p.y > obs.y - obs.height + 24 && Math.abs(p.vx) > 0 && p.action !== 'dodge') {
            p.x = p.x < obs.x ? obs.x - obs.width * 0.42 - pw * 0.5 : obs.x + obs.width * 0.42 + pw * 0.5;
          }
        }
      }
    }
  }

  private handleEnemyDeath(e: EnemyEntity): void {
    e.aiState = 'dead';
    e.hp = 0;
    e.deathAlpha = 1;
    this.world.kills += 1;

    const shardMult =
      (1 + this.getSkillLevel('skill_greed') * 0.2) *
      (this.world.oath === 'blood_moon' ? 1.4 : this.world.oath === 'glass_duelist' ? 1.8 : 1.0) *
      (this.world.roadTier === 'nightmare' ? 2.0 : 1.0);
    const gainedShards = Math.round(e.def.shardReward * shardMult);
    this.world.runShards += gainedShards;

    // Spawn Bloodsteel Ore & Eclipse Core forging material drops!
    const forgeRank = this.getSkillLevel('skill_forgemaster');
    const isNightmare = this.world.roadTier === 'nightmare';
    const isMiniOrBoss = e.def.isBoss || e.def.isMiniBoss;
    const oreCount =
      (e.def.isBoss ? 4 : e.def.isMiniBoss ? 2 : 1) +
      (forgeRank > 0 && Math.random() < 0.35 * forgeRank ? 1 : 0) +
      (isNightmare ? 1 : 0);
    const dropBaseY = Math.min(this.world.floorY - 8, e.y - 16);
    for (let o = 0; o < oreCount; o++) {
      this.world.materialDrops.push({
        id: this.nextEntityId++,
        x: e.x + (Math.random() - 0.5) * 32,
        y: dropBaseY,
        vx: (Math.random() - 0.5) * 190,
        vy: -240 - Math.random() * 160,
        kind: 'ore',
        amount: 1,
        life: 16,
        bobPhase: Math.random() * Math.PI * 2,
      });
    }
    const coreChance = isMiniOrBoss ? 1 : Math.min(0.65, 0.22 + forgeRank * 0.09 + (isNightmare ? 0.15 : 0));
    if (Math.random() < coreChance) {
      const coreAmt = e.def.isBoss ? 2 + (isNightmare ? 1 : 0) : 1;
      this.world.materialDrops.push({
        id: this.nextEntityId++,
        x: e.x + (Math.random() - 0.5) * 20,
        y: dropBaseY,
        vx: (Math.random() - 0.5) * 140,
        vy: -310 - Math.random() * 120,
        kind: 'core',
        amount: coreAmt,
        life: 18,
        bobPhase: Math.random() * Math.PI * 2,
      });
    }

    if (this.world.activeRelics.includes('vampiric_chalice')) {
      const heal = e.def.isBoss ? 25 : 6;
      this.world.player.hp = Math.min(this.world.player.maxHp, this.world.player.hp + heal);
      this.spawnFloatingNumber(this.world.player.x, this.world.player.y - 94, `+${heal} HP`, '#4ade80', 1.0);
    }

    this.spawnLightBloom(e.x, e.y - e.def.height * 0.5, e.def.accentColor, e.def.isBoss ? 240 : 120, 0.75, 0.34);
    this.spawnSparkBurst(e.x, e.y - e.def.height * 0.5, e.def.accentColor, e.def.isBoss ? 36 : 16);
    this.spawnRing(e.x, e.y - e.def.height * 0.5, e.def.accentColor, e.def.isBoss ? 120 : 52);
    this.spawnFloatingNumber(e.x, e.y - 60, `+${gainedShards} SHARDS`, '#fbbf24', 1.05);

    const biome = BIOMES[this.world.biomeIndex];
    if (e.def.isBoss) {
      this.world.slowMoTimer = 0.65;
      this.world.targetZoom = 1.1;
      this.triggerRumble(0.75, 0.5, 220);
      this.callbacks.onSaveProgress(gainedShards, 1, this.bestRankInRun, e.def.id, e.def.id, biome?.id, this.world.roadTier);
    } else {
      this.callbacks.onSaveProgress(gainedShards, 1, this.bestRankInRun, undefined, e.def.id, undefined, this.world.roadTier);
    }
  }

  private updateMaterialDrops(dt: number): void {
    const p = this.world.player;
    const pickupX = p.x;
    const pickupY = p.y - 42;

    for (let i = this.world.materialDrops.length - 1; i >= 0; i--) {
      const d = this.world.materialDrops[i];
      d.life -= dt;
      d.bobPhase += dt * 4.8;
      if (d.life <= 0) {
        this.world.materialDrops.splice(i, 1);
        continue;
      }

      const dx = pickupX - d.x;
      const dy = pickupY - d.y;
      const dist = Math.hypot(dx, dy);

      if (dist <= 34) {
        if (d.kind === 'ore') {
          this.world.runForgeOre += d.amount;
          this.callbacks.onSaveProgress(0, 0, this.bestRankInRun, undefined, undefined, undefined, undefined, d.amount, 0);
          this.spawnFloatingNumber(d.x, d.y - 18, `+${d.amount} ORE`, '#fb923c', 0.95);
          soundEngine.playOrePickup(false);
        } else {
          this.world.runEclipseCores += d.amount;
          this.callbacks.onSaveProgress(0, 0, this.bestRankInRun, undefined, undefined, undefined, undefined, 0, d.amount);
          this.spawnFloatingNumber(d.x, d.y - 22, `+${d.amount} CORE`, '#c084fc', 1.05);
          soundEngine.playOrePickup(true);
        }
        this.spawnSparkBurst(d.x, d.y, d.kind === 'ore' ? '#fb923c' : '#c084fc', 8);
        this.world.materialDrops.splice(i, 1);
        continue;
      }

      if (dist < 250) {
        const pull = 680;
        d.vx += ((dx / Math.max(1, dist)) * pull - d.vx) * Math.min(1, dt * 8);
        d.vy += ((dy / Math.max(1, dist)) * pull - d.vy) * Math.min(1, dt * 8);
      } else {
        d.vy += GRAVITY * 0.72 * dt;
        d.vx *= Math.pow(0.2, dt);
      }

      d.x = Math.max(40, Math.min(this.world.arenaWidth - 40, d.x + d.vx * dt));
      d.y += d.vy * dt;
      if (d.y >= this.world.floorY - 10) {
        d.y = this.world.floorY - 10;
        if (d.vy > 80 && dist >= 250) {
          d.vy = -d.vy * 0.35;
        } else {
          d.vy = 0;
        }
      }
    }
  }

  // === ENEMY AI & COMBAT ===
  private updateEnemies(dt: number): void {
    const p = this.world.player;

    for (let i = this.world.enemies.length - 1; i >= 0; i--) {
      const e = this.world.enemies[i];
      e.animTime += dt;
      e.hitFlash = Math.max(0, e.hitFlash - dt);
      e.airHangTimer = Math.max(0, e.airHangTimer - dt);
      e.behaviorTimer = Math.max(0, e.behaviorTimer - dt);
      e.blinkCooldown = Math.max(0, e.blinkCooldown - dt);
      e.cloakAlpha += (1 - e.cloakAlpha) * Math.min(1, dt * 6);
      e.squashX += (1 - e.squashX) * Math.min(1, dt * 14);
      e.squashY += (1 - e.squashY) * Math.min(1, dt * 14);

      if (e.freezeTimer > 0) {
        e.freezeTimer = Math.max(0, e.freezeTimer - dt);
      } else {
        e.attackCooldown = Math.max(0, e.attackCooldown - dt);
      }

      // Burning Fire DoT ticks (from Crimson Greatsword Flame Cleave)
      if (e.burnTimer > 0 && e.aiState !== 'dead') {
        e.burnTimer = Math.max(0, e.burnTimer - dt);
        e.burnTickTimer -= dt;
        if (e.burnTickTimer <= 0) {
          e.burnTickTimer = 0.65;
          const bDmg = Math.max(3, e.burnDamage || 8);
          e.hp -= bDmg;
          e.hitFlash = 0.05;
          this.spawnSparkBurst(e.x, e.y - e.def.height * 0.5, '#fb923c', 5);
          this.spawnFloatingNumber(e.x + (Math.random() - 0.5) * 14, e.y - e.def.height - 6, `${bDmg}`, '#fb923c', 0.88);
          if (e.hp <= 0) {
            this.handleEnemyDeath(e);
            continue;
          }
        }
      }

      // Blood Flagellant Frenzy escalation below 55% HP
      if (e.def.id === 'blood_flagellant' && !e.isEnraged && e.hp > 0 && e.hp <= e.maxHp * 0.55) {
        e.isEnraged = true;
        this.spawnRing(e.x, e.y - 46, '#fb923c', 74);
        this.spawnSparkBurst(e.x, e.y - 46, '#ef4444', 14);
        this.spawnFloatingNumber(e.x, e.y - e.def.height - 14, 'BLOOD FRENZY!', '#fb923c', 1.15);
      }

      if (e.grounded) {
        e.tumbleAngle += (0 - e.tumbleAngle) * Math.min(1, dt * 18);
      }

      if (e.aiState === 'dead') {
        e.deathAlpha -= dt * 1.4;
        if (e.deathAlpha <= 0) {
          this.world.enemies.splice(i, 1);
        }
        continue;
      }

      const dx = p.x - e.x;
      const dist = Math.abs(dx);

      // Separation force so enemies flank instead of piling on one exact pixel
      let sepVx = 0;
      if (!e.def.isBoss && e.aiState === 'chase' && e.freezeTimer <= 0) {
        for (const other of this.world.enemies) {
          if (other.id === e.id || other.aiState === 'dead') continue;
          const odx = e.x - other.x;
          const minSep = (e.def.width + other.def.width) * 0.68;
          if (Math.abs(odx) < minSep && Math.abs(e.y - other.y) < 60) {
            const pushDir = odx === 0 ? e.flankSign : Math.sign(odx);
            sepVx += pushDir * 125;
          }
        }
      }

      if (e.freezeTimer > 0) {
        e.vx *= Math.pow(0.01, dt);
        e.activePattern = null;
      } else if (e.aiState === 'staggered' || e.aiState === 'hit') {
        e.isGuarding = false;
        e.stateTimer -= dt;
        e.vx *= Math.pow(0.05, dt);
        if (e.stateTimer <= 0 && (e.grounded || e.def.flying)) {
          e.aiState = 'chase';
          e.attackCooldown = 0.35;
        }
      } else if (e.aiState === 'evade') {
        e.isGuarding = false;
        e.stateTimer -= dt;
        e.vx *= Math.pow(0.24, dt);
        if (e.stateTimer <= 0) {
          e.aiState = 'chase';
          e.attackCooldown = e.def.id === 'crimson_crossbowman' ? 0.14 : 0.25;
        }
      } else if (e.aiState === 'windup' && e.activePattern) {
        e.isGuarding = false;
        e.stateTimer -= dt;
        e.vx *= Math.pow(0.03, dt);
        if (e.def.id === 'shadow_weaver') {
          e.cloakAlpha = 0.68 + Math.sin(e.animTime * 18) * 0.22;
        }
        if (!e.telegraphSoundPlayed && e.stateTimer <= e.activePattern.windup * 0.7) {
          e.telegraphSoundPlayed = true;
          soundEngine.playTelegraph(e.activePattern.parryable);
        }
        if (e.stateTimer <= 0) {
          e.aiState = 'active';
          e.stateTimer = e.activePattern.active;
          e.patternDidHit = false;
          e.vx = e.facing * e.activePattern.lungeX * (e.isEnraged ? 1.25 : 1.0);
          if ((e.def.id === 'bone_lancer' || e.activePattern.id === 'thrall_leap') && e.grounded) {
            e.vy = -340;
            e.grounded = false;
          } else if (e.activePattern.id === 'hound_pounce' && e.grounded) {
            e.vy = -275;
            e.grounded = false;
            this.spawnDustBurst(e.x, e.y, 5);
          } else if (e.def.id === 'nightmare_bat_swarm') {
            // Dive downward toward player chest during active swoop
            e.vy = Math.max(-120, Math.min(440, (p.y - 42 - e.y) * 5.2));
          } else if (e.activePattern.id === 'flagellant_slam' && e.grounded) {
            e.vy = -240;
            e.grounded = false;
          }

          if (e.def.id === 'void_wraith' || e.def.id === 'stalker' || e.def.id === 'shadow_weaver') {
            this.spawnSparkBurst(e.x, e.y - 45, e.def.accentColor, 6);
          }

          if (e.activePattern.isSummon) {
            this.spawnSummonedFamiliar(e);
            e.patternDidHit = true;
          } else if (e.activePattern.isRanged) {
            this.spawnEnemyProjectile(e);
            e.patternDidHit = true;
          }
          if (e.activePattern.isShockwave) {
            this.spawnRing(e.x, e.y - 24, e.def.accentColor, e.activePattern.hitboxW * 0.55);
            this.spawnLightBloom(e.x, e.y - 24, e.def.accentColor, e.activePattern.hitboxW * 0.65, 0.5, 0.22);
          }
        }
      } else if (e.aiState === 'active' && e.activePattern) {
        e.isGuarding = false;
        e.stateTimer -= dt;
        // Multi-hit whirlwind censer spin advances toward player and resets hit once midway
        if (e.activePattern.multiHitSpin) {
          e.vx = e.facing * (e.isEnraged ? 340 : 250);
          if (e.patternDidHit && e.stateTimer <= e.activePattern.active * 0.45 && e.stateTimer > e.activePattern.active * 0.35) {
            e.patternDidHit = false;
          }
        }
        if (!e.patternDidHit && !e.activePattern.isRanged && !e.activePattern.isSummon) {
          this.checkEnemyMeleeHit(e);
        }
        if (e.stateTimer <= 0) {
          e.aiState = 'recovery';
          e.stateTimer = e.activePattern.recovery * (e.isEnraged ? 0.78 : 1.0);
        }
      } else if (e.aiState === 'recovery') {
        e.isGuarding = false;
        e.stateTimer -= dt;
        e.vx *= Math.pow(0.04, dt);
        if (e.stateTimer <= 0) {
          if ((e.def.id === 'stalker' || e.def.id === 'inquisitor') && dist < 135 && Math.random() < 0.5) {
            // Nimble duelist backstep evade!
            e.aiState = 'evade';
            e.stateTimer = 0.25;
            e.activePattern = null;
            e.vx = -e.facing * 390;
            this.spawnDustBurst(e.x, e.y, 4);
          } else if (e.def.id === 'crimson_crossbowman' && dist < 190) {
            // Acrobatic vaulted backflip away from melee hunters
            e.aiState = 'evade';
            e.stateTimer = 0.34;
            e.activePattern = null;
            e.vx = -e.facing * 430;
            if (e.grounded) {
              e.vy = -310;
              e.grounded = false;
            }
            this.spawnDustBurst(e.x, e.y, 6);
          } else {
            e.aiState = 'chase';
            e.activePattern = null;
            e.attackCooldown = e.def.isBoss
              ? e.phase === 2
                ? 0.42
                : 0.72
              : e.isEnraged
                ? 0.45
                : e.def.id === 'blood_hound'
                  ? 0.52
                  : 0.85;
          }
        }
      } else {
        // Chase / Flanking / Kiting / Guard Positioning
        e.facing = dx >= 0 ? 1 : -1;
        e.isGuarding = !!(e.def.hasFrontShield && dist < 360);

        if (e.def.id === 'crimson_crossbowman') {
          if (dist < 165 && e.behaviorTimer <= 0) {
            // Acrobatic backflip kite + look for nearby platform
            e.aiState = 'evade';
            e.stateTimer = 0.34;
            e.vx = -e.facing * 425;
            if (e.grounded) {
              e.vy = -340;
              e.grounded = false;
            }
            e.behaviorTimer = 2.0;
            this.spawnDustBurst(e.x, e.y, 5);
          } else if (e.grounded && e.y >= this.world.floorY - 8 && e.behaviorTimer <= 0) {
            // Seek nearby stone balcony to snipe from high ground!
            const nearPlat = PLATFORMS.find((pl) => Math.abs(pl.x + pl.w * 0.5 - e.x) < 165);
            if (nearPlat) {
              const platCenter = nearPlat.x + nearPlat.w * 0.5;
              e.vx = Math.sign(platCenter - e.x || 1) * e.def.speed;
              if (Math.abs(platCenter - e.x) < 95) {
                e.vy = -510;
                e.grounded = false;
                e.behaviorTimer = 2.4;
              }
            } else {
              e.vx = (dist < 260 ? -e.facing * e.def.speed : e.facing * e.def.speed * 0.7) + sepVx;
            }
          } else if (dist < 250) {
            e.vx = -e.facing * e.def.speed + sepVx;
          } else if (dist > 470) {
            e.vx = e.facing * e.def.speed + sepVx;
          } else {
            e.vx = sepVx * 0.5;
          }
        } else if (e.def.id === 'shadow_weaver') {
          if (dist < 165 && e.blinkCooldown <= 0) {
            // Shadow-mist teleport away onto far flank or elevated balcony!
            this.spawnSparkBurst(e.x, e.y - 45, '#c084fc', 12);
            this.spawnRing(e.x, e.y - 45, '#a855f7', 42);
            const farPlat = [...PLATFORMS].sort(
              (a, b) => Math.abs(b.x + b.w * 0.5 - p.x) - Math.abs(a.x + a.w * 0.5 - p.x)
            )[0];
            if (farPlat && Math.random() < 0.6) {
              e.x = farPlat.x + farPlat.w * 0.5;
              e.y = farPlat.y;
              e.vy = 0;
              e.grounded = true;
            } else {
              const awayDir = e.x >= p.x ? 1 : -1;
              e.x = Math.max(90, Math.min(this.world.arenaWidth - 90, p.x + awayDir * 330));
            }
            e.facing = p.x >= e.x ? 1 : -1;
            e.cloakAlpha = 0.25;
            e.blinkCooldown = 4.2;
            e.attackCooldown = Math.min(e.attackCooldown, 0.28);
            this.spawnSparkBurst(e.x, e.y - 45, '#c084fc', 14);
          } else if (dist < 220) {
            e.vx = -e.facing * e.def.speed + sepVx;
          } else if (dist > 480) {
            e.vx = e.facing * e.def.speed + sepVx;
          } else {
            e.vx = Math.sin(e.animTime * 2.2) * 55 + sepVx;
          }
        } else if (e.def.id === 'blood_hound') {
          // Undulating zig-zag sprint + vertical platform hop chase
          const surge = 0.8 + 0.48 * Math.abs(Math.sin(e.animTime * 7.2));
          e.vx = (dist > 65 ? e.facing * e.def.speed * surge : 0) + sepVx;
          if (e.grounded && p.y < e.y - 68 && e.behaviorTimer <= 0 && dist < 240) {
            e.vy = -520;
            e.grounded = false;
            e.behaviorTimer = 1.6;
            this.spawnDustBurst(e.x, e.y, 4);
          }
        } else if (e.def.id === 'nightmare_bat_swarm') {
          // Erratic figure-8 orbital weave overhead before diving
          const orbitX = p.x + Math.sin(e.animTime * 2.3 + e.id * 1.1) * 195;
          e.vx = Math.max(-e.def.speed, Math.min(e.def.speed, (orbitX - e.x) * 3.4)) + sepVx;
          e.facing = p.x >= e.x ? 1 : -1;
        } else if ((e.def.id === 'acolyte' || e.def.id === 'plague_bomber') && dist < 190) {
          e.vx = -e.facing * e.def.speed + sepVx;
        } else if (e.def.id === 'vampire_duelist' && dist > 185 && e.blinkCooldown <= 0) {
          this.spawnSparkBurst(e.x, e.y - 45, '#fb7185', 10);
          e.x = Math.max(80, Math.min(this.world.arenaWidth - 80, p.x - p.facing * 125));
          e.facing = p.x >= e.x ? 1 : -1;
          e.cloakAlpha = 0.3;
          e.blinkCooldown = 3.0;
          e.attackCooldown = 0.1;
          this.spawnSparkBurst(e.x, e.y - 45, '#fb7185', 12);
        } else if (e.def.id === 'void_wraith' && dist > 230 && e.blinkCooldown <= 0) {
          // Phase blink behind the player with cyan spark burst!
          this.spawnSparkBurst(e.x, e.y - 45, '#22d3ee', 10);
          e.x = Math.max(80, Math.min(this.world.arenaWidth - 80, p.x - p.facing * 115));
          e.facing = p.x >= e.x ? 1 : -1;
          e.cloakAlpha = 0.25;
          e.blinkCooldown = 3.2;
          e.attackCooldown = 0.08;
          this.spawnSparkBurst(e.x, e.y - 45, '#22d3ee', 12);
        } else {
          // Flanking offset target around player
          const idealDist = e.def.isBoss ? 92 : e.def.id === 'crimson_bat_lord' ? 235 : 68;
          const speedBoost = e.isEnraged ? 1.42 : e.phase === 2 ? 1.2 : 1.0;
          if (e.def.id === 'crimson_bat_lord' && dist < 175) {
            e.vx = -e.facing * e.def.speed * 0.8 + sepVx;
          } else if (dist > idealDist) {
            e.vx = e.facing * e.def.speed * speedBoost + sepVx;
          } else {
            e.vx = sepVx;
          }
        }

        // Flying bobbing & height adjustment
        if (e.def.flying) {
          if (e.def.id === 'nightmare_bat_swarm') {
            const targetY = Math.min(
              this.world.floorY - 88,
              Math.max(150, p.y - 130 + Math.sin(e.animTime * 4.8 + e.id) * 44)
            );
            e.vy = (targetY - e.y) * 4.6;
          } else if (e.def.id === 'crimson_bat_lord') {
            const targetY = Math.min(
              this.world.floorY - 105,
              Math.max(145, p.y - 145 + Math.sin(e.animTime * 3.1 + e.id) * 34)
            );
            e.vy = (targetY - e.y) * 4.0;
          } else {
            const targetY = this.world.floorY - 95 + Math.sin(e.animTime * 2.5) * 28;
            e.vy = (targetY - e.y) * 4;
          }
        }

        // Pick pattern when in range & off cooldown
        if (e.attackCooldown <= 0) {
          const aliveEnemies = this.world.enemies.filter((x) => x.aiState !== 'dead').length;
          const available = e.def.patterns.filter(
            (pat) =>
              (!pat.phaseRequired || pat.phaseRequired <= e.phase) &&
              dist <= pat.range &&
              (!pat.isSummon || (e.summonCount < 2 && aliveEnemies < 7))
          );
          if (available.length > 0) {
            const totalW = available.reduce((acc, p0) => acc + p0.weight, 0);
            let roll = Math.random() * totalW;
            let chosen = available[0];
            for (const pat of available) {
              roll -= pat.weight;
              if (roll <= 0) {
                chosen = pat;
                break;
              }
            }
            e.activePattern = chosen;
            e.aiState = 'windup';
            e.isGuarding = false;
            const aggroMult =
              (this.world.oath === 'blood_moon' ? 0.88 : 1.0) *
              (this.world.roadTier === 'nightmare' ? 0.85 : 1.0) *
              (e.isEnraged ? 0.76 : 1.0);
            e.stateTimer = chosen.windup * (e.phase === 2 ? 0.85 : 1.0) * aggroMult;
            e.telegraphSoundPlayed = false;
          }
        }
      }

      // Apply velocity & floor/platform constraints (with Air-Juggle suspension & Ground Bounce!)
      const prevY = e.y;
      if (!e.def.flying) {
        const enemyGrav = e.airHangTimer > 0 ? GRAVITY * 0.22 : GRAVITY;
        e.vy += enemyGrav * dt;
        if (e.airHangTimer > 0 && e.vy > 75) e.vy = 75;
      }
      e.x += e.vx * dt;
      e.y += e.vy * dt;
      e.x = Math.max(46, Math.min(this.world.arenaWidth - 46, e.x));

      // Keep ranged / agile enemies standing on elevated platforms when descending onto them
      if (!e.def.flying && e.vy >= 0 && !e.groundBounceArmed) {
        let onPlat = false;
        for (const plat of this.world.platforms) {
          if (e.x >= plat.x + 8 && e.x <= plat.x + plat.w - 8 && prevY <= plat.y + 8 && e.y >= plat.y) {
            e.y = plat.y;
            e.vy = 0;
            e.grounded = true;
            onPlat = true;
            break;
          }
        }
        if (onPlat) continue;
      }

      if (e.y >= this.world.floorY) {
        e.y = this.world.floorY;
        if (e.groundBounceArmed) {
          e.groundBounceArmed = false;
          e.vy = -340;
          e.grounded = false;
          e.airHangTimer = 0.22;
          this.spawnRing(e.x, this.world.floorY - 4, '#fb7185', 56);
          this.spawnDustBurst(e.x, this.world.floorY, 8);
          this.spawnFloatingNumber(e.x, e.y - e.def.height, 'BOUNCE!', '#fb7185', 1.05);
          soundEngine.playHit(true, false);
        } else {
          e.vy = 0;
          e.grounded = true;
        }
      }
    }
  }

  private spawnSummonedFamiliar(summoner: EnemyEntity): void {
    summoner.summonCount += 1;
    const summonArch: EnemyArchetypeId = Math.random() < 0.55 ? 'nightmare_bat_swarm' : 'blood_hound';
    const spawnX = Math.max(
      90,
      Math.min(this.world.arenaWidth - 90, summoner.x + summoner.facing * 85)
    );
    const spawnY = summonArch === 'nightmare_bat_swarm' ? Math.max(200, summoner.y - 90) : FLOOR_Y;
    this.spawnEnemy(summonArch, spawnX, spawnY);
    this.spawnRing(spawnX, spawnY - 35, summoner.def.accentColor, 62);
    this.spawnSparkBurst(spawnX, spawnY - 35, summoner.def.accentColor, 14);
    this.spawnFloatingNumber(summoner.x, summoner.y - summoner.def.height - 16, 'CONJURED!', summoner.def.accentColor, 1.05);
  }

  private getProjectileKind(e: EnemyEntity): ProjectileKind {
    switch (e.def.id) {
      case 'plague_bomber':
        return 'flask';
      case 'crimson_crossbowman':
        return 'needle';
      case 'boss_necromancer':
        return 'skull';
      case 'boss_dread_knight':
        return 'wave';
      case 'boss_blood_duchess':
        return 'needle';
      case 'boss_eclipse_seraph':
        return 'star';
      default:
        return 'orb';
    }
  }

  private spawnEnemyProjectile(e: EnemyEntity): void {
    const p = this.world.player;
    const pat = e.activePattern!;
    const sx = e.x + e.facing * pat.hitboxOffsetX;
    const sy = e.y + pat.hitboxOffsetY;
    const tx = p.x - sx;
    const ty = p.y - p.height * 0.5 - sy;
    const len = Math.max(1, Math.hypot(tx, ty));
    const speed = pat.projectileSpeed || 420;
    const kind = this.getProjectileKind(e);
    const isFlask = kind === 'flask';

    let angles = [0];
    if (pat.projectileCount && pat.projectileCount > 1 && !isFlask) {
      const spread = pat.projectileSpread ?? 0.18;
      angles = [];
      const half = (pat.projectileCount - 1) * 0.5;
      for (let k = 0; k < pat.projectileCount; k++) {
        angles.push((k - half) * spread);
      }
    } else if (e.def.isBoss && e.phase === 2 && !isFlask) {
      angles = [-0.18, 0, 0.18];
    }
    const baseAngle = Math.atan2(ty / len, tx / len);

    for (const offsetA of angles) {
      const a = baseAngle + offsetA;
      this.world.projectiles.push({
        id: this.nextEntityId++,
        x: sx,
        y: sy,
        vx: isFlask ? e.facing * Math.min(340, Math.max(180, Math.abs(tx) * 1.1)) : Math.cos(a) * speed,
        vy: isFlask ? -410 : Math.sin(a) * speed,
        radius: isFlask ? 15 : kind === 'wave' ? 20 : kind === 'needle' ? 11 : 13,
        damage: pat.damage,
        parryable: pat.parryable,
        fromPlayer: false,
        color: e.def.accentColor,
        kind,
        life: 3.2,
      });
    }
  }

  private checkEnemyMeleeHit(e: EnemyEntity): void {
    const pat = e.activePattern!;
    const p = this.world.player;
    const hx = e.x + e.facing * pat.hitboxOffsetX - pat.hitboxW * 0.5;
    const hy = e.y + pat.hitboxOffsetY - pat.hitboxH * 0.5;
    const px = p.x - p.width * 0.5;
    const py = p.y - p.height;

    if (hx < px + p.width && hx + pat.hitboxW > px && hy < py + p.height && hy + pat.hitboxH > py) {
      e.patternDidHit = true;
      this.resolveIncomingHitOnPlayer(pat.damage, pat.parryable, e);
    }
  }

  private updateProjectiles(dt: number): void {
    const p = this.world.player;
    for (let i = this.world.projectiles.length - 1; i >= 0; i--) {
      const proj = this.world.projectiles[i];
      proj.life -= dt;
      if (!proj.fromPlayer && proj.color === '#4ade80') {
        proj.vy += 980 * dt; // arcing blight flask gravity
      }
      proj.x += proj.vx * dt;
      proj.y += proj.vy * dt;

      if (proj.y >= this.world.floorY) {
        this.spawnRing(proj.x, this.world.floorY - 6, proj.color, 44);
        this.spawnSparkBurst(proj.x, this.world.floorY - 8, proj.color, 8);
        this.world.projectiles.splice(i, 1);
        continue;
      }

      // Check collision against intact Cursed Pillars (cover!)
      let hitCover = false;
      for (const obs of this.world.obstacles) {
        if (obs.destroyed || obs.type !== 'cursed_pillar') continue;
        if (
          proj.x + proj.radius > obs.x - obs.width * 0.5 &&
          proj.x - proj.radius < obs.x + obs.width * 0.5 &&
          proj.y + proj.radius > obs.y - obs.height &&
          proj.y - proj.radius < obs.y
        ) {
          obs.hp -= Math.max(8, Math.round(proj.damage * 0.6));
          obs.hitFlash = 0.08;
          this.spawnSparkBurst(proj.x, proj.y, '#94a3b8', 6);
          if (obs.hp <= 0) this.destroyPillarObstacle(obs);
          this.world.projectiles.splice(i, 1);
          hitCover = true;
          break;
        }
      }
      if (hitCover) continue;

      if (proj.life <= 0 || proj.x < 0 || proj.x > this.world.arenaWidth) {
        this.world.projectiles.splice(i, 1);
        continue;
      }

      if (proj.fromPlayer) {
        for (const e of this.world.enemies) {
          if (e.aiState === 'dead') continue;
          if (proj.hitEnemyIds?.includes(e.id)) continue;
          if (
            proj.x + proj.radius > e.x - e.def.width * 0.5 &&
            proj.x - proj.radius < e.x + e.def.width * 0.5 &&
            proj.y + proj.radius > e.y - e.def.height &&
            proj.y - proj.radius < e.y
          ) {
            e.hp -= proj.damage;
            e.hitFlash = 0.08;
            e.poise -= proj.kind === 'wave' ? 14 : 6;
            if (e.aiState !== 'staggered' && e.poise <= 0) {
              e.aiState = 'staggered';
              e.stateTimer = e.def.isBoss ? 2.0 : 1.6;
              e.activePattern = null;
              e.poise = e.maxPoise;
              this.spawnFloatingNumber(e.x, e.y - e.def.height - 20, 'STAGGER!', '#fde047', 1.15);
            }
            this.world.comboCount += 1;
            this.world.comboResetTimer = 4.2;
            this.boostStyle(14, 'proj_' + proj.kind);
            this.spawnSparkBurst(proj.x, proj.y, proj.color, 9);
            this.spawnFloatingNumber(e.x, e.y - e.def.height, `${proj.damage}`, proj.color, 1.05);
            soundEngine.playHit(proj.kind === 'wave', false);
            if (e.hp <= 0) this.handleEnemyDeath(e);
            if (proj.piercing) {
              if (!proj.hitEnemyIds) proj.hitEnemyIds = [];
              proj.hitEnemyIds.push(e.id);
            } else {
              this.world.projectiles.splice(i, 1);
              break;
            }
          }
        }
      } else {
        // Check collision with player
        const px = p.x - p.width * 0.5;
        const py = p.y - p.height;
        if (
          proj.x + proj.radius > px &&
          proj.x - proj.radius < px + p.width &&
          proj.y + proj.radius > py &&
          proj.y - proj.radius < py + p.height
        ) {
          const parried = this.resolveIncomingHitOnPlayer(proj.damage, proj.parryable, null, proj);
          if (!parried) {
            this.world.projectiles.splice(i, 1);
          }
        }
      }
    }
  }

  private resolveIncomingHitOnPlayer(
    damage: number,
    parryable: boolean,
    attacker: EnemyEntity | null,
    proj?: { fromPlayer: boolean; vx: number; vy: number; color: string; damage: number }
  ): boolean {
    const p = this.world.player;
    if (p.action === 'dead') return false;

    // 1. Check Parry!
    if (p.action === 'parry' && parryable) {
      const isPerfect = p.actionTimer <= p.perfectParryThreshold;
      p.energy = Math.min(p.maxEnergy, p.energy + (isPerfect ? 28 : 12));
      p.parryCooldown = 0; // Reset parry cooldown on success!

      if (isPerfect) {
        this.world.perfectParries += 1;
        p.counterWindow = 0.9;
        p.royalCharge = Math.min(3, p.royalCharge + 1);
        this.world.hitstopTimer = 0.075;
        this.world.slowMoTimer = 0.25;
        this.world.targetZoom = 1.075;
        this.world.shakeTimer = 0.2;
        this.world.shakeIntensity = 8;
        this.boostStyle(38, 'perfect_parry_' + Math.floor(this.world.runTimeSec));
        this.spawnLightBloom(p.x + p.facing * 20, p.y - 48, '#fde047', 160, 0.8, 0.28);
        this.spawnRing(p.x + p.facing * 20, p.y - 48, '#fde047', 88);
        this.spawnSparkBurst(p.x + p.facing * 20, p.y - 48, '#fde047', 16);
        this.spawnFloatingNumber(
          p.x,
          p.y - 104,
          `PERFECT PARRY! (+${p.royalCharge}/3)`,
          '#fde047',
          1.3
        );
        soundEngine.playParry(true);
        this.triggerRumble(0.85, 0.4, 150);

        if (this.world.activeRelics.includes('crimson_vow')) {
          p.hp = Math.min(p.maxHp, p.hp + 14);
          this.spawnFloatingNumber(p.x, p.y - 126, '+14 HP', '#4ade80', 1.0);
        }

        if (attacker) {
          attacker.poise -= 65;
          if (this.world.activeRelics.includes('crimson_vow')) {
            attacker.hp -= 35;
            if (attacker.hp <= 0) this.handleEnemyDeath(attacker);
          }
          if (attacker.poise <= 0) {
            attacker.aiState = 'staggered';
            attacker.stateTimer = 2.0;
            attacker.activePattern = null;
            attacker.poise = attacker.maxPoise;
          } else {
            attacker.aiState = 'hit';
            attacker.stateTimer = 0.4;
          }
          attacker.vx = -attacker.facing * 180;
        }
        if (proj) {
          proj.fromPlayer = true;
          proj.vx = -proj.vx * 1.45;
          proj.vy = -proj.vy * 1.45;
          proj.damage *= 2.5;
          proj.color = '#fde047';
          return true;
        }
      } else {
        // Imperfect guard: chip 25% damage, no hitstun
        const chip = Math.max(1, Math.round(damage * 0.25));
        p.hp = Math.max(1, p.hp - chip);
        this.spawnSparkBurst(p.x + p.facing * 18, p.y - 48, '#38bdf8', 9);
        this.spawnFloatingNumber(p.x, p.y - 96, `GUARD -${chip}`, '#38bdf8', 0.95);
        soundEngine.playParry(false);
      }
      return false;
    }

    // 2. Check Dodge i-frames / Perfect Dodge!
    if (p.dodgeIframes > 0) {
      if (p.perfectDodgeWindow > 0 && !p.perfectDodgeTriggered) {
        p.perfectDodgeTriggered = true;
        this.world.perfectDodges += 1;
        this.world.slowMoTimer = 0.28;
        p.energy = Math.min(p.maxEnergy, p.energy + 20);
        this.boostStyle(30, 'perfect_dodge_' + Math.floor(this.world.runTimeSec));
        this.spawnRing(p.x, p.y - 44, '#38bdf8', 66);
        this.spawnFloatingNumber(p.x, p.y - 100, 'PERFECT DODGE!', '#38bdf8', 1.2);
        soundEngine.playDodge(true);

        if (this.world.activeRelics.includes('eclipse_mirror') && attacker) {
          attacker.hp -= 40;
          attacker.hitFlash = 0.1;
          this.spawnSparkBurst(attacker.x, attacker.y - 45, '#38bdf8', 12);
          this.spawnFloatingNumber(attacker.x, attacker.y - 80, '40 ASTRAL', '#38bdf8', 1.15);
          if (attacker.hp <= 0) this.handleEnemyDeath(attacker);
        }
      }
      return false;
    }

    if (p.invulnTimer > 0) return false;

    // 3. Player Takes Damage (scaled by Oath Pact & Nightmare Road)
    const incomingMult =
      (this.world.oath === 'blood_moon' ? 1.25 : this.world.oath === 'glass_duelist' ? 2.0 : 1.0) *
      (this.world.roadTier === 'nightmare' ? 1.28 : 1.0);
    const finalIncoming = Math.max(1, Math.round(damage * incomingMult));
    p.hp -= finalIncoming;
    p.hitFlash = 0.16;
    p.invulnTimer = 0.55;
    p.currentMove = null;
    p.action = 'hit';
    p.actionTimer = 0;
    p.squashX = 0.8;
    p.squashY = 1.2;
    p.vx = attacker ? Math.sign(p.x - attacker.x || 1) * 230 : -p.facing * 200;

    // Style & Combo Penalty
    this.world.comboCount = 0;
    this.world.styleScore = Math.max(0, this.world.styleScore - 55);
    this.world.shakeTimer = 0.22;
    this.world.shakeIntensity = 9;
    this.spawnSparkBurst(p.x, p.y - 48, '#ef4444', 12);
    this.spawnFloatingNumber(p.x, p.y - 94, `-${finalIncoming}`, '#ef4444', 1.2);
    soundEngine.playPlayerHit();
    this.triggerRumble(0.9, 0.65, 180);

    if (p.hp <= 0) {
      if (this.getSkillLevel('skill_undying') > 0 && !p.revivedUsed) {
        p.revivedUsed = true;
        p.hp = Math.round(p.maxHp * 0.5);
        p.invulnTimer = 1.8;
        this.world.slowMoTimer = 0.4;
        this.spawnRing(p.x, p.y - 48, '#fb7185', 110);
        this.spawnFloatingNumber(p.x, p.y - 112, 'UNDYING ECLIPSE!', '#fb7185', 1.35);
        soundEngine.playParry(true);
      } else {
        p.hp = 0;
        p.action = 'dead';
        p.actionTimer = 0;
        this.finishRun(false);
      }
    }
    return false;
  }

  private finishRun(victory: boolean): void {
    this.paused = true;
    const biome = BIOMES[this.world.biomeIndex];
    const summary: RunSummary = {
      victory,
      biomeName: biome.name,
      roadTier: this.world.roadTier,
      kills: this.world.kills,
      shardsEarned: this.world.runShards,
      forgeOreEarned: this.world.runForgeOre,
      eclipseCoresEarned: this.world.runEclipseCores,
      bestStyleRank: this.bestRankInRun,
      runTimeSec: Math.round(this.world.runTimeSec),
      perfectParries: this.world.perfectParries,
      perfectDodges: this.world.perfectDodges,
    };
    this.emitHud();
    if (victory) {
      this.callbacks.onRunVictory(summary);
    } else {
      this.callbacks.onRunGameOver(summary);
    }
  }

  // === STYLE RANK & COMBO ===
  private boostStyle(basePoints: number, moveKey: string): void {
    const w = this.world;
    const repeats = w.recentMoveIds.filter((id) => id === moveKey).length;
    const varietyMult = repeats === 0 ? 1.4 : repeats === 1 ? 0.95 : 0.65;
    const relicMult =
      (w.activeRelics.includes('ashen_crown') ? 1.4 : 1.0) *
      (1 + this.getSkillLevel('skill_frenzy') * 0.14);

    w.recentMoveIds.push(moveKey);
    if (w.recentMoveIds.length > 6) w.recentMoveIds.shift();

    w.styleScore = Math.min(700, w.styleScore + basePoints * varietyMult * relicMult);
    this.syncStyleRank();
  }

  private updateStyleAndCombo(dt: number): void {
    const w = this.world;
    if (w.comboResetTimer > 0) {
      w.comboResetTimer -= dt;
      if (w.comboResetTimer <= 0) {
        w.comboCount = 0;
      }
    }
    if (w.comboResetTimer <= 0 && w.styleScore > 0) {
      w.styleScore = Math.max(0, w.styleScore - dt * 8.5);
      if (w.styleScore <= 0) w.lastMoveName = '';
      this.syncStyleRank();
    }
  }

  private syncStyleRank(): void {
    const s = this.world.styleScore;
    let rank: StyleRank = 'D';
    if (s >= 600) rank = 'SSS';
    else if (s >= 500) rank = 'SS';
    else if (s >= 400) rank = 'S';
    else if (s >= 300) rank = 'A';
    else if (s >= 200) rank = 'B';
    else if (s >= 100) rank = 'C';
    this.world.styleRank = rank;

    const order: StyleRank[] = ['D', 'C', 'B', 'A', 'S', 'SS', 'SSS'];
    if (order.indexOf(rank) > order.indexOf(this.bestRankInRun)) {
      this.bestRankInRun = rank;
    }
  }

  // === ENCOUNTER CHECK ===
  private checkEncounterCompletion(dt: number): void {
    if (this.world.player.action === 'dead') return;
    if (this.world.enemies.length === 0 && this.pendingReinforcements.length === 0) {
      this.world.encounterClearDelay += dt;
      if (this.world.encounterClearDelay >= 0.75) {
        this.world.encounterClearDelay = 0;
        const biome = BIOMES[this.world.biomeIndex];
        const isFinalBossCleared =
          this.world.isBossWave && this.world.biomeIndex === BIOMES.length - 1;
        if (isFinalBossCleared) {
          this.finishRun(true);
        } else {
          this.paused = true;
          this.callbacks.onEncounterRewardRequest();
        }
        void biome;
      }
    } else {
      this.world.encounterClearDelay = 0;
    }
  }

  // === CAMERA ===
  private updateCamera(dt: number): void {
    const p = this.world.player;
    const targetX = p.x + p.facing * 90 - VIRTUAL_WIDTH * 0.5;
    const clampedX = Math.max(0, Math.min(this.world.arenaWidth - VIRTUAL_WIDTH, targetX));
    this.world.cameraX += (clampedX - this.world.cameraX) * Math.min(1, dt * 8);

    const targetY = Math.min(0, (p.y - this.world.floorY) * 0.28);
    this.world.cameraY += (targetY - this.world.cameraY) * Math.min(1, dt * 6);

    // Smooth camera zoom punch return
    this.world.targetZoom += (1.0 - this.world.targetZoom) * Math.min(1, dt * 4.5);
    this.world.cameraZoom += (this.world.targetZoom - this.world.cameraZoom) * Math.min(1, dt * 10);
  }

  // === POOLED PARTICLES & VFX ===
  private allocParticle(): Particle | null {
    for (let i = 0; i < this.world.particles.length; i++) {
      if (!this.world.particles[i].active) return this.world.particles[i];
    }
    return null;
  }

  private spawnSparkBurst(x: number, y: number, color: string, count: number): void {
    const cap = this.saveData.settings.quality === 'low' ? Math.ceil(count * 0.5) : count;
    for (let i = 0; i < cap; i++) {
      const pt = this.allocParticle();
      if (!pt) break;
      const angle = Math.random() * Math.PI * 2;
      const spd = 120 + Math.random() * 340;
      pt.active = true;
      pt.kind = 'spark';
      pt.x = x;
      pt.y = y;
      pt.vx = Math.cos(angle) * spd;
      pt.vy = Math.sin(angle) * spd - 60;
      pt.size = 3 + Math.random() * 4;
      pt.color = color;
      pt.alpha = 1;
      pt.life = 0.25 + Math.random() * 0.22;
      pt.maxLife = pt.life;
      pt.gravity = 640;
    }
  }

  private spawnDustBurst(x: number, y: number, count: number): void {
    for (let i = 0; i < count; i++) {
      const pt = this.allocParticle();
      if (!pt) break;
      pt.active = true;
      pt.kind = 'dust';
      pt.x = x + (Math.random() * 24 - 12);
      pt.y = y - 2;
      pt.vx = (Math.random() * 2 - 1) * 90;
      pt.vy = -20 - Math.random() * 55;
      pt.size = 4 + Math.random() * 4;
      pt.color = '#94a3b8';
      pt.alpha = 0.55;
      pt.life = 0.28 + Math.random() * 0.15;
      pt.maxLife = pt.life;
      pt.gravity = -20;
    }
  }

  private spawnRing(x: number, y: number, color: string, size: number): void {
    const pt = this.allocParticle();
    if (!pt) return;
    pt.active = true;
    pt.kind = 'ring';
    pt.x = x;
    pt.y = y;
    pt.vx = 0;
    pt.vy = 0;
    pt.size = size;
    pt.color = color;
    pt.alpha = 0.9;
    pt.life = 0.26;
    pt.maxLife = 0.26;
    pt.gravity = 0;
  }

  private updateAmbientParticles(dt: number): void {
    if (!this.saveData.settings.ambientParticles || this.saveData.settings.quality === 'low') return;
    const biome = BIOMES[this.world.biomeIndex];
    const rate =
      this.saveData.settings.quality === 'ultra'
        ? 0.56
        : this.saveData.settings.quality === 'high'
          ? 0.38
          : 0.18;
    if (Math.random() < rate) {
      const pt = this.allocParticle();
      if (pt) {
        pt.active = true;
        if (biome.particleMode === 'petals') {
          pt.kind = 'petal';
          pt.x = this.world.cameraX + Math.random() * (VIRTUAL_WIDTH + 160) - 40;
          pt.y = -10;
          pt.vx = -38 + Math.random() * 24;
          pt.vy = 28 + Math.random() * 34;
          pt.size = 4.2 + Math.random() * 3.5;
          pt.color = Math.random() < 0.72 ? '#e11d48' : '#fda4af';
          pt.alpha = 0.65;
          pt.life = 4.8;
          pt.maxLife = 4.8;
          pt.gravity = 0;
        } else if (biome.particleMode === 'mist') {
          pt.kind = 'ambient';
          pt.x = this.world.cameraX + Math.random() * VIRTUAL_WIDTH;
          pt.y = FLOOR_Y - 12 - Math.random() * 220;
          pt.vx = 18 + Math.random() * 28;
          pt.vy = -10 - Math.random() * 18;
          pt.size = 3 + Math.random() * 3;
          pt.color = biome.particleColor;
          pt.alpha = 0.42;
          pt.life = 3.2;
          pt.maxLife = 3.2;
          pt.gravity = -4;
        } else {
          pt.kind = 'ambient';
          pt.x = this.world.cameraX + Math.random() * VIRTUAL_WIDTH;
          pt.y = biome.particleMode === 'embers' ? VIRTUAL_HEIGHT - 30 : 8;
          pt.vx = -25 + Math.random() * 50;
          pt.vy =
            biome.particleMode === 'embers'
              ? -55 - Math.random() * 45
              : biome.particleMode === 'void'
                ? -28 + Math.random() * 56
                : 35 + Math.random() * 40;
          pt.size = 2 + Math.random() * 2.5;
          pt.color = biome.particleColor;
          pt.alpha = 0.48;
          pt.life = 3.0;
          pt.maxLife = 3.0;
          pt.gravity = 0;
        }
      }
    }
    void dt;
  }

  private spawnLightBloom(
    x: number,
    y: number,
    color: string,
    radius: number,
    alpha: number,
    life: number
  ): void {
    this.world.lightBlooms.push({
      x,
      y,
      radius,
      color,
      alpha,
      life,
      maxLife: life,
    });
  }

  private updateEffects(dt: number): void {
    for (let i = this.world.delayedVoidCuts.length - 1; i >= 0; i--) {
      const vc = this.world.delayedVoidCuts[i];
      vc.delay -= dt;
      if (vc.delay <= 0) {
        this.world.slashes.push({
          x: vc.x,
          y: vc.y,
          facing: vc.facing,
          weapon: 'sword',
          style: 'void_sever',
          color: vc.secondaryColor,
          secondaryColor: vc.color,
          isFinisher: true,
          radius: 76,
          life: 0.22,
          maxLife: 0.22,
        });
        this.spawnLightBloom(vc.x, vc.y, vc.secondaryColor, 130, 0.7, 0.22);
        this.spawnSparkBurst(vc.x, vc.y, vc.secondaryColor, 12);
        soundEngine.playHit(true, true);
        for (const e of this.world.enemies) {
          if (e.aiState === 'dead') continue;
          if (Math.abs(e.x - vc.x) <= 95 && Math.abs(e.y - e.def.height * 0.5 - vc.y) <= 95) {
            e.hp -= vc.damage;
            e.hitFlash = 0.09;
            this.world.comboCount += 1;
            this.world.comboResetTimer = 4.2;
            this.boostStyle(16, 'void_cut');
            this.spawnFloatingNumber(e.x, e.y - e.def.height, `${vc.damage}!`, vc.secondaryColor, 1.15);
            if (e.hp <= 0) this.handleEnemyDeath(e);
          }
        }
        this.world.delayedVoidCuts.splice(i, 1);
      }
    }
    for (let i = this.world.slashes.length - 1; i >= 0; i--) {
      this.world.slashes[i].life -= dt;
      if (this.world.slashes[i].life <= 0) this.world.slashes.splice(i, 1);
    }
    for (let i = this.world.ghosts.length - 1; i >= 0; i--) {
      this.world.ghosts[i].life -= dt;
      if (this.world.ghosts[i].life <= 0) this.world.ghosts.splice(i, 1);
    }
    for (let i = this.world.lightBlooms.length - 1; i >= 0; i--) {
      this.world.lightBlooms[i].life -= dt;
      if (this.world.lightBlooms[i].life <= 0) this.world.lightBlooms.splice(i, 1);
    }
    for (let i = this.world.floatingNumbers.length - 1; i >= 0; i--) {
      const fn = this.world.floatingNumbers[i];
      fn.life -= dt;
      fn.y += fn.vy * dt;
      fn.vy *= Math.pow(0.2, dt);
      if (fn.life <= 0) this.world.floatingNumbers.splice(i, 1);
    }
    for (let i = 0; i < this.world.particles.length; i++) {
      const pt = this.world.particles[i];
      if (!pt.active) continue;
      pt.life -= dt;
      if (pt.life <= 0) {
        pt.active = false;
        continue;
      }
      pt.vy += pt.gravity * dt;
      pt.x += pt.vx * dt;
      pt.y += pt.vy * dt;
    }
  }

  private spawnAfterimage(p: PlayerEntity, color: string): void {
    this.world.ghosts.push({
      x: p.x,
      y: p.y,
      facing: p.facing,
      action: p.action,
      weapon: p.weapon,
      color,
      life: 0.18,
      maxLife: 0.18,
    });
  }

  private spawnFloatingNumber(x: number, y: number, text: string, color: string, scale = 1): void {
    this.world.floatingNumbers.push({
      x,
      y,
      vy: -72,
      text,
      color,
      scale,
      life: 0.72,
      maxLife: 0.72,
    });
  }

  // === INPUT HANDLING (KEYBOARD + GAMEPAD + TOUCH) ===
  private getMoveX(): number {
    let kb = 0;
    if (this.keysHeld.has('KeyA') || this.keysHeld.has('ArrowLeft')) kb -= 1;
    if (this.keysHeld.has('KeyD') || this.keysHeld.has('ArrowRight')) kb += 1;
    if (Math.abs(this.touchMoveX) > 0.1) return this.touchMoveX;
    if (this.gamepadConnected) {
      const gp = this.getActiveGamepad();
      if (gp) {
        const ax = Math.abs(gp.axes[0] || 0) > 0.18 ? gp.axes[0] : 0;
        const dpad = (gp.buttons[15]?.pressed ? 1 : 0) - (gp.buttons[14]?.pressed ? 1 : 0);
        if (Math.abs(ax) > 0.18) return ax;
        if (dpad !== 0) return dpad;
      }
    }
    return kb;
  }

  private getMoveY(): number {
    let kb = 0;
    if (this.keysHeld.has('KeyS') || this.keysHeld.has('ArrowDown')) kb += 1;
    if (this.keysHeld.has('KeyW') || this.keysHeld.has('ArrowUp')) kb -= 1;
    if (Math.abs(this.touchMoveY) > 0.1) return this.touchMoveY;
    if (this.gamepadConnected) {
      const gp = this.getActiveGamepad();
      if (gp) {
        const ay = Math.abs(gp.axes[1] || 0) > 0.38 ? gp.axes[1] : 0;
        const dpadY = (gp.buttons[13]?.pressed ? 1 : 0) - (gp.buttons[12]?.pressed ? 1 : 0);
        if (Math.abs(ay) > 0.38) return ay;
        if (dpadY !== 0) return dpadY;
      }
    }
    return kb;
  }

  private handleKeyDown(e: KeyboardEvent): void {
    if (e.repeat) return;
    if (e.code === 'Escape') {
      if (this.running) {
        this.callbacks.onPauseRequest();
      }
      return;
    }

    this.keysHeld.add(e.code);
    if (!this.running || this.paused) return;

    soundEngine.unlock();
    switch (e.code) {
      case 'KeyJ':
      case 'KeyZ':
        this.handleActionPress('light');
        break;
      case 'KeyK':
      case 'KeyX':
        this.handleActionPress('heavy');
        break;
      case 'Space':
      case 'KeyW':
      case 'ArrowUp':
        e.preventDefault();
        this.handleActionPress('jump');
        break;
      case 'ShiftLeft':
      case 'ShiftRight':
      case 'KeyC':
        this.handleActionPress('dodge');
        break;
      case 'KeyL':
      case 'KeyF':
        this.handleActionPress('parry');
        break;
      case 'KeyE':
      case 'KeyU':
        this.handleActionPress('special');
        break;
      case 'KeyR':
        this.handleActionPress('eclipseTrigger');
        break;
      case 'KeyV':
        this.handleActionPress('lockOn');
        break;
      case 'KeyQ':
      case 'Tab':
        e.preventDefault();
        this.handleActionPress('switchWeapon');
        break;
      case 'Digit1':
        this.equipWeaponInRun('sword');
        break;
      case 'Digit2':
        this.equipWeaponInRun('scythe');
        break;
      case 'Digit3':
        this.equipWeaponInRun('dual_blades');
        break;
      case 'Digit4':
        this.equipWeaponInRun('twin_pistols');
        break;
    }
  }

  private handleKeyUp(e: KeyboardEvent): void {
    this.keysHeld.delete(e.code);
  }

  private handleWindowBlur(): void {
    this.keysHeld.clear();
    this.touchMoveX = 0;
    this.touchMoveY = 0;
  }

  private detectGamepadVendor(id: string): GamepadVendor {
    const lower = id.toLowerCase();
    if (
      lower.includes('dualsense') ||
      lower.includes('dualshock') ||
      lower.includes('sony') ||
      lower.includes('054c') ||
      lower.includes('ps4') ||
      lower.includes('ps5') ||
      lower.includes('wireless controller')
    ) {
      return 'playstation';
    }
    if (
      lower.includes('xbox') ||
      lower.includes('xinput') ||
      lower.includes('045e') ||
      lower.includes('microsoft') ||
      lower.includes('360') ||
      lower.includes('series')
    ) {
      return 'xbox';
    }
    return 'generic';
  }

  private triggerRumble(strongMagnitude: number, weakMagnitude: number, duration: number): void {
    if (!this.saveData.settings.gamepadVibration) return;
    const gp = this.getActiveGamepad();
    if (!gp) return;
    const actuator = (gp as Gamepad & {
      vibrationActuator?: {
        playEffect?: (type: string, params: Record<string, number>) => Promise<unknown>;
      };
    }).vibrationActuator;
    if (actuator?.playEffect) {
      actuator
        .playEffect('dual-rumble', {
          startDelay: 0,
          duration,
          weakMagnitude: Math.max(0, Math.min(1, weakMagnitude)),
          strongMagnitude: Math.max(0, Math.min(1, strongMagnitude)),
        })
        .catch(() => {});
    }
  }

  private handleGamepadConnection(): void {
    const gp = this.getActiveGamepad();
    this.gamepadConnected = !!gp;
    this.gamepadVendor = gp ? this.detectGamepadVendor(gp.id) : 'none';
    this.gamepadName = gp ? gp.id : '';
    this.emitHud();
  }

  private getActiveGamepad(): Gamepad | null {
    if (!navigator.getGamepads) return null;
    const pads = navigator.getGamepads();
    for (let i = 0; i < pads.length; i++) {
      if (pads[i] && pads[i]!.connected) return pads[i];
    }
    return null;
  }

  private pollGamepad(): void {
    const gp = this.getActiveGamepad();
    if (!gp) {
      if (this.gamepadConnected) {
        this.gamepadConnected = false;
        this.gamepadVendor = 'none';
        this.gamepadName = '';
      }
      return;
    }
    this.gamepadConnected = true;
    this.gamepadVendor = this.detectGamepadVendor(gp.id);
    this.gamepadName = gp.id;

    const pressedNow = gp.buttons.map((b) => b.pressed || b.value > 0.45);
    const justPressed = (idx: number) => Boolean(pressedNow[idx] && !this.prevGamepadButtons[idx]);

    if (justPressed(0)) this.handleActionPress('jump'); // A / Cross
    if (justPressed(2)) this.handleActionPress('light'); // X / Square
    if (justPressed(3)) this.handleActionPress('heavy'); // Y / Triangle
    if (justPressed(1)) this.handleActionPress('dodge'); // B / Circle
    if (justPressed(4)) this.handleActionPress('parry'); // LB / L1
    if (justPressed(5)) this.handleActionPress('special'); // RB / R1
    if (justPressed(6)) this.handleActionPress('switchWeapon'); // LT / L2
    if (justPressed(7)) this.handleActionPress('eclipseTrigger'); // RT / R2
    if (justPressed(10) || justPressed(11)) this.handleActionPress('lockOn'); // L3 / R3
    if (justPressed(9)) this.callbacks.onPauseRequest(); // Start / Options

    this.prevGamepadButtons = pressedNow;
  }

  private getStyleTitle(rank: StyleRank): string {
    switch (rank) {
      case 'SSS':
        return "SMOKIN' SEXY STYLE!!!";
      case 'SS':
        return 'SICK SKILLS!!';
      case 'S':
        return 'SAVAGE!';
      case 'A':
        return 'APOCALYPTIC';
      case 'B':
        return 'BRUTAL';
      case 'C':
        return 'CRAZY';
      default:
        return 'DISMAL';
    }
  }

  private emitHud(): void {
    const p = this.world.player;
    const biome = BIOMES[this.world.biomeIndex];
    const bossEntity = this.world.enemies.find((e) => e.def.isBoss && e.aiState !== 'dead');
    const cdMult =
      (this.world.activeRelics.includes('shattered_hourglass') ? 0.7 : 1.0) *
      (1 - this.getSkillLevel('skill_reflex') * 0.07);

    this.callbacks.onHudUpdate({
      hp: Math.max(0, Math.ceil(p.hp)),
      maxHp: p.maxHp,
      energy: Math.floor(p.energy),
      maxEnergy: p.maxEnergy,
      weapon: p.weapon,
      weaponLevel: p.weaponLevel,
      oath: this.world.oath,
      roadTier: this.world.roadTier,
      comboCount: this.world.comboCount,
      styleRank: this.world.styleRank,
      styleTitle: this.getStyleTitle(this.world.styleRank),
      stylePoints:
        this.world.styleScore >= 600
          ? Math.min(100, Math.round(this.world.styleScore - 600))
          : Math.round(this.world.styleScore % 100),
      royalCharge: p.royalCharge,
      lastMoveName: this.world.lastMoveName,
      biomeIndex: this.world.biomeIndex,
      biomeId: this.world.biomeId,
      biomeName: biome.name,
      waveIndex: this.world.waveIndex + 1,
      totalWaves: biome.waves.length + 1,
      runShards: this.world.runShards,
      runForgeOre: this.world.runForgeOre,
      runEclipseCores: this.world.runEclipseCores,
      activeRelics: [...this.world.activeRelics],
      parryCooldownPct: Math.min(1, p.parryCooldown / (0.55 * cdMult)),
      specialCooldownPct: Math.min(1, p.specialCooldown / (2.4 * cdMult)),
      dodgeCooldownPct: Math.min(1, p.dodgeCooldown / (0.42 * cdMult)),
      eclipseTriggerActive: p.eclipseTriggerTimer > 0,
      eclipseTriggerCooldownPct: Math.min(1, p.eclipseTriggerCooldown / 12.0),
      switchBurstCooldownPct: Math.min(1, p.switchBurstCooldown / 0.9),
      lockedOn: this.world.lockedTargetId !== null,
      enemiesRemaining:
        this.world.enemies.filter((e) => e.aiState !== 'dead').length + this.pendingReinforcements.length,
      boss: bossEntity
        ? {
            name: bossEntity.def.name,
            title: bossEntity.def.title || 'Boss',
            hp: Math.max(0, Math.ceil(bossEntity.hp)),
            maxHp: bossEntity.maxHp,
            poise: Math.max(0, Math.ceil(bossEntity.poise)),
            maxPoise: bossEntity.maxPoise,
            phase: bossEntity.phase,
            staggered: bossEntity.aiState === 'staggered',
          }
        : null,
      bannerText: this.world.bannerText,
      gamepadConnected: this.gamepadConnected,
      gamepadVendor: this.gamepadVendor,
      gamepadName: this.gamepadName,
      fps: this.currentFps,
      runTimeSec: Math.floor(this.world.runTimeSec),
      perfectParries: this.world.perfectParries,
      perfectDodges: this.world.perfectDodges,
      kills: this.world.kills,
    });
  }
}
