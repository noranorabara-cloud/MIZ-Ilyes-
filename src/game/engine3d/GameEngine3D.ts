import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { soundEngine } from '../audio/SoundEngine';
import type { RunSummary } from '../engine/GameEngine';
import { WEAPONS } from '../data/weapons';
import {
  AttackMoveDef,
  GamepadVendor,
  HudSnapshot,
  InputAction,
  OathModifierId,
  PlayerActionState,
  RoadTier,
  SaveData,
  SlashStyle,
  Stage3DId,
  StyleRank,
  WeaponId,
} from '../types';
import { buildLevel3D, Level3DInstance } from './levels3d';
import {
  animateEnemyRig,
  animatePlayerRig,
  ArticulatedRig,
  buildEnemyRig,
  buildPlayerRig,
  setPlayerRigWeapon,
} from './models3d';
import {
  ENEMY_3D_STATS,
  Enemy3DKind,
  Enemy3DPattern,
  STAGE_3D_ORDER,
  STAGES_3D,
} from './stage3dData';
import { createTextureBundle3D, TextureBundle3D } from './textures3d';
import { VfxManager3D } from './vfx3d';

export interface Engine3DCallbacks {
  onHudUpdate: (hud: HudSnapshot) => void;
  onPauseRequest: () => void;
  onEncounterRewardRequest: () => void;
  onRunVictory: (summary: RunSummary) => void;
  onRunGameOver: (summary: RunSummary) => void;
  onSaveProgress: (
    shardsEarned: number,
    kills: number,
    bestStyleRank: StyleRank,
    bossId: string | null,
    enemyId: string | null,
    clearedStageId: Stage3DId | null,
    roadTier: RoadTier,
    forgeOreEarned?: number,
    eclipseCoresEarned?: number
  ) => void;
}

interface ActiveEnemy3D {
  id: number;
  kind: Enemy3DKind;
  name: string;
  title: string;
  rig: ArticulatedRig;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  yaw: number;
  hp: number;
  maxHp: number;
  poise: number;
  maxPoise: number;
  speed: number;
  radius: number;
  height: number;
  flying: boolean;
  hasShield: boolean;
  isBoss: boolean;
  isClone?: boolean;
  shardReward: number;
  aiState: 'chase' | 'windup' | 'attack' | 'recover' | 'staggered' | 'dead';
  aiTimer: number;
  aiTotalTime: number;
  attackCooldown: number;
  activePattern: Enemy3DPattern | null;
  didHitPlayer: boolean;
  phase: 1 | 2;
  hitFlash: number;
  freezeTimer: number;
  burnTimer: number;
  burnTickTimer: number;
  burnDamage: number;
  patterns: Enemy3DPattern[];
}

const RANK_LADDER: { rank: StyleRank; title: string; mult: number }[] = [
  { rank: 'D', title: 'DISMAL', mult: 1.0 },
  { rank: 'C', title: 'CRUEL', mult: 1.1 },
  { rank: 'B', title: 'BLOODBOUND', mult: 1.25 },
  { rank: 'A', title: 'APOCALYPTIC', mult: 1.45 },
  { rank: 'S', title: 'SAVAGE', mult: 1.7 },
  { rank: 'SS', title: 'SADISTIC', mult: 2.0 },
  { rank: 'SSS', title: 'CRIMSON ECLIPSE', mult: 2.35 },
];

// Pre-allocated scratch vectors for zero GC pressure per frame
const _camDesired = new THREE.Vector3();
const _camTarget = new THREE.Vector3();
const _camDir = new THREE.Vector3();
const _rayHit = new THREE.Vector3();
const _moveForward = new THREE.Vector3();
const _moveRight = new THREE.Vector3();

function detectGamepadVendor(id: string): GamepadVendor {
  const lower = id.toLowerCase();
  if (
    lower.includes('sony') ||
    lower.includes('playstation') ||
    lower.includes('dualsense') ||
    lower.includes('dualshock') ||
    lower.includes('054c')
  ) {
    return 'playstation';
  }
  if (lower.includes('xbox') || lower.includes('microsoft') || lower.includes('xinput') || lower.includes('045e')) {
    return 'xbox';
  }
  return 'generic';
}

export class GameEngine3D {
  private container: HTMLElement;
  private saveData: SaveData;
  private callbacks: Engine3DCallbacks;

  private renderer: THREE.WebGLRenderer;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private pmremGenerator: THREE.PMREMGenerator;
  private envRenderTarget: THREE.WebGLRenderTarget;
  private keyLight: THREE.DirectionalLight;
  private rimLight: THREE.DirectionalLight;
  private hemiLight: THREE.HemisphereLight;
  private textures: TextureBundle3D;
  private vfx: VfxManager3D;

  private isSoftwareGl = false;
  private destroyed = false;
  private running = false;
  private paused = false;
  private rafId: number | null = null;
  private lastFrameMs = performance.now();
  private lastRenderMs = 0;
  private elapsedSec = 0;
  private fpsCounter = 60;
  private fpsAccum = 0;
  private fpsFrames = 0;
  private hudThrottle = 0;

  // Level & Actors
  private stageIndex = 0;
  private stageId: Stage3DId = 'cathedral';
  private roadTier: RoadTier = 'normal';
  private oath: OathModifierId = 'standard';
  private level: Level3DInstance | null = null;
  private playerRig: ArticulatedRig;
  private enemies: ActiveEnemy3D[] = [];
  private nextEnemyId = 1;

  // Multi-chamber progression
  private currentChamberIndex = 0;
  private activatedChambers = new Set<number>();
  private clearedChambers = new Set<number>();
  private pendingRewardAfterChamber = false;

  // Player state
  private px = 0;
  private py = 0;
  private pz = 34;
  private pvx = 0;
  private pvy = 0;
  private pvz = 0;
  private pyaw = Math.PI; // Facing -Z into the cathedral/castle
  private grounded = true;
  private hp = 120;
  private maxHp = 120;
  private energy = 60;
  private maxEnergy = 100;
  private weapon: WeaponId = 'sword';
  private actionState: PlayerActionState = 'idle';
  private currentMove: AttackMoveDef | null = null;
  private moveElapsed = 0;
  private moveHitsApplied = 0;
  private moveHitIds = new Set<number>();
  private queuedLight = false;
  private queuedHeavy = false;
  private dodgeTimer = 0;
  private dodgeCooldown = 0;
  private invulnTimer = 0;
  private parryTimer = 0;
  private parryCooldown = 0;
  private hitStunTimer = 0;
  private specialCooldown = 0;
  private switchBurstCooldown = 0;
  private eclipseActive = false;
  private eclipseTimer = 0;
  private eclipseCooldown = 0;
  private undyingUsed = false;
  private doubleJumpReady = true;
  private lastSlashStyle: SlashStyle = 'diagonal_down';
  private postAttackTimer = 0;
  private postAttackFromLight = false;
  private afterimageSpawnTimer = 0;
  private moveInputDirX = 0;
  private moveInputDirY = 0;

  // Camera state
  private camYaw = Math.PI; // Behind player looking -Z
  private camPitch = 0.28;
  private camDist = 6.4;
  private camFovOffset = 0;
  private shakeTrauma = 0;
  private hitstopTimer = 0;
  private slowMoTimer = 0;
  private lockTargetId: number | null = null;

  // Run telemetry
  private comboCount = 0;
  private comboDecayTimer = 0;
  private stylePoints = 0;
  private styleRankIndex = 0;
  private bestStyleRank: StyleRank = 'D';
  private royalCharge = 0;
  private lastMoveName = '';
  private recentMoves: string[] = [];
  private runShards = 0;
  private runForgeOre = 0;
  private runEclipseCores = 0;
  private kills = 0;
  private perfectParries = 0;
  private perfectDodges = 0;
  private runTimeSec = 0;
  private activeRelics: string[] = [];
  private bannerText: string | null = null;
  private bannerTimer = 0;

  // Input state
  private keys = new Set<string>();
  private touchMoveX = 0;
  private touchMoveY = 0;
  private touchLookYawDelta = 0;
  private touchLookPitchDelta = 0;
  private prevGamepadButtons: boolean[] = [];
  private gamepadConnected = false;
  private gamepadVendor: GamepadVendor = 'none';
  private gamepadName = '';
  private pointerDragging = false;
  private lastPointerX = 0;
  private lastPointerY = 0;

  // Bound event listeners
  private onResizeBound = () => this.handleResize();
  private onKeyDownBound = (e: KeyboardEvent) => this.handleKeyDown(e);
  private onKeyUpBound = (e: KeyboardEvent) => this.handleKeyUp(e);
  private onMouseDownBound = (e: MouseEvent) => this.handleMouseDown(e);
  private onMouseMoveBound = (e: MouseEvent) => this.handleMouseMove(e);
  private onMouseUpBound = () => {
    this.pointerDragging = false;
  };
  private onWheelBound = (e: WheelEvent) => {
    this.camDist = Math.max(4.2, Math.min(9.5, this.camDist + e.deltaY * 0.004));
  };
  private onContextMenuBound = (e: MouseEvent) => e.preventDefault();
  private onContextLostBound = (e: Event) => {
    e.preventDefault();
    this.paused = true;
  };
  private onContextRestoredBound = () => {
    if (this.running) this.paused = false;
  };

  constructor(container: HTMLElement, saveData: SaveData, callbacks: Engine3DCallbacks) {
    this.container = container;
    this.saveData = saveData;
    this.callbacks = callbacks;
    this.weapon = saveData.equippedWeapon || 'sword';
    this.camDist = saveData.settings.cameraDistance3D ?? 6.4;

    // 1. Probe WebGL & Renderer setup (strictly handles software WebGL fallback cleanly)
    const testCanvas = document.createElement('canvas');
    const gl = testCanvas.getContext('webgl2') || testCanvas.getContext('webgl');
    let rendererName = '';
    if (gl) {
      const dbg = gl.getExtension('WEBGL_debug_renderer_info');
      if (dbg) {
        rendererName = String(gl.getParameter(dbg.UNMASKED_RENDERER_WEBGL) || '');
      }
    }
    this.isSoftwareGl = /swiftshader|llvmpipe|softpipe|mesa|software/i.test(rendererName);

    this.renderer = new THREE.WebGLRenderer({
      antialias: !this.isSoftwareGl && saveData.settings.quality !== 'low',
      powerPreference: 'high-performance',
      alpha: false,
    });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.04;
    this.renderer.shadowMap.enabled = !this.isSoftwareGl && saveData.settings.quality !== 'low';
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.applyQualityPixelRatio();

    this.renderer.domElement.style.display = 'block';
    this.renderer.domElement.style.width = '100%';
    this.renderer.domElement.style.height = '100%';
    this.container.appendChild(this.renderer.domElement);

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color('#090611');

    const w = Math.max(1, container.clientWidth);
    const h = Math.max(1, container.clientHeight);
    this.camera = new THREE.PerspectiveCamera(58, w / h, 0.18, 160);
    this.renderer.setSize(w, h, false);

    // Environment reflection IBL via RoomEnvironment (subtle intensity for gothic shadows)
    this.pmremGenerator = new THREE.PMREMGenerator(this.renderer);
    const roomEnv = new RoomEnvironment();
    this.envRenderTarget = this.pmremGenerator.fromScene(roomEnv, 0.04);
    roomEnv.dispose();
    this.scene.environment = this.envRenderTarget.texture;
    this.scene.environmentIntensity = 0.44;

    // Moody DMC4/5 & Dark Souls Three-Point Lighting Rig
    this.hemiLight = new THREE.HemisphereLight('#43335e', '#14090c', 0.48);
    this.scene.add(this.hemiLight);

    this.keyLight = new THREE.DirectionalLight('#ffeadb', 1.56);
    this.keyLight.position.set(14, 24, 16);
    this.keyLight.castShadow = !this.isSoftwareGl && saveData.settings.quality !== 'low';
    const shSize = saveData.settings.quality === 'ultra' ? 2048 : 1024;
    this.keyLight.shadow.mapSize.set(shSize, shSize);
    this.keyLight.shadow.camera.near = 2;
    this.keyLight.shadow.camera.far = 70;
    const frustum = 22;
    this.keyLight.shadow.camera.left = -frustum;
    this.keyLight.shadow.camera.right = frustum;
    this.keyLight.shadow.camera.top = frustum;
    this.keyLight.shadow.camera.bottom = -frustum;
    this.keyLight.shadow.bias = -0.0008;
    this.scene.add(this.keyLight);
    this.scene.add(this.keyLight.target);

    // Cool moonlight rim light opposite key light to carve Kaelen & demons sharply out of shadow
    this.rimLight = new THREE.DirectionalLight('#7dd3fc', 1.25);
    this.rimLight.position.set(-14, 12, -18);
    this.rimLight.castShadow = false;
    this.scene.add(this.rimLight);
    this.scene.add(this.rimLight.target);

    this.textures = createTextureBundle3D(this.renderer.capabilities.getMaxAnisotropy());
    this.vfx = new VfxManager3D(this.scene);

    // Player articulated rig with leather coat textures & beveled weapons
    this.playerRig = buildPlayerRig(this.textures.contactShadow, this.textures);
    setPlayerRigWeapon(this.playerRig, this.weapon);
    this.scene.add(this.playerRig.root);

    // Events
    window.addEventListener('resize', this.onResizeBound);
    window.addEventListener('keydown', this.onKeyDownBound);
    window.addEventListener('keyup', this.onKeyUpBound);
    this.renderer.domElement.addEventListener('mousedown', this.onMouseDownBound);
    window.addEventListener('mousemove', this.onMouseMoveBound);
    window.addEventListener('mouseup', this.onMouseUpBound);
    this.renderer.domElement.addEventListener('wheel', this.onWheelBound, { passive: true });
    this.renderer.domElement.addEventListener('contextmenu', this.onContextMenuBound);
    this.renderer.domElement.addEventListener('webglcontextlost', this.onContextLostBound);
    this.renderer.domElement.addEventListener('webglcontextrestored', this.onContextRestoredBound);

    this.startLoop();
  }

  private applyQualityPixelRatio(): void {
    const q = this.saveData.settings.quality;
    const resScale = this.saveData.settings.resolutionScale ?? 1.25;
    if (this.isSoftwareGl) {
      this.renderer.setPixelRatio(1);
      return;
    }
    const maxDpr = q === 'low' ? 1.0 : q === 'medium' ? 1.35 : q === 'high' ? 1.75 : 2.0;
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, maxDpr, resScale));
  }

  public updateSaveData(nextSave: SaveData): void {
    this.saveData = nextSave;
    this.applyQualityPixelRatio();
    if (nextSave.settings.cameraDistance3D) {
      this.camDist = nextSave.settings.cameraDistance3D;
    }
    const allowShadows = !this.isSoftwareGl && nextSave.settings.quality !== 'low';
    this.renderer.shadowMap.enabled = allowShadows;
    this.keyLight.castShadow = allowShadows;
  }

  public startNewRun(
    stageIndex: number,
    oath: OathModifierId = 'standard',
    roadTier: RoadTier = 'normal'
  ): void {
    this.stageIndex = Math.max(0, Math.min(STAGE_3D_ORDER.length - 1, stageIndex));
    this.stageId = STAGE_3D_ORDER[this.stageIndex];
    this.oath = oath;
    this.roadTier = roadTier;

    this.clearLevelAndEnemies();

    const def = STAGES_3D[this.stageId];
    this.scene.background = new THREE.Color(def.fogColor);
    this.scene.fog = new THREE.Fog(def.fogColor, def.fogNear, def.fogFar);
    this.hemiLight.color.set(def.ambientSky);
    this.hemiLight.groundColor.set(def.ambientGround);
    this.keyLight.color.set(def.keyLightColor);

    this.level = buildLevel3D(
      this.stageId,
      this.textures,
      this.saveData.settings.ambientParticles,
      this.saveData.settings.volumetricRays
    );
    this.scene.add(this.level.root);

    // Compute player stats from upgrades & skill tree
    const coreRank = this.saveData.skillNodes?.skill_core || 0;
    const vitRank = Math.max(
      this.saveData.upgrades?.vitality || 0,
      this.saveData.skillNodes?.skill_vitality || 0
    );
    this.maxHp = 120 + coreRank * 15 + vitRank * 24;
    this.hp = this.maxHp;
    const focusRank = Math.max(
      this.saveData.upgrades?.focus || 0,
      this.saveData.skillNodes?.skill_focus || 0
    );
    const awakRank = this.saveData.skillNodes?.skill_awakening || 0;
    const hasVoidflow = (this.saveData.equippedRunes || []).includes('rune_voidflow');
    this.maxEnergy = 100 + focusRank * 18;
    this.energy = Math.min(this.maxEnergy, 35 + (hasVoidflow ? 25 : 0) + awakRank * 20);
    this.weapon = this.saveData.equippedWeapon || 'sword';
    setPlayerRigWeapon(this.playerRig, this.weapon);

    // Reset position & state
    this.px = def.spawnPoint[0];
    this.py = def.spawnPoint[1];
    this.pz = def.spawnPoint[2];
    this.pvx = 0;
    this.pvy = 0;
    this.pvz = 0;
    this.pyaw = Math.PI;
    this.camYaw = Math.PI;
    this.camPitch = 0.28;
    this.grounded = true;
    this.actionState = 'idle';
    this.currentMove = null;
    this.dodgeTimer = 0;
    this.parryTimer = 0;
    this.invulnTimer = 0;
    this.hitStunTimer = 0;
    this.switchBurstCooldown = 0;
    this.eclipseActive = false;
    this.eclipseTimer = 0;
    this.eclipseCooldown = 0;
    this.undyingUsed = false;
    this.lockTargetId = null;
    this.postAttackTimer = 0;
    this.postAttackFromLight = false;
    this.slowMoTimer = 0;
    this.camFovOffset = 0;

    this.currentChamberIndex = 0;
    this.activatedChambers.clear();
    this.clearedChambers.clear();
    this.pendingRewardAfterChamber = false;
    this.comboCount = 0;
    this.comboDecayTimer = 0;
    this.stylePoints = 0;
    this.styleRankIndex = 0;
    this.bestStyleRank = 'D';
    this.royalCharge = 0;
    this.runShards = 0;
    this.runForgeOre = 0;
    this.runEclipseCores = 0;
    this.kills = 0;
    this.perfectParries = 0;
    this.perfectDodges = 0;
    this.runTimeSec = 0;
    this.activeRelics = [];
    this.recentMoves = [];

    this.running = true;
    this.paused = false;
    soundEngine.setMusicMode('combat');
    this.activateChamber(0);
    this.emitHud();
  }

  private clearLevelAndEnemies(): void {
    this.vfx.clearTransient();
    for (const e of this.enemies) {
      this.scene.remove(e.rig.root);
      e.rig.dispose();
    }
    this.enemies = [];
    if (this.level) {
      this.scene.remove(this.level.root);
      this.level.dispose();
      this.level = null;
    }
  }

  public pause(): void {
    this.paused = true;
  }

  public resume(): void {
    this.paused = false;
    this.lastFrameMs = performance.now();
  }

  public stop(): void {
    this.running = false;
    this.paused = false;
    this.clearLevelAndEnemies();
  }

  public setTouchMove(x: number, y: number): void {
    this.touchMoveX = x;
    this.touchMoveY = y;
  }

  public addCameraDelta(dx: number, dy: number): void {
    const sens = (this.saveData.settings.cameraSensitivity3D ?? 1.0) * 0.0055;
    const invertY = this.saveData.settings.invertCameraY3D ? -1 : 1;
    this.camYaw -= dx * sens;
    this.camPitch = Math.max(-0.1, Math.min(1.05, this.camPitch + dy * sens * invertY));
  }

  public equipWeaponInRun(weapon: WeaponId): void {
    if (this.weapon === weapon) return;
    const wasMidAttack = this.actionState === 'attack' || this.actionState === 'counter';
    this.weapon = weapon;
    this.currentMove = null;
    this.queuedLight = false;
    this.queuedHeavy = false;
    this.actionState = this.grounded ? 'idle' : 'fall';
    setPlayerRigWeapon(this.playerRig, weapon);

    if (wasMidAttack) {
      this.vfx.spawnAfterimage(this.px, this.py, this.pz, this.pyaw, WEAPONS[weapon].accentColor);
      this.registerStyleHit(`Switch Cancel · ${WEAPONS[weapon].name}`, false, false);
    } else if (this.comboCount > 0) {
      this.registerStyleHit(`Swap · ${WEAPONS[weapon].name}`, false, false);
    }

    if (this.switchBurstCooldown <= 0) {
      this.switchBurstCooldown = 0.9;
      this.triggerWeaponSwitchBurst(weapon, this.saveData.weaponLevels?.[weapon] ?? 1);
    } else {
      soundEngine.playUiClick(true);
      this.vfx.spawnRing(this.px, this.py, this.pz, WEAPONS[weapon].accentColor, 0.4, 1.5, 0.25);
    }
    this.emitHud();
  }

  private triggerWeaponSwitchBurst(weapon: WeaponId, wRank: number): void {
    const elemRank = this.saveData.skillNodes?.skill_elemental || 0;
    const elemMult = 1 + elemRank * 0.18 + (wRank - 1) * 0.08;

    if (weapon === 'scythe') {
      // Abyssal Vortex Pull: draws nearby enemies toward Kaelen!
      const radius = 7.8 + elemRank * 0.75;
      const dmg = Math.round(15 * elemMult);
      soundEngine.playVortexPull();
      this.vfx.spawnRing(this.px, this.py, this.pz, '#c084fc', radius * 0.78, 0.65, 0.42);
      this.vfx.spawnCombatLight(this.px, this.py + 1.2, this.pz, '#a855f7', 7.5, 13, 0.34);
      this.vfx.spawnHitBurst(this.px, this.py + 1.0, this.pz, '#c084fc', 12);
      this.showBanner('ABYSSAL VORTEX PULL!', 1.25);

      for (const e of [...this.enemies]) {
        if (e.aiState === 'dead') continue;
        const dx = this.px - e.x;
        const dz = this.pz - e.z;
        const dist = Math.hypot(dx, dz);
        if (dist <= radius) {
          this.vfx.spawnSnatchWire(this.px, this.py + 1.1, this.pz, e.x, e.y + e.height * 0.5, e.z, '#c084fc');
          if (!e.isBoss && dist > 1.3) {
            e.vx = (dx / Math.max(0.1, dist)) * Math.min(18, dist * 3.8);
            e.vz = (dz / Math.max(0.1, dist)) * Math.min(18, dist * 3.8);
            e.vy = Math.max(e.vy, 3.2);
          }
          this.applyDamageToEnemy(e, dmg, 16);
        }
      }
      this.registerStyleHit('Abyssal Vortex', false, true);
    } else if (weapon === 'dual_blades') {
      // Frost Nova: freezes nearby enemies solid!
      const radius = 6.4 + elemRank * 0.65;
      const dmg = Math.round(13 * elemMult);
      soundEngine.playIceFreeze();
      this.vfx.spawnRing(this.px, this.py, this.pz, '#38bdf8', 0.5, radius * 0.72, 0.42);
      this.vfx.spawnCombatLight(this.px, this.py + 1.2, this.pz, '#38bdf8', 8.0, 12, 0.36);
      this.vfx.spawnHitBurst(this.px, this.py + 1.0, this.pz, '#bae6fd', 12);
      this.showBanner('FROST NOVA · ENEMIES FROZEN!', 1.3);

      for (const e of [...this.enemies]) {
        if (e.aiState === 'dead') continue;
        const dist = Math.hypot(e.x - this.px, e.z - this.pz);
        if (dist <= radius) {
          e.freezeTimer = e.isBoss ? 1.4 + elemRank * 0.16 : 3.0 + elemRank * 0.36;
          e.vx = 0;
          e.vz = 0;
          e.activePattern = null;
          if (e.aiState === 'windup' || e.aiState === 'attack') {
            e.aiState = 'chase';
          }
          this.vfx.spawnHitBurst(e.x, e.y + e.height * 0.55, e.z, '#7dd3fc', 8);
          this.applyDamageToEnemy(e, dmg, 14);
        }
      }
      this.registerStyleHit('Frost Nova', false, true);
    } else if (weapon === 'sword') {
      // Crimson Flame Cleave: explosive fire shockwave + Burning DoT!
      const radius = 6.2 + elemRank * 0.65;
      const dmg = Math.round(25 * elemMult);
      const dotDmg = Math.round(9 + elemRank * 3 + (wRank - 1) * 2);
      soundEngine.playFireBurst();
      this.vfx.spawnRing(this.px, this.py, this.pz, '#fb923c', 0.45, radius * 0.78, 0.38);
      this.vfx.spawnRing(this.px, this.py + 0.35, this.pz, '#ef4444', 0.35, radius * 0.55, 0.3);
      this.vfx.spawnCombatLight(this.px, this.py + 1.3, this.pz, '#f97316', 9.5, 14, 0.36);
      this.vfx.spawnHitBurst(this.px, this.py + 1.0, this.pz, '#fb923c', 12);
      this.shakeTrauma = Math.min(1, this.shakeTrauma + 0.35);
      this.showBanner('CRIMSON FLAME CLEAVE!', 1.3);

      for (const e of [...this.enemies]) {
        if (e.aiState === 'dead') continue;
        const dx = e.x - this.px;
        const dz = e.z - this.pz;
        const dist = Math.hypot(dx, dz);
        if (dist <= radius) {
          e.burnTimer = 4.4 + elemRank * 0.5;
          e.burnTickTimer = 0.65;
          e.burnDamage = dotDmg;
          const kb = e.isBoss ? 2.2 : 6.2;
          if (dist > 0.1) {
            e.vx += (dx / dist) * kb;
            e.vz += (dz / dist) * kb;
          }
          this.vfx.spawnHitBurst(e.x, e.y + e.height * 0.55, e.z, '#fb923c', 8);
          this.applyDamageToEnemy(e, dmg, 20);
        }
      }
      this.registerStyleHit('Flame Cleave', false, true);
    } else {
      // Twin Pistols: 360° Snap Volley auto-targeting nearby foes!
      soundEngine.playGunshot(true);
      this.vfx.spawnRing(this.px, this.py + 0.85, this.pz, '#fbbf24', 0.35, 2.8, 0.28);
      this.vfx.spawnCombatLight(this.px, this.py + 1.25, this.pz, '#fbbf24', 7.5, 12, 0.24);
      this.showBanner('SNAP VOLLEY · NOCTURNE & IVORY!', 1.25);

      const targets = this.enemies
        .filter((e) => e.aiState !== 'dead')
        .sort((a, b) => Math.hypot(a.x - this.px, a.z - this.pz) - Math.hypot(b.x - this.px, b.z - this.pz));
      const gunnerMult = 1 + (this.saveData.skillNodes?.skill_gunner || 0) * 0.14 + (wRank - 1) * 0.1;
      const dmg = Math.round(15 * gunnerMult * (1 + elemRank * 0.12));

      for (let i = 0; i < 6; i++) {
        const tgt = targets.length > 0 ? targets[i % targets.length] : null;
        let dirX = Math.sin(this.pyaw + (i - 2.5) * 0.34);
        let dirY = 0;
        let dirZ = Math.cos(this.pyaw + (i - 2.5) * 0.34);
        if (tgt) {
          const dx = tgt.x - this.px;
          const dy = tgt.y + tgt.height * 0.52 - (this.py + 1.2);
          const dz = tgt.z - this.pz;
          const len = Math.max(0.1, Math.hypot(dx, dy, dz));
          dirX = dx / len;
          dirY = dy / len;
          dirZ = dz / len;
        }
        this.vfx.spawnProjectile({
          x: this.px + dirX * 0.75,
          y: this.py + 1.2,
          z: this.pz + dirZ * 0.75,
          vx: dirX * 29,
          vy: dirY * 29,
          vz: dirZ * 29,
          radius: 0.48,
          damage: dmg,
          color: i % 2 === 0 ? '#f8fafc' : '#fbbf24',
          fromPlayer: true,
          parryable: false,
          isBullet: true,
          homingTargetId: tgt?.id,
          life: 1.0,
        });
      }
      this.registerStyleHit('Snap Volley', false, true);
    }
  }

  public applyRelicReward(relicId: string): void {
    if (relicId === 'shrine_heal') {
      this.hp = Math.min(this.maxHp, this.hp + 45);
    } else if (!this.activeRelics.includes(relicId)) {
      this.activeRelics.push(relicId);
      if (relicId === 'relic_blood_chalice' || relicId === 'blood_chalice') {
        this.maxHp += 25;
        this.hp = Math.min(this.maxHp, this.hp + 25);
      }
    }
    this.paused = false;
    this.lastFrameMs = performance.now();
    this.emitHud();
  }

  public triggerAction(action: InputAction): void {
    if (!this.running || this.paused || this.actionState === 'dead') return;

    if (action === 'switchWeapon') {
      const order: WeaponId[] = ['sword', 'scythe', 'dual_blades', 'twin_pistols'];
      const unlocked = order.filter((w) => (this.saveData.unlockedWeapons || order).includes(w));
      const pool = unlocked.length > 0 ? unlocked : order;
      const next = pool[(pool.indexOf(this.weapon) + 1) % pool.length];
      this.equipWeaponInRun(next);
      return;
    }

    if (action === 'lockOn') {
      this.toggleLockOn();
      return;
    }

    if (action === 'eclipseTrigger') {
      if (!this.eclipseActive && this.eclipseCooldown <= 0 && this.energy >= 50) {
        const awakRank = this.saveData.skillNodes?.skill_awakening || 0;
        this.eclipseActive = true;
        this.eclipseTimer = 10.5 * (1 + awakRank * 0.35);
        this.eclipseCooldown = 16;
        this.energy = Math.max(0, this.energy - 50);
        this.hp = Math.min(this.maxHp, this.hp + 22);
        this.invulnTimer = Math.max(this.invulnTimer, 0.85);
        this.vfx.spawnRing(this.px, this.py, this.pz, '#e11d48', 0.4, 4.5, 0.45);
        this.vfx.spawnCombatLight(this.px, this.py + 1.4, this.pz, '#e11d48', 10, 15, 0.42);
        this.shakeTrauma = Math.min(1, this.shakeTrauma + 0.55);
        soundEngine.playStagger();
      }
      return;
    }

    if (action === 'jump') {
      if (this.grounded) {
        this.pvy = 9.4;
        this.grounded = false;
        this.doubleJumpReady = true;
        this.currentMove = null;
        this.actionState = 'jump';
        soundEngine.playDodge(false);
      } else {
        // DMC5 ENEMY STEP: Bounce off any nearby airborne or close enemy to reset air combo & double jump!
        const stepTarget = this.enemies.find(
          (e) =>
            e.aiState !== 'dead' &&
            Math.hypot(e.x - this.px, e.z - this.pz) <= e.radius + 1.55 &&
            Math.abs(this.py - e.y) <= e.height + 0.85
        );
        if (stepTarget) {
          this.pvy = 9.8;
          this.doubleJumpReady = true;
          this.currentMove = null;
          this.actionState = 'jump';
          this.vfx.spawnRing(this.px, this.py, this.pz, '#fbbf24', 0.3, 1.85, 0.24);
          this.registerStyleHit('Enemy Step');
          this.lastMoveName = 'Enemy Step!';
          soundEngine.playDodge(true);
        } else if (this.doubleJumpReady) {
          this.pvy = 8.6;
          this.doubleJumpReady = false;
          this.currentMove = null;
          this.actionState = 'jump';
          this.vfx.spawnRing(this.px, this.py, this.pz, '#38bdf8', 0.3, 1.45, 0.22);
          soundEngine.playDodge(false);
        }
      }
      return;
    }

    if (action === 'dodge') {
      if (this.dodgeCooldown <= 0 && this.hitStunTimer <= 0) {
        this.currentMove = null;
        this.actionState = 'dodge';
        this.dodgeTimer = 0.28;
        this.dodgeCooldown = 0.48;
        this.invulnTimer = 0.34;
        this.afterimageSpawnTimer = 0;
        const speed = 16.5;
        this.pvx = Math.sin(this.pyaw) * speed;
        this.pvz = Math.cos(this.pyaw) * speed;
        this.camFovOffset = 5.5;
        this.vfx.spawnAfterimage(this.px, this.py, this.pz, this.pyaw, this.eclipseActive ? '#fb7185' : '#7dd3fc');
        this.vfx.spawnRing(this.px, this.py, this.pz, '#7dd3fc', 0.35, 1.8, 0.22);
        soundEngine.playDodge(false);
      }
      return;
    }

    if (action === 'parry') {
      if (this.parryCooldown <= 0 && this.hitStunTimer <= 0) {
        this.currentMove = null;
        this.actionState = 'parry';
        this.parryTimer = 0.34;
        this.parryCooldown = 0.6;
        this.vfx.spawnRing(this.px, this.py + 0.9, this.pz, '#fde047', 0.25, 1.3, 0.22);
        soundEngine.playUiClick(false);
      }
      return;
    }

    if (action === 'special') {
      const def = WEAPONS[this.weapon];
      const spMove = def.moves[def.specialMove];
      if (spMove && this.specialCooldown <= 0 && this.energy >= spMove.energyCost) {
        this.energy -= spMove.energyCost;
        this.specialCooldown = 2.6;
        this.startMove(spMove);
      }
      return;
    }

    if (action === 'light') {
      this.handleAttackInput('light');
      return;
    }

    if (action === 'heavy') {
      this.handleAttackInput('heavy');
    }
  }

  private handleAttackInput(kind: 'light' | 'heavy'): void {
    if (this.hitStunTimer > 0) return;
    const def = WEAPONS[this.weapon];

    if (this.actionState === 'attack' && this.currentMove) {
      const canCancel = this.moveElapsed >= this.currentMove.cancelableAfter;
      const nextId = kind === 'light' ? this.currentMove.nextLight : this.currentMove.nextHeavy;
      if (nextId && def.moves[nextId]) {
        if (canCancel) {
          this.startMove(def.moves[nextId]);
        } else if (kind === 'light') {
          this.queuedLight = true;
        } else {
          this.queuedHeavy = true;
        }
      }
      return;
    }

    if (!this.grounded) {
      const moveId = kind === 'light' ? def.airLightStart : def.airHeavyStart;
      if (def.moves[moveId]) this.startMove(def.moves[moveId]);
      return;
    }

    // DMC5 Delay / Pause Combo: pause briefly (0.14s–0.44s) after a ground Light hit then tap Light for Million Stab / Flurry!
    if (
      kind === 'light' &&
      this.grounded &&
      this.postAttackFromLight &&
      this.postAttackTimer > 0 &&
      this.postAttackTimer <= 0.31
    ) {
      this.postAttackTimer = 0;
      const millionStab: AttackMoveDef = {
        id: `${this.weapon}_million_stab`,
        name: this.weapon === 'scythe' ? 'Tempest Shred' : 'Million Stab',
        weapon: this.weapon,
        category: 'light',
        startup: 0.05,
        active: 0.24,
        recovery: 0.18,
        damageMult: 2.1,
        staggerDamage: 38,
        hitCount: 5,
        knockbackX: 250,
        knockbackY: -90,
        lungeX: 310,
        lungeY: 0,
        hitboxOffsetX: 60,
        hitboxOffsetY: -46,
        hitboxW: 118,
        hitboxH: 72,
        hitstop: 0.055,
        shake: 6.5,
        energyGain: 16,
        energyCost: 0,
        slashStyle: 'flurry',
        slashColor: def.accentColor,
        cancelableAfter: 0.45,
        isFinisher: true,
      };
      this.startMove(millionStab);
      return;
    }

    if (this.actionState === 'dodge') {
      if (def.moves[def.dashAttack]) this.startMove(def.moves[def.dashAttack]);
      return;
    }

    // DMC5 Directional Lock-On Moves (Stinger = Lock/Forward+Heavy, High Time = Back/F+Heavy)
    if (kind === 'heavy') {
      const locked = this.lockTargetId !== null ? this.getBestAttackTarget(18) : null;
      let towardDot = 0;
      if (locked && (Math.abs(this.moveInputDirX) > 0.15 || Math.abs(this.moveInputDirY) > 0.15)) {
        _moveForward.set(-Math.sin(this.camYaw), 0, -Math.cos(this.camYaw)).normalize();
        _moveRight.set(Math.cos(this.camYaw), 0, -Math.sin(this.camYaw)).normalize();
        const wx = _moveForward.x * -this.moveInputDirY + _moveRight.x * this.moveInputDirX;
        const wz = _moveForward.z * -this.moveInputDirY + _moveRight.z * this.moveInputDirX;
        const tdx = locked.x - this.px;
        const tdz = locked.z - this.pz;
        const td = Math.hypot(tdx, tdz) || 1;
        const wd = Math.hypot(wx, wz) || 1;
        towardDot = (wx / wd) * (tdx / td) + (wz / wd) * (tdz / td);
      }

      // Back + Heavy OR F/Shift + Heavy => High Time Launcher!
      if (
        this.keys.has('KeyF') ||
        this.keys.has('ShiftLeft') ||
        (locked && towardDot < -0.45)
      ) {
        if (def.moves[def.launcherMove]) {
          this.startMove(def.moves[def.launcherMove]);
          return;
        }
      }

      // Forward + Heavy (when locked or chasing distant target) => Stinger Piercing Lunge!
      if (locked && (towardDot > 0.45 || Math.hypot(locked.x - this.px, locked.z - this.pz) > 3.2)) {
        if (def.moves[def.dashAttack]) {
          this.startMove(def.moves[def.dashAttack]);
          return;
        }
      }
    }

    const startId = kind === 'light' ? def.groundLightStart : def.groundHeavyStart;
    if (def.moves[startId]) this.startMove(def.moves[startId]);
  }

  private startMove(move: AttackMoveDef): void {
    this.currentMove = move;
    this.actionState = 'attack';
    this.moveElapsed = 0;
    this.moveHitsApplied = 0;
    this.moveHitIds.clear();
    this.queuedLight = false;
    this.queuedHeavy = false;
    this.postAttackTimer = 0;
    this.lastSlashStyle = move.slashStyle;
    this.lastMoveName = move.name;

    // Auto-orient toward locked target or closest enemy within 10m
    const target = this.getBestAttackTarget(10);
    if (target) {
      this.pyaw = Math.atan2(target.x - this.px, target.z - this.pz);
    }

    const lunge = (move.lungeX / 120) * 1.15;
    if (lunge !== 0) {
      this.pvx = Math.sin(this.pyaw) * lunge;
      this.pvz = Math.cos(this.pyaw) * lunge;
    }
    if (move.slashStyle === 'thrust' || move.slashStyle === 'void_sever') {
      this.camFovOffset = 4.8;
      this.vfx.spawnAfterimage(this.px, this.py, this.pz, this.pyaw, move.slashColor);
    }

    // DMC5 Snatch / Wire Pull on pull_hook or long-range special!
    if (
      target &&
      (move.slashStyle === 'pull_hook' ||
        (move.category === 'special' && Math.hypot(target.x - this.px, target.z - this.pz) > 3.4))
    ) {
      const dist = Math.hypot(target.x - this.px, target.z - this.pz);
      if (dist > 2.2) {
        this.vfx.spawnSnatchWire(
          this.px,
          this.py + 1.15,
          this.pz,
          target.x,
          target.y + target.height * 0.5,
          target.z,
          move.slashColor
        );
        if (target.isBoss) {
          // Pull Kaelen swiftly toward the boss!
          const pullDist = dist - 1.9;
          this.pvx = Math.sin(this.pyaw) * Math.min(18, pullDist * 4.5);
          this.pvz = Math.cos(this.pyaw) * Math.min(18, pullDist * 4.5);
        } else {
          // Snatch enemy straight to Kaelen!
          target.vx = ((this.px - target.x) / dist) * Math.min(16, dist * 4.0);
          target.vz = ((this.pz - target.z) / dist) * Math.min(16, dist * 4.0);
          if (!this.grounded) target.vy = Math.max(target.vy, 5.2);
        }
      }
    }

    if (move.lungeY < 0) {
      this.pvy = Math.min(8.8, Math.abs(move.lungeY) * 0.0155);
      this.grounded = false;
    } else if (move.lungeY > 0) {
      this.pvy = -12.5;
    }

    soundEngine.playSwing(move.weapon, move.category === 'heavy' || move.category === 'special');
  }

  private toggleLockOn(): void {
    if (this.lockTargetId !== null) {
      const stillAlive = this.enemies.some((e) => e.id === this.lockTargetId && e.aiState !== 'dead');
      if (stillAlive) {
        this.lockTargetId = null;
        this.vfx.lockReticle.visible = false;
        return;
      }
    }
    let best: ActiveEnemy3D | null = null;
    let bestDist = 24;
    for (const e of this.enemies) {
      if (e.aiState === 'dead') continue;
      const d = Math.hypot(e.x - this.px, e.z - this.pz);
      if (d < bestDist) {
        bestDist = d;
        best = e;
      }
    }
    this.lockTargetId = best ? best.id : null;
  }

  private getBestAttackTarget(maxRange: number): ActiveEnemy3D | null {
    if (this.lockTargetId !== null) {
      const locked = this.enemies.find((e) => e.id === this.lockTargetId && e.aiState !== 'dead');
      if (locked && Math.hypot(locked.x - this.px, locked.z - this.pz) <= maxRange * 1.4) {
        return locked;
      }
    }
    let best: ActiveEnemy3D | null = null;
    let bestDist = maxRange;
    for (const e of this.enemies) {
      if (e.aiState === 'dead') continue;
      const d = Math.hypot(e.x - this.px, e.z - this.pz);
      if (d < bestDist) {
        bestDist = d;
        best = e;
      }
    }
    return best;
  }

  private activateChamber(index: number): void {
    if (this.activatedChambers.has(index)) return;
    const def = STAGES_3D[this.stageId];
    const ch = def.chambers[index];
    if (!ch) return;

    this.activatedChambers.add(index);
    this.currentChamberIndex = index;
    this.showBanner(ch.name, 2.8);

    if (ch.isBossChamber) {
      soundEngine.setMusicMode('boss');
    }

    const isNightmare = this.roadTier === 'nightmare';
    const isBloodMoon = this.oath === 'blood_moon';
    const spawnList = [...ch.enemies];
    if (isNightmare && !ch.isBossChamber) {
      spawnList.push('thrall', ch.enemies[0] === 'blood_hound' ? 'blood_hound' : 'acolyte');
    }

    spawnList.forEach((kind, i) => {
      const angle = (i / Math.max(1, spawnList.length)) * Math.PI * 2;
      const rad = ch.isBossChamber ? 0 : 4.2 + (i % 2) * 1.8;
      const sx = ch.arenaCenter[0] + Math.sin(angle) * rad;
      const sz = ch.arenaCenter[2] - (ch.isBossChamber ? 4 : Math.cos(angle) * rad);
      this.spawnEnemy(kind, sx, sz, isNightmare, isBloodMoon);
    });
  }

  private spawnEnemy(
    kind: Enemy3DKind,
    x: number,
    z: number,
    isNightmare: boolean,
    isBloodMoon: boolean,
    isClone = false
  ): void {
    const stats = ENEMY_3D_STATS[kind];
    const hpScale = (isNightmare ? 1.5 : 1.0) * (isBloodMoon ? 1.15 : 1.0) * (isClone ? 0.18 : 1.0);
    const maxHp = Math.round(stats.maxHp * hpScale);
    const rig = buildEnemyRig(
      kind,
      stats.primaryColor,
      stats.accentColor,
      isClone ? stats.scale * 0.85 : stats.scale,
      this.textures.contactShadow,
      this.textures
    );
    const groundY = this.level ? this.level.heightAt(x, z, 0) : 0;
    const startY = stats.flying ? groundY + 1.1 : groundY;
    rig.root.position.set(x, startY, z);
    this.scene.add(rig.root);

    this.enemies.push({
      id: this.nextEnemyId++,
      kind,
      name: isClone ? `${stats.name} Shadow` : stats.name,
      title: stats.title || stats.role,
      rig,
      x,
      y: startY,
      z,
      vx: 0,
      vy: 0,
      vz: 0,
      yaw: 0,
      hp: maxHp,
      maxHp,
      poise: stats.maxPoise,
      maxPoise: stats.maxPoise,
      speed: stats.speed * (isBloodMoon ? 1.15 : 1.0),
      radius: stats.radius,
      height: stats.height,
      flying: Boolean(stats.flying),
      hasShield: Boolean(stats.hasShield),
      isBoss: Boolean(stats.isBoss) && !isClone,
      isClone,
      shardReward: isClone ? 8 : stats.shardReward,
      aiState: 'chase',
      aiTimer: 0,
      aiTotalTime: 1,
      attackCooldown: 0.9 + Math.random() * 0.7,
      activePattern: null,
      didHitPlayer: false,
      phase: 1,
      hitFlash: 0,
      freezeTimer: 0,
      burnTimer: 0,
      burnTickTimer: 0,
      burnDamage: 0,
      patterns: stats.patterns,
    });
  }

  private showBanner(text: string, duration = 2.6): void {
    this.bannerText = text;
    this.bannerTimer = duration;
  }

  private handleResize(): void {
    if (this.destroyed) return;
    const w = Math.max(1, this.container.clientWidth);
    const h = Math.max(1, this.container.clientHeight);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h, false);
  }

  private handleKeyDown(e: KeyboardEvent): void {
    if (e.code === 'Escape') {
      this.callbacks.onPauseRequest();
      return;
    }
    this.keys.add(e.code);
    if (!this.running || this.paused) return;

    if (e.code === 'Space') {
      e.preventDefault();
      this.triggerAction('jump');
    } else if (e.code === 'KeyJ') this.triggerAction('light');
    else if (e.code === 'KeyK') this.triggerAction('heavy');
    else if (e.code === 'ShiftLeft' || e.code === 'KeyM') this.triggerAction('dodge');
    else if (e.code === 'KeyL') this.triggerAction('parry');
    else if (e.code === 'KeyU') this.triggerAction('special');
    else if (e.code === 'KeyR') this.triggerAction('eclipseTrigger');
    else if (e.code === 'Tab') {
      e.preventDefault();
      this.triggerAction('switchWeapon');
    } else if (e.code === 'Digit1') this.equipWeaponInRun('sword');
    else if (e.code === 'Digit2') this.equipWeaponInRun('scythe');
    else if (e.code === 'Digit3') this.equipWeaponInRun('dual_blades');
    else if (e.code === 'Digit4') this.equipWeaponInRun('twin_pistols');
    else if (e.code === 'KeyC') this.triggerAction('lockOn');
  }

  private handleKeyUp(e: KeyboardEvent): void {
    this.keys.delete(e.code);
  }

  private handleMouseDown(e: MouseEvent): void {
    if (!this.running || this.paused) return;
    if (e.button === 0) {
      this.pointerDragging = true;
      this.lastPointerX = e.clientX;
      this.lastPointerY = e.clientY;
      this.triggerAction('light');
    } else if (e.button === 2) {
      this.triggerAction('heavy');
    } else if (e.button === 1) {
      e.preventDefault();
      this.triggerAction('lockOn');
    }
  }

  private handleMouseMove(e: MouseEvent): void {
    if (!this.running || this.paused || !this.pointerDragging) return;
    const dx = e.clientX - this.lastPointerX;
    const dy = e.clientY - this.lastPointerY;
    this.lastPointerX = e.clientX;
    this.lastPointerY = e.clientY;
    this.addCameraDelta(dx, dy);
  }

  private pollGamepad(dt: number): { moveX: number; moveY: number } {
    let moveX = 0;
    let moveY = 0;
    const pads = navigator.getGamepads?.() || [];
    const pad = Array.from(pads).find((p) => p && p.connected);
    if (!pad) {
      this.gamepadConnected = false;
      this.gamepadVendor = 'none';
      this.gamepadName = '';
      return { moveX, moveY };
    }

    this.gamepadConnected = true;
    this.gamepadVendor = detectGamepadVendor(pad.id);
    this.gamepadName = pad.id;

    // Left stick movement
    const lx = Math.abs(pad.axes[0] || 0) > 0.16 ? pad.axes[0] : 0;
    const ly = Math.abs(pad.axes[1] || 0) > 0.16 ? pad.axes[1] : 0;
    moveX = lx;
    moveY = ly;

    // Right stick 3D camera orbit
    const rx = Math.abs(pad.axes[2] || 0) > 0.16 ? pad.axes[2] : 0;
    const ry = Math.abs(pad.axes[3] || 0) > 0.16 ? pad.axes[3] : 0;
    const sens = (this.saveData.settings.cameraSensitivity3D ?? 1.0) * 2.5;
    const invertY = this.saveData.settings.invertCameraY3D ? -1 : 1;
    this.camYaw -= rx * sens * dt;
    this.camPitch = Math.max(-0.1, Math.min(1.05, this.camPitch + ry * sens * 0.7 * invertY * dt));

    const pressed = pad.buttons.map((b) => b.pressed);
    const justPressed = (idx: number) => pressed[idx] && !this.prevGamepadButtons[idx];

    if (justPressed(0)) this.triggerAction('jump');
    if (justPressed(1)) this.triggerAction('dodge');
    if (justPressed(2)) this.triggerAction('light');
    if (justPressed(3)) this.triggerAction('heavy');
    if (justPressed(4)) this.triggerAction('parry');
    if (justPressed(5)) this.triggerAction('special');
    if (justPressed(6)) this.triggerAction('switchWeapon');
    if (justPressed(7)) this.triggerAction('eclipseTrigger');
    if (justPressed(11)) this.triggerAction('lockOn');
    if (justPressed(9)) this.callbacks.onPauseRequest();

    this.prevGamepadButtons = pressed;
    return { moveX, moveY };
  }

  private rumbleGamepad(durationMs: number, weak: number, strong: number): void {
    if (!this.saveData.settings.gamepadVibration) return;
    const pads = navigator.getGamepads?.() || [];
    const pad = Array.from(pads).find((p) => p && p.connected);
    const actuator = (pad as Gamepad & { vibrationActuator?: { playEffect?: (t: string, o: Record<string, number>) => void } })?.vibrationActuator;
    actuator?.playEffect?.('dual-rumble', {
      startDelay: 0,
      duration: durationMs,
      weakMagnitude: weak,
      strongMagnitude: strong,
    });
  }

  private startLoop(): void {
    const tick = (now: number) => {
      if (this.destroyed) return;
      if (!this.isSoftwareGl) {
        this.rafId = window.requestAnimationFrame(tick);
      }

      const targetFps = this.saveData.settings.targetFps || 60;
      const minFrameMs = 1000 / Math.max(30, targetFps);
      if (!this.isSoftwareGl && now - this.lastRenderMs < minFrameMs * 0.88) {
        return;
      }
      this.lastRenderMs = now;

      const rawDt = Math.min(0.05, Math.max(0.001, (now - this.lastFrameMs) / 1000));
      this.lastFrameMs = now;

      this.fpsAccum += rawDt;
      this.fpsFrames += 1;
      if (this.fpsAccum >= 0.5) {
        this.fpsCounter = Math.round(this.fpsFrames / this.fpsAccum);
        this.fpsAccum = 0;
        this.fpsFrames = 0;
      }

      if (this.running && !this.paused) {
        this.updateSimulation(rawDt);
      }

      this.renderer.render(this.scene, this.camera);

      if (this.isSoftwareGl) {
        this.afterDraw(tick);
      }
    };

    if (this.isSoftwareGl) {
      this.afterDraw(tick);
    } else {
      this.rafId = window.requestAnimationFrame(tick);
    }
  }

  private afterDraw(tick: (now: number) => void): void {
    window.requestAnimationFrame(() => {
      setTimeout(() => tick(performance.now()), 0);
    });
  }

  private updateSimulation(rawDt: number): void {
    // Dramatic DMC5 finisher slow-motion
    let dt = rawDt;
    if (this.slowMoTimer > 0) {
      this.slowMoTimer -= rawDt;
      dt = rawDt * 0.28;
    }

    this.elapsedSec += dt;
    this.runTimeSec += dt;

    if (this.bannerTimer > 0) {
      this.bannerTimer -= rawDt;
      if (this.bannerTimer <= 0) this.bannerText = null;
    }

    // Hitstop freeze frames for crisp DMC impact
    if (this.hitstopTimer > 0) {
      this.hitstopTimer -= rawDt;
      this.updateCamera(rawDt);
      return;
    }

    // Cooldowns & timers
    const reflexMult = Math.max(0.55, 1 - (this.saveData.skillNodes?.skill_reflex || 0) * 0.06);
    this.dodgeCooldown = Math.max(0, this.dodgeCooldown - dt / reflexMult);
    this.parryCooldown = Math.max(0, this.parryCooldown - dt / reflexMult);
    this.specialCooldown = Math.max(0, this.specialCooldown - dt / reflexMult);
    this.switchBurstCooldown = Math.max(0, this.switchBurstCooldown - dt);
    this.eclipseCooldown = Math.max(0, this.eclipseCooldown - dt);
    this.invulnTimer = Math.max(0, this.invulnTimer - dt);
    this.postAttackTimer = Math.max(0, this.postAttackTimer - dt);
    this.shakeTrauma = Math.max(0, this.shakeTrauma - rawDt * 2.2);

    const focusRank = this.saveData.skillNodes?.skill_focus || 0;
    this.energy = Math.min(this.maxEnergy, this.energy + (1.4 + focusRank * 1.2) * dt);

    if (this.eclipseActive) {
      this.eclipseTimer -= dt;
      if (this.eclipseTimer <= 0) this.eclipseActive = false;
    }

    // Combo & Style Rank decay
    if (this.comboCount > 0) {
      this.comboDecayTimer -= dt;
      if (this.comboDecayTimer <= 0) {
        this.comboCount = 0;
      }
    }
    if (this.comboDecayTimer <= 0 && (this.stylePoints > 0 || this.styleRankIndex > 0)) {
      const drainRate = 9 + this.styleRankIndex * 2.5;
      this.stylePoints = Math.max(0, this.stylePoints - dt * drainRate);
      if (this.stylePoints <= 0) {
        if (this.styleRankIndex > 0) {
          this.styleRankIndex -= 1;
          this.stylePoints = 78;
        } else {
          this.lastMoveName = '';
        }
      }
    }

    // Keyboard camera yaw rotate (Q/E)
    const camSens = this.saveData.settings.cameraSensitivity3D ?? 1.0;
    if (this.keys.has('KeyQ')) this.camYaw += 2.2 * camSens * rawDt;
    if (this.keys.has('KeyE')) this.camYaw -= 2.2 * camSens * rawDt;

    // Touch camera drag delta
    if (this.touchLookYawDelta !== 0 || this.touchLookPitchDelta !== 0) {
      this.addCameraDelta(this.touchLookYawDelta, this.touchLookPitchDelta);
      this.touchLookYawDelta = 0;
      this.touchLookPitchDelta = 0;
    }

    const padMove = this.pollGamepad(rawDt);
    this.updatePlayer(dt, padMove);
    this.updateEnemies(dt);
    this.updateProjectilesAndHazards(dt);
    this.vfx.updateDropOrbs(
      dt,
      this.px,
      this.py,
      this.pz,
      (x, z, curY) => (this.level ? this.level.heightAt(x, z, curY) : 0),
      (kind, amount, ox, oy, oz) => {
        if (kind === 'ore') {
          this.runForgeOre += amount;
          this.callbacks.onSaveProgress(0, 0, this.bestStyleRank, null, null, null, this.roadTier, amount, 0);
          soundEngine.playOrePickup(false);
          this.vfx.spawnHitBurst(ox, oy, oz, '#fb923c', 6);
          this.showBanner(`+${amount} BLOODSTEEL ORE`, 1.15);
        } else {
          this.runEclipseCores += amount;
          this.callbacks.onSaveProgress(0, 0, this.bestStyleRank, null, null, null, this.roadTier, 0, amount);
          soundEngine.playOrePickup(true);
          this.vfx.spawnHitBurst(ox, oy, oz, '#c084fc', 8);
          this.showBanner(`+${amount} ECLIPSE CORE`, 1.35);
        }
      }
    );
    this.vfx.update(dt, (mx, mz, r, dmg) => {
      if (Math.hypot(mx - this.px, mz - this.pz) <= r) {
        this.damagePlayer(dmg, false, mx, mz);
      }
    });
    this.level?.updateAtmosphere(dt, this.elapsedSec);
    this.checkChambersAndChest();
    this.updateCamera(rawDt);

    // Move key + moonlight rim light near player for crisp shadows & silhouettes everywhere
    this.keyLight.position.set(this.px + 12, this.py + 22, this.pz + 14);
    this.keyLight.target.position.set(this.px, this.py, this.pz);
    this.rimLight.position.set(this.px - 14, this.py + 12, this.pz - 18);
    this.rimLight.target.position.set(this.px, this.py + 1, this.pz);

    this.hudThrottle -= rawDt;
    if (this.hudThrottle <= 0) {
      this.hudThrottle = 0.05;
      this.emitHud();
    }
  }

  private updatePlayer(dt: number, padMove: { moveX: number; moveY: number }): void {
    // Movement vector relative to camera
    let inX =
      (this.keys.has('KeyD') || this.keys.has('ArrowRight') ? 1 : 0) -
      (this.keys.has('KeyA') || this.keys.has('ArrowLeft') ? 1 : 0);
    let inY =
      (this.keys.has('KeyS') || this.keys.has('ArrowDown') ? 1 : 0) -
      (this.keys.has('KeyW') || this.keys.has('ArrowUp') ? 1 : 0);
    if (Math.abs(this.touchMoveX) > 0.08 || Math.abs(this.touchMoveY) > 0.08) {
      inX = this.touchMoveX;
      inY = this.touchMoveY;
    } else if (Math.abs(padMove.moveX) > 0.1 || Math.abs(padMove.moveY) > 0.1) {
      inX = padMove.moveX;
      inY = padMove.moveY;
    }

    const inLen = Math.hypot(inX, inY);
    if (inLen > 1) {
      inX /= inLen;
      inY /= inLen;
    }
    this.moveInputDirX = inX;
    this.moveInputDirY = inY;

    // Camera forward projected on XZ
    _moveForward.set(-Math.sin(this.camYaw), 0, -Math.cos(this.camYaw)).normalize();
    _moveRight.set(Math.cos(this.camYaw), 0, -Math.sin(this.camYaw)).normalize();

    const speedMult = this.eclipseActive ? 1.22 : 1.0;
    const moveSpeed = 7.8 * speedMult;

    if (this.hitStunTimer > 0) {
      this.hitStunTimer -= dt;
      this.actionState = 'hit';
      this.pvx *= Math.pow(0.05, dt);
      this.pvz *= Math.pow(0.05, dt);
    } else if (this.parryTimer > 0) {
      this.parryTimer -= dt;
      this.actionState = 'parry';
      this.pvx *= Math.pow(0.05, dt);
      this.pvz *= Math.pow(0.05, dt);
      if (this.parryTimer <= 0) this.actionState = 'idle';
    } else if (this.dodgeTimer > 0) {
      this.dodgeTimer -= dt;
      this.actionState = 'dodge';
      this.afterimageSpawnTimer -= dt;
      if (this.afterimageSpawnTimer <= 0) {
        this.afterimageSpawnTimer = 0.065;
        this.vfx.spawnAfterimage(this.px, this.py, this.pz, this.pyaw, this.eclipseActive ? '#fb7185' : '#7dd3fc');
      }
      if (this.dodgeTimer <= 0) this.actionState = 'idle';
    } else if (this.actionState === 'attack' && this.currentMove) {
      const m = this.currentMove;
      const spdScale = (this.eclipseActive ? 1.18 : 1.0) * (1 + (this.saveData.skillNodes?.skill_frenzy || 0) * 0.04);
      this.moveElapsed += dt * spdScale;

      const total = m.startup + m.active + m.recovery;
      // Active hit check
      if (
        this.moveElapsed >= m.startup &&
        this.moveElapsed <= m.startup + m.active
      ) {
        const expectedHits = Math.max(1, m.hitCount);
        const step = m.active / expectedHits;
        while (
          this.moveHitsApplied < expectedHits &&
          this.moveElapsed >= m.startup + this.moveHitsApplied * step
        ) {
          this.executeAttackHit(m);
          this.moveHitsApplied += 1;
          // Allow multi-hit moves to hit again
          if (expectedHits > 1) this.moveHitIds.clear();
        }
      }

      if (this.queuedLight && this.moveElapsed >= m.cancelableAfter && m.nextLight) {
        const nextM = WEAPONS[this.weapon].moves[m.nextLight];
        if (nextM) {
          this.startMove(nextM);
          return;
        }
      }
      if (this.queuedHeavy && this.moveElapsed >= m.cancelableAfter && m.nextHeavy) {
        const nextM = WEAPONS[this.weapon].moves[m.nextHeavy];
        if (nextM) {
          this.startMove(nextM);
          return;
        }
      }

      this.pvx *= Math.pow(0.02, dt);
      this.pvz *= Math.pow(0.02, dt);

      if (this.moveElapsed >= total) {
        this.postAttackFromLight = m.category === 'light' && !m.isFinisher;
        this.postAttackTimer = this.postAttackFromLight ? 0.45 : 0;
        this.currentMove = null;
        this.actionState = this.grounded ? 'idle' : 'fall';
      }
    } else {
      if (inLen > 0.08) {
        const wx = _moveForward.x * -inY + _moveRight.x * inX;
        const wz = _moveForward.z * -inY + _moveRight.z * inX;
        const wLen = Math.hypot(wx, wz) || 1;
        this.pvx = (wx / wLen) * moveSpeed;
        this.pvz = (wz / wLen) * moveSpeed;
        const desiredYaw = Math.atan2(wx, wz);
        let diff = desiredYaw - this.pyaw;
        while (diff > Math.PI) diff -= Math.PI * 2;
        while (diff < -Math.PI) diff += Math.PI * 2;
        this.pyaw += diff * Math.min(1, dt * 14);
        if (this.grounded) this.actionState = 'run';
      } else {
        this.pvx *= Math.pow(0.001, dt);
        this.pvz *= Math.pow(0.001, dt);
        if (this.grounded) this.actionState = 'idle';
      }
    }

    // Gravity & Grounding (lighter gravity during aerial attacks for true DMC air juggling!)
    const gravScale =
      this.actionState === 'attack' && this.currentMove?.gravityScale !== undefined
        ? this.currentMove.gravityScale
        : 1.0;
    this.pvy -= 24.5 * gravScale * dt;

    let nx = this.px + this.pvx * dt;
    let nz = this.pz + this.pvz * dt;
    const ny = this.py + this.pvy * dt;

    // Sliding collision against walls/pillars/gates
    const pRadius = 0.58;
    if (this.level) {
      for (const c of this.level.colliders) {
        if (ny > c.maxY) continue;
        const clampedX = Math.max(c.minX, Math.min(c.maxX, nx));
        const clampedZ = Math.max(c.minZ, Math.min(c.maxZ, nz));
        const dx = nx - clampedX;
        const dz = nz - clampedZ;
        const distSq = dx * dx + dz * dz;
        if (distSq < pRadius * pRadius) {
          const dist = Math.sqrt(distSq) || 0.001;
          const push = pRadius - dist;
          nx += (dx / dist) * push;
          nz += (dz / dist) * push;
        }
      }
    }

    const floorY = this.level ? this.level.heightAt(nx, nz, this.py) : 0;
    if (ny <= floorY) {
      this.py = floorY;
      this.pvy = 0;
      this.grounded = true;
      this.doubleJumpReady = true;
      if (this.actionState === 'jump' || this.actionState === 'fall') {
        this.actionState = inLen > 0.1 ? 'run' : 'idle';
      }
    } else {
      this.py = ny;
      this.grounded = false;
      if (this.actionState !== 'attack' && this.actionState !== 'dodge' && this.actionState !== 'hit') {
        this.actionState = this.pvy > 0 ? 'jump' : 'fall';
      }
    }

    this.px = nx;
    this.pz = nz;

    // Animate articulated player rig
    this.playerRig.root.position.set(this.px, this.py, this.pz);
    this.playerRig.root.rotation.y = this.pyaw;
    if (this.playerRig.contactShadow) {
      this.playerRig.contactShadow.position.y = Math.max(0.025, floorY - this.py + 0.025);
    }

    const totalMoveTime = this.currentMove
      ? this.currentMove.startup + this.currentMove.active + this.currentMove.recovery
      : 0.4;
    const atkProg = Math.min(1, this.moveElapsed / Math.max(0.05, totalMoveTime));
    animatePlayerRig(
      this.playerRig,
      this.elapsedSec,
      this.actionState,
      Math.min(1, Math.hypot(this.pvx, this.pvz) / 7.5),
      atkProg,
      this.lastSlashStyle,
      this.weapon,
      this.eclipseActive,
      dt,
      this.currentMove?.id || ''
    );
  }

  private executeAttackHit(move: AttackMoveDef): void {
    const reachScale = 1 + (this.saveData.skillNodes?.skill_reach || 0) * 0.06;
    const range = Math.max(2.1, (move.hitboxW / 44) * reachScale);
    const fx = Math.sin(this.pyaw);
    const fz = Math.cos(this.pyaw);
    const wRank = this.saveData.weaponLevels?.[this.weapon] ?? 1;
    const gunnerRank = this.saveData.skillNodes?.skill_gunner || 0;
    const projMult = 1 + gunnerRank * 0.14 + (wRank - 1) * 0.1;

    // Spawn 3D crescent slash arc + subtle impact light on heavies/specials
    const arcX = this.px + fx * (range * 0.45);
    const arcZ = this.pz + fz * (range * 0.45);
    this.vfx.spawnSlashArc(
      arcX,
      this.py,
      arcZ,
      this.pyaw,
      move.slashStyle,
      move.slashColor,
      Math.max(0.9, range * 0.45)
    );
    if (move.category === 'heavy' || move.category === 'special' || move.spawnsBullet) {
      this.vfx.spawnCombatLight(arcX, this.py + 1.25, arcZ, move.slashColor, 4.8, 9, 0.16);
    }

    if (move.spawnWave) {
      this.vfx.spawnProjectile({
        x: this.px + fx * 1.1,
        y: this.py + 1.1,
        z: this.pz + fz * 1.1,
        vx: fx * 19,
        vy: 0,
        vz: fz * 19,
        radius: 1.05,
        damage: Math.round(WEAPONS[this.weapon].baseDamage * 1.35 * projMult),
        color: move.slashColor,
        fromPlayer: true,
        parryable: false,
        life: 1.3,
      });
    }
    if (move.spawnNeedles) {
      const target = this.getBestAttackTarget(18);
      for (let i = 0; i < move.spawnNeedles; i++) {
        const ang = this.pyaw + (i - 1) * 0.24;
        this.vfx.spawnProjectile({
          x: this.px + Math.sin(ang) * 0.9,
          y: this.py + 1.25,
          z: this.pz + Math.cos(ang) * 0.9,
          vx: Math.sin(ang) * 21,
          vy: 0,
          vz: Math.cos(ang) * 21,
          radius: 0.55,
          damage: Math.round(WEAPONS[this.weapon].baseDamage * 0.65 * projMult),
          color: '#38bdf8',
          fromPlayer: true,
          parryable: false,
          isNeedle: true,
          homingTargetId: target?.id,
          life: 1.8,
        });
      }
    }

    // Weapon Ability 4 (Twin Pistols): Nocturne & Ivory bullet volleys + Rainstorm aerial spiral!
    if (move.spawnsBullet && move.bulletCount && move.bulletCount > 0) {
      const target = this.getBestAttackTarget(24);
      const expectedHits = Math.max(1, move.hitCount);
      const shotsPerPulse = Math.max(1, Math.ceil(move.bulletCount / expectedHits));
      const bulletDmg = Math.max(
        4,
        Math.round((WEAPONS[this.weapon].baseDamage * move.damageMult * projMult) / Math.max(1, move.bulletCount * 0.72))
      );
      const isRainstorm = move.id === 'pistols_air_h';
      const isSpecial = move.category === 'special';

      if (isRainstorm) {
        // DMC Rainstorm downward radial hail underneath Kaelen!
        for (let b = 0; b < shotsPerPulse; b++) {
          const ang = this.elapsedSec * 9 + (b / Math.max(1, shotsPerPulse)) * Math.PI * 2;
          const vx = Math.sin(ang) * 7.5;
          const vz = Math.cos(ang) * 7.5;
          const vy = -22;
          this.vfx.spawnProjectile({
            x: this.px + Math.sin(ang) * 0.45,
            y: this.py + 0.9,
            z: this.pz + Math.cos(ang) * 0.45,
            vx,
            vy,
            vz,
            radius: 0.65,
            damage: bulletDmg,
            color: b % 2 === 0 ? '#f8fafc' : '#fbbf24',
            fromPlayer: true,
            parryable: false,
            isBullet: true,
            life: 0.75,
          });
        }
      } else {
        let baseYaw = this.pyaw;
        let basePitchY = 0;
        if (target) {
          const dx = target.x - this.px;
          const dy = target.y + target.height * 0.55 - (this.py + 1.25);
          const dz = target.z - this.pz;
          const horiz = Math.max(0.1, Math.hypot(dx, dz));
          baseYaw = Math.atan2(dx, dz);
          basePitchY = dy / Math.hypot(horiz, dy);
        }
        const spd = isSpecial ? 34 : 28;
        for (let b = 0; b < shotsPerPulse; b++) {
          const spreadAngle =
            shotsPerPulse === 1 ? 0 : (b - (shotsPerPulse - 1) * 0.5) * (move.bulletSpread ?? 0.09);
          const a = baseYaw + spreadAngle;
          const sideHand = b % 2 === 0 ? 0.25 : -0.25;
          this.vfx.spawnProjectile({
            x: this.px + Math.sin(a) * 0.75 + Math.cos(a) * sideHand,
            y: this.py + 1.25,
            z: this.pz + Math.cos(a) * 0.75 - Math.sin(a) * sideHand,
            vx: Math.sin(a) * spd,
            vy: basePitchY * spd,
            vz: Math.cos(a) * spd,
            radius: isSpecial ? 0.65 : 0.48,
            damage: bulletDmg,
            color: b % 2 === 0 ? '#f8fafc' : '#f59e0b',
            fromPlayer: true,
            parryable: false,
            isBullet: true,
            piercing: isSpecial,
            homingTargetId: target?.id,
            life: 1.05,
          });
        }
      }
      soundEngine.playGunshot(move.category === 'heavy' || isSpecial);
    }

    // Eclipse Trigger Summoned Phantom Swords on Heavy & Special attacks!
    if (this.eclipseActive && (move.category === 'heavy' || move.category === 'special')) {
      const target = this.getBestAttackTarget(18);
      const count = move.category === 'special' ? 4 : 2;
      for (let i = 0; i < count; i++) {
        const sideOff = (i - (count - 1) / 2) * 0.75;
        const sx = this.px + Math.cos(this.pyaw) * sideOff;
        const sz = this.pz - Math.sin(this.pyaw) * sideOff;
        this.vfx.spawnProjectile({
          x: sx,
          y: this.py + 1.65,
          z: sz,
          vx: fx * 22,
          vy: 0,
          vz: fz * 22,
          radius: 0.52,
          damage: Math.round(WEAPONS[this.weapon].baseDamage * 0.75 * projMult),
          color: '#fb7185',
          fromPlayer: true,
          parryable: false,
          isNeedle: true,
          homingTargetId: target?.id,
          life: 1.9,
        });
      }
    }

    const coreRank = this.saveData.skillNodes?.skill_core || 0;
    const edgeRank = Math.max(
      this.saveData.upgrades?.edge || 0,
      this.saveData.skillNodes?.skill_edge || 0
    );
    const frenzyRank = this.saveData.skillNodes?.skill_frenzy || 0;
    const forgeRank = this.saveData.skillNodes?.skill_forgemaster || 0;
    const execRank = this.saveData.skillNodes?.skill_execution || 0;
    const milestoneBonus = wRank >= 12 ? 1.24 : wRank >= 9 ? 1.16 : wRank >= 6 ? 1.1 : wRank >= 3 ? 1.05 : 1.0;

    const baseDmg =
      WEAPONS[this.weapon].baseDamage *
      (1 + (wRank - 1) * 0.16) *
      milestoneBonus *
      (1 + coreRank * 0.05) *
      (1 + edgeRank * 0.1) *
      (this.oath === 'glass_duelist' ? 1.45 : 1.0) *
      (this.eclipseActive ? 1.3 : 1.0);

    const is360 = move.slashStyle === 'crescent_360' || move.slashStyle === 'void_sever';
    let landed = false;

    for (const e of this.enemies) {
      if (e.aiState === 'dead' || this.moveHitIds.has(e.id)) continue;
      const dx = e.x - this.px;
      const dz = e.z - this.pz;
      const dist = Math.hypot(dx, dz);
      const dy = Math.abs(e.y - this.py);

      if (dist > range + e.radius || dy > 2.8) continue;

      if (!is360 && dist > 0.35) {
        const dot = (dx / dist) * fx + (dz / dist) * fz;
        if (dot < -0.15) continue;
      }

      this.moveHitIds.add(e.id);
      landed = true;
      const critChance = Math.min(0.65, 0.06 + frenzyRank * 0.08 + (wRank >= 9 ? 0.08 : 0));
      const isCrit = Boolean(move.isFinisher) || Math.random() < critChance;
      const critMult = isCrit ? 1.35 + forgeRank * 0.06 : 1.0;
      const execMult =
        (e.aiState === 'staggered' ? 1 + execRank * 0.35 : 1) *
        (move.isFinisher ? 1 + execRank * 0.25 : 1);
      const dmg = Math.max(1, Math.round(baseDmg * move.damageMult * critMult * execMult));
      const poiseDmg = move.staggerDamage * (1 + (this.saveData.skillNodes?.skill_poise || 0) * 0.14);
      this.applyDamageToEnemy(e, dmg, poiseDmg, move);
    }

    if (landed) {
      this.hitstopTimer = Math.min(0.075, move.hitstop * 0.85);
      this.shakeTrauma = Math.min(1, this.shakeTrauma + move.shake * 0.032);
      this.energy = Math.min(this.maxEnergy, this.energy + move.energyGain);
      const siphonHeal =
        (move.isFinisher || move.category === 'counter')
          ? (this.saveData.skillNodes?.skill_siphon || 0) * 2
          : 0;
      const totalHeal = (move.lifestealPerHit || 0) + siphonHeal;
      if (totalHeal > 0) {
        this.hp = Math.min(this.maxHp, this.hp + totalHeal);
      }
      this.registerStyleHit(move.name, move.isFinisher);
      soundEngine.playHit(move.category === 'heavy' || move.category === 'special', Boolean(move.isFinisher));
      this.rumbleGamepad(65, 0.3, move.category === 'heavy' ? 0.5 : 0.2);
    }
  }

  private applyDamageToEnemy(
    e: ActiveEnemy3D,
    damage: number,
    poiseDamage: number,
    move?: AttackMoveDef
  ): void {
    e.hp = Math.max(0, e.hp - damage);
    e.poise = Math.max(0, e.poise - poiseDamage);
    e.hitFlash = 0.14;

    this.vfx.spawnHitBurst(e.x, e.y + e.height * 0.55, e.z, move?.slashColor || '#fb7185', 7);

    // Scythe Pull Hook pulls enemy straight toward Kaelen!
    if (move?.pullTowardPlayer && e.x !== this.px) {
      const dx = this.px - e.x;
      const dz = this.pz - e.z;
      const dist = Math.hypot(dx, dz) || 1;
      const pull = Math.min(dist - 1.5, move.pullTowardPlayer * 0.015);
      if (pull > 0) {
        e.vx += (dx / dist) * pull * 5.2;
        e.vz += (dz / dist) * pull * 5.2;
      }
    } else if (move) {
      // Knockback + Vertical Launch for Air Juggles!
      const dx = e.x - this.px;
      const dz = e.z - this.pz;
      const dist = Math.hypot(dx, dz) || 1;
      const kb = (move.knockbackX / 90) * (e.isBoss ? 0.35 : 1.0);
      e.vx += (dx / dist) * kb;
      e.vz += (dz / dist) * kb;
      if (move.knockbackY < -180 && !e.isBoss) {
        e.vy = 8.4;
      } else if (!this.grounded && !e.isBoss && e.y > 0.2) {
        e.vy = Math.max(e.vy, 3.8); // Keep air-juggled enemies aloft!
      }
    }

    if (e.isBoss && e.phase === 1 && e.hp <= e.maxHp * 0.5) {
      e.phase = 2;
      this.showBanner(`${e.name} — PHASE II`, 2.4);
      this.vfx.spawnRing(e.x, e.y, e.z, '#f43f5e', 0.8, 6.5, 0.5);
      soundEngine.playStagger();
    }

    if (e.poise <= 0 && e.aiState !== 'staggered' && e.hp > 0) {
      e.aiState = 'staggered';
      e.aiTimer = 1.65;
      e.poise = e.maxPoise;
      soundEngine.playStagger();
      this.vfx.spawnRing(e.x, e.y, e.z, '#fde047', 0.5, 2.8, 0.3);
    }

    if (e.hp <= 0 && e.aiState !== 'dead') {
      e.aiState = 'dead';
      e.aiTimer = 0.6;
      e.freezeTimer = 0;
      e.burnTimer = 0;
      this.kills += 1;
      const remainingAlive = this.enemies.some((other) => other.id !== e.id && other.aiState !== 'dead');
      if (e.isBoss || !remainingAlive) {
        this.slowMoTimer = e.isBoss ? 0.85 : 0.48;
        this.camFovOffset = -5.0;
      }
      const rankMult = RANK_LADDER[this.styleRankIndex]?.mult ?? 1.0;
      const greedMult = 1 + (this.saveData.skillNodes?.skill_greed || 0) * 0.2;
      const gained = Math.round(e.shardReward * rankMult * greedMult * (this.roadTier === 'nightmare' ? 2 : 1));
      this.runShards += gained;

      // Vampiric Chalice heal on kill
      if (this.activeRelics.includes('vampiric_chalice')) {
        const heal = e.isBoss ? 25 : 6;
        this.hp = Math.min(this.maxHp, this.hp + heal);
      }

      // Drop Weapon Forging Materials (Bloodsteel Ore & Eclipse Cores)
      if (!e.isClone) {
        const forgeRank = this.saveData.skillNodes?.skill_forgemaster || 0;
        const isNightmare = this.roadTier === 'nightmare';
        const oreCount = e.isBoss
          ? 3 + (isNightmare ? 2 : 0) + Math.floor(forgeRank / 2)
          : Math.random() < Math.min(0.95, 0.62 + forgeRank * 0.1)
            ? 1 + (Math.random() < forgeRank * 0.22 ? 1 : 0)
            : 0;
        for (let dIdx = 0; dIdx < oreCount; dIdx++) {
          this.vfx.spawnDropOrb(e.x, e.y, e.z, 'ore', 1);
        }
        const coreChance = e.isBoss
          ? 1
          : Math.min(0.68, 0.22 + forgeRank * 0.08 + (isNightmare ? 0.15 : 0));
        if (Math.random() < coreChance) {
          const coreAmt = e.isBoss ? 2 + (isNightmare ? 1 : 0) : 1;
          this.vfx.spawnDropOrb(e.x, e.y, e.z, 'core', coreAmt);
        }
      }

      this.vfx.spawnCombatLight(e.x, e.y + 1.1, e.z, '#fb7185', e.isBoss ? 9 : 4.5, 11, 0.28);
      if (this.lockTargetId === e.id) {
        this.lockTargetId = null;
        this.toggleLockOn();
      }
      this.callbacks.onSaveProgress(gained, 1, this.bestStyleRank, e.isBoss ? e.kind : null, e.kind, null, this.roadTier);
    }
  }

  private registerStyleHit(moveName: string, isFinisher = false, incrementCombo = true): void {
    if (incrementCombo) {
      this.comboCount += 1;
    }
    this.comboDecayTimer = 4.6;
    this.lastMoveName = moveName;
    const isFresh = !this.recentMoves.slice(-2).includes(moveName);
    this.recentMoves.push(moveName);
    if (this.recentMoves.length > 6) this.recentMoves.shift();

    const relicBonus = this.activeRelics.includes('ashen_crown') ? 1.35 : 1.0;
    const frenzyBonus = 1 + (this.saveData.skillNodes?.skill_frenzy || 0) * 0.12;
    const rawPts =
      ((isFresh ? 38 : 18) + (isFinisher ? 22 : 0) + (this.eclipseActive ? 10 : 0)) *
      relicBonus *
      frenzyBonus;

    this.stylePoints += rawPts;
    while (this.stylePoints >= 100 && this.styleRankIndex < RANK_LADDER.length - 1) {
      this.stylePoints -= 100;
      this.styleRankIndex += 1;
      const rank = RANK_LADDER[this.styleRankIndex].rank;
      const ranks: StyleRank[] = ['D', 'C', 'B', 'A', 'S', 'SS', 'SSS'];
      if (ranks.indexOf(rank) > ranks.indexOf(this.bestStyleRank)) {
        this.bestStyleRank = rank;
      }
    }
    this.stylePoints = Math.min(100, this.stylePoints);
  }

  private updateEnemies(dt: number): void {
    for (let i = this.enemies.length - 1; i >= 0; i--) {
      const e = this.enemies[i];

      if (e.hitFlash > 0) e.hitFlash = Math.max(0, e.hitFlash - dt);
      if (e.freezeTimer > 0) e.freezeTimer = Math.max(0, e.freezeTimer - dt);

      // Update enemy material emissive (Hit Flash > Frozen Ice > Burning Flame > Base)
      e.rig.hitFlashMaterials.forEach((m, idx) => {
        if (e.hitFlash > 0) m.emissive.set('#ffffff');
        else if (e.freezeTimer > 0) m.emissive.set('#0284c7');
        else if (e.burnTimer > 0) m.emissive.set('#c2410c');
        else m.emissive.copy(e.rig.baseEmissives[idx]);
      });

      // Burning Fire DoT ticks (from Crimson Sword Flame Cleave)
      if (e.burnTimer > 0 && e.aiState !== 'dead') {
        e.burnTimer = Math.max(0, e.burnTimer - dt);
        e.burnTickTimer -= dt;
        if (e.burnTickTimer <= 0) {
          e.burnTickTimer = 0.65;
          const bDmg = Math.max(3, e.burnDamage || 9);
          this.vfx.spawnHitBurst(e.x, e.y + e.height * 0.55, e.z, '#fb923c', 5);
          this.applyDamageToEnemy(e, bDmg, 2);
          if (e.hp <= 0) continue;
        }
      }

      if (e.aiState === 'dead') {
        e.aiTimer -= dt;
        e.rig.root.scale.setScalar(Math.max(0.05, e.aiTimer / 0.6));
        animateEnemyRig(e.rig, e.kind, this.elapsedSec, 'dead', 1, false, false, false);
        if (e.aiTimer <= 0) {
          this.scene.remove(e.rig.root);
          e.rig.dispose();
          this.enemies.splice(i, 1);
        }
        continue;
      }

      const dx = this.px - e.x;
      const dz = this.pz - e.z;
      const dist = Math.hypot(dx, dz) || 0.001;
      const targetYaw = Math.atan2(dx, dz);

      if (e.freezeTimer > 0) {
        // Frozen solid: halts AI movement & attacks while emitting icy glint
        e.vx *= Math.pow(0.01, dt);
        e.vz *= Math.pow(0.01, dt);
      } else if (e.aiState === 'staggered') {
        e.aiTimer -= dt;
        if (e.aiTimer <= 0) e.aiState = 'chase';
      } else if (e.aiState === 'windup' && e.activePattern) {
        e.aiTimer -= dt;
        e.yaw = targetYaw;
        if (e.aiTimer <= 0) {
          e.aiState = 'attack';
          e.aiTotalTime = e.activePattern.active;
          e.aiTimer = e.activePattern.active;
          e.didHitPlayer = false;
          this.startEnemyPatternActive(e, e.activePattern);
        }
      } else if (e.aiState === 'attack' && e.activePattern) {
        e.aiTimer -= dt;
        const p = e.activePattern;
        if (p.kind === 'gravity_pull') {
          // Gravity well pulls player toward Vaelgor
          const pullStrength = 8.5 * dt;
          this.px += ((e.x - this.px) / dist) * pullStrength;
          this.pz += ((e.z - this.pz) / dist) * pullStrength;
        }
        if (!e.didHitPlayer && (p.kind === 'melee' || p.kind === 'spin' || p.kind === 'teleport_behind')) {
          if (dist <= p.hitRadius + 0.6 && Math.abs(e.y - this.py) < 2.2) {
            e.didHitPlayer = true;
            this.damagePlayer(p.damage, p.parryable, e.x, e.z, e);
          }
        }
        if (e.aiTimer <= 0) {
          e.aiState = 'recover';
          e.aiTotalTime = p.recovery;
          e.aiTimer = p.recovery;
        }
      } else if (e.aiState === 'recover') {
        e.aiTimer -= dt;
        if (e.aiTimer <= 0) {
          e.aiState = 'chase';
          e.activePattern = null;
          e.attackCooldown = e.isBoss ? 0.55 : 0.95;
        }
      } else {
        // Chase & select pattern
        e.attackCooldown -= dt;
        e.yaw = targetYaw;
        const desiredDist = e.kind === 'acolyte' || e.kind === 'shadow_weaver' ? 8.5 : 2.1;
        if (dist > desiredDist) {
          e.vx += ((dx / dist) * e.speed - e.vx) * Math.min(1, dt * 6);
          e.vz += ((dz / dist) * e.speed - e.vz) * Math.min(1, dt * 6);
        }

        if (e.attackCooldown <= 0) {
          const valid = e.patterns.filter(
            (pat) => (!pat.phaseRequired || pat.phaseRequired <= e.phase) && dist <= pat.range
          );
          if (valid.length > 0) {
            const pat = valid[Math.floor(Math.random() * valid.length)];
            e.activePattern = pat;
            e.aiState = 'windup';
            e.aiTotalTime = pat.windup;
            e.aiTimer = pat.windup;
            soundEngine.playTelegraph(pat.parryable);
          }
        }
      }

      // Apply velocity + gravity + wall bounds
      e.vx *= Math.pow(0.06, dt);
      e.vz *= Math.pow(0.06, dt);
      if (!e.flying) e.vy -= 22 * dt;

      let enx = e.x + e.vx * dt;
      let enz = e.z + e.vz * dt;
      if (this.level) {
        for (const c of this.level.colliders) {
          if (e.y > c.maxY) continue;
          const cx = Math.max(c.minX, Math.min(c.maxX, enx));
          const cz = Math.max(c.minZ, Math.min(c.maxZ, enz));
          const ddx = enx - cx;
          const ddz = enz - cz;
          const dSq = ddx * ddx + ddz * ddz;
          if (dSq < e.radius * e.radius) {
            const d = Math.sqrt(dSq) || 0.001;
            const push = e.radius - d;
            enx += (ddx / d) * push;
            enz += (ddz / d) * push;
          }
        }
      }

      const floorY = this.level ? this.level.heightAt(enx, enz, e.y) : 0;
      const targetFloor = e.flying ? floorY + 1.05 + Math.sin(this.elapsedSec * 3 + e.id) * 0.25 : floorY;
      e.y += e.vy * dt;
      if (e.y <= targetFloor) {
        e.y = targetFloor;
        e.vy = 0;
      }
      e.x = enx;
      e.z = enz;

      e.rig.root.position.set(e.x, e.y, e.z);
      e.rig.root.rotation.y = e.yaw;
      if (e.rig.contactShadow) {
        e.rig.contactShadow.position.y = Math.max(0.025, floorY - e.y + 0.025);
      }

      const prog = e.aiTotalTime > 0 ? 1 - Math.max(0, e.aiTimer) / e.aiTotalTime : 0;
      animateEnemyRig(
        e.rig,
        e.kind,
        this.elapsedSec + e.id * 0.7,
        e.aiState === 'recover' ? 'chase' : e.aiState,
        prog,
        Math.hypot(e.vx, e.vz) > 0.6,
        Boolean(e.activePattern?.parryable),
        e.aiState === 'windup',
        dt
      );
    }

    // Update 3D lock reticle position
    if (this.lockTargetId !== null) {
      const target = this.enemies.find((e) => e.id === this.lockTargetId && e.aiState !== 'dead');
      if (target) {
        this.vfx.lockReticle.visible = true;
        this.vfx.lockReticle.position.set(target.x, target.y + 0.1, target.z);
      } else {
        this.vfx.lockReticle.visible = false;
      }
    }
  }

  private startEnemyPatternActive(e: ActiveEnemy3D, p: Enemy3DPattern): void {
    const dx = this.px - e.x;
    const dz = this.pz - e.z;
    const dist = Math.hypot(dx, dz) || 1;
    const nx = dx / dist;
    const nz = dz / dist;

    if (p.lungeSpeed > 0) {
      e.vx = nx * p.lungeSpeed;
      e.vz = nz * p.lungeSpeed;
    }

    if (p.kind === 'teleport_behind') {
      this.vfx.spawnRing(e.x, e.y, e.z, '#e11d48', 0.4, 2.2, 0.25);
      e.x = this.px - Math.sin(this.pyaw) * 2.1;
      e.z = this.pz - Math.cos(this.pyaw) * 2.1;
      this.vfx.spawnRing(e.x, e.y, e.z, '#fda4af', 0.4, 2.4, 0.28);
      return;
    }

    if (p.kind === 'shockwave') {
      this.vfx.spawnRing(e.x, e.y, e.z, p.parryable ? '#fde047' : '#ef4444', 0.6, p.hitRadius, 0.42);
      if (dist <= p.hitRadius && Math.abs(this.py - e.y) < 1.35) {
        this.damagePlayer(p.damage, p.parryable, e.x, e.z, e);
      }
      return;
    }

    if (p.kind === 'projectile' || p.kind === 'fan_projectiles') {
      const count = p.projectileCount || 1;
      const baseYaw = Math.atan2(nx, nz);
      for (let i = 0; i < count; i++) {
        const offset = count === 1 ? 0 : (i - (count - 1) / 2) * 0.24;
        const a = baseYaw + offset;
        this.vfx.spawnProjectile({
          x: e.x + Math.sin(a) * 0.9,
          y: e.y + 1.25,
          z: e.z + Math.cos(a) * 0.9,
          vx: Math.sin(a) * 14,
          vy: 0,
          vz: Math.cos(a) * 14,
          radius: 0.52,
          damage: p.damage,
          color: e.kind === 'boss_carmilla' ? '#fb7185' : '#c084fc',
          fromPlayer: false,
          parryable: p.parryable,
          isNeedle: e.kind === 'boss_carmilla',
        });
      }
      return;
    }

    if (p.kind === 'gravity_pull') {
      this.vfx.spawnRing(e.x, e.y, e.z, '#a855f7', p.hitRadius, 0.5, 0.65);
      return;
    }

    if (p.kind === 'meteor_pillars') {
      const count = p.projectileCount || 4;
      for (let i = 0; i < count; i++) {
        const ang = (i / count) * Math.PI * 2;
        const mx = i === 0 ? this.px : this.px + Math.cos(ang) * 4.5;
        const mz = i === 0 ? this.pz : this.pz + Math.sin(ang) * 4.5;
        this.vfx.spawnMeteorPillar(mx, mz, p.damage, 1.05 + i * 0.12);
      }
      return;
    }

    if (p.kind === 'summon_clones') {
      const existingClones = this.enemies.filter((x) => x.isClone && x.aiState !== 'dead').length;
      if (existingClones < 2) {
        this.spawnEnemy('boss_vaelgor', e.x - 4.2, e.z + 2.5, false, false, true);
        this.spawnEnemy('boss_vaelgor', e.x + 4.2, e.z + 2.5, false, false, true);
        this.showBanner('VAELGOR SUMMONS SHADOW CLONES', 2.2);
      }
    }
  }

  private updateProjectilesAndHazards(dt: number): void {
    // Projectiles
    for (let i = this.vfx.projectiles.length - 1; i >= 0; i--) {
      const p = this.vfx.projectiles[i];
      p.life -= dt;
      if (p.life <= 0) {
        this.vfx.removeProjectile(i);
        continue;
      }

      if (p.fromPlayer && p.homingTargetId) {
        const target = this.enemies.find((e) => e.id === p.homingTargetId && e.aiState !== 'dead');
        if (target) {
          const dx = target.x - p.x;
          const dy = target.y + 1.0 - p.y;
          const dz = target.z - p.z;
          const d = Math.hypot(dx, dy, dz) || 1;
          p.vx += ((dx / d) * 20 - p.vx) * Math.min(1, dt * 8);
          p.vy += ((dy / d) * 20 - p.vy) * Math.min(1, dt * 8);
          p.vz += ((dz / d) * 20 - p.vz) * Math.min(1, dt * 8);
        }
      }

      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.z += p.vz * dt;
      p.mesh.position.set(p.x, p.y, p.z);

      if (p.fromPlayer) {
        let hit = false;
        for (const e of this.enemies) {
          if (e.aiState === 'dead') continue;
          if (p.hitEnemyIds?.has(e.id)) continue;
          if (Math.hypot(e.x - p.x, e.z - p.z) <= e.radius + p.radius && Math.abs(e.y + 1 - p.y) < 1.9) {
            this.applyDamageToEnemy(e, p.damage, 12);
            this.registerStyleHit(p.piercing ? 'Jackpot Pierce' : 'Astral Shot');
            if (p.piercing && p.hitEnemyIds) {
              p.hitEnemyIds.add(e.id);
            } else {
              hit = true;
              break;
            }
          }
        }
        if (hit) this.vfx.removeProjectile(i);
      } else {
        if (Math.hypot(this.px - p.x, this.pz - p.z) <= 0.65 + p.radius && Math.abs(this.py + 1 - p.y) < 1.4) {
          if (this.parryTimer > 0 && p.parryable) {
            // Deflect projectile right back!
            p.fromPlayer = true;
            p.vx = -p.vx * 1.35;
            p.vz = -p.vz * 1.35;
            p.damage *= 2;
            p.mat.color.set('#fde047');
            this.perfectParries += 1;
            this.royalCharge = Math.min(3, this.royalCharge + 1);
            soundEngine.playParry(true);
            this.vfx.spawnRing(this.px, this.py + 1, this.pz, '#fde047', 0.4, 2.2, 0.25);
          } else {
            this.damagePlayer(p.damage, p.parryable, p.x, p.z);
            this.vfx.removeProjectile(i);
          }
        }
      }
    }

    // Forest / Stage Hazard Blood Vents
    if (this.level) {
      for (const hz of this.level.hazards) {
        const pulse = Math.sin(this.elapsedSec * 2.2 + hz.phaseOffset);
        if (pulse > 0.72 && Math.hypot(this.px - hz.x, this.pz - hz.z) <= hz.radius && this.py < 0.8) {
          this.damagePlayer(10, false, hz.x, hz.z);
        }
      }
    }
  }

  private damagePlayer(
    amount: number,
    parryable: boolean,
    srcX: number,
    srcZ: number,
    attacker?: ActiveEnemy3D
  ): void {
    if (this.actionState === 'dead') return;

    // Perfect Parry check
    if (this.parryTimer > 0 && parryable) {
      this.perfectParries += 1;
      this.royalCharge = Math.min(3, this.royalCharge + 1);
      this.energy = Math.min(this.maxEnergy, this.energy + 25);
      this.invulnTimer = 0.45;
      this.hitstopTimer = 0.08;
      this.vfx.spawnRing(this.px, this.py + 0.9, this.pz, '#fde047', 0.4, 3.0, 0.3);
      this.vfx.spawnHitBurst(this.px, this.py + 1.1, this.pz, '#fde047', 10);
      soundEngine.playParry(true);
      this.registerStyleHit('Perfect Parry', true);
      if (attacker) {
        this.applyDamageToEnemy(attacker, 48, 85);
      }
      return;
    }

    // Perfect Dodge check
    if (this.invulnTimer > 0) {
      if (this.dodgeTimer > 0) {
        this.perfectDodges += 1;
        this.energy = Math.min(this.maxEnergy, this.energy + 12);
        soundEngine.playDodge(true);
        this.registerStyleHit('Shadow Evade');
      }
      return;
    }

    const finalDmg = Math.max(1, Math.round(amount * (this.oath === 'glass_duelist' ? 1.5 : 1.0)));
    this.hp = Math.max(0, this.hp - finalDmg);
    this.invulnTimer = 0.65;
    this.hitStunTimer = 0.22;
    this.currentMove = null;
    this.shakeTrauma = Math.min(1, this.shakeTrauma + 0.55);
    this.vfx.spawnHitBurst(this.px, this.py + 1.0, this.pz, '#ef4444', 8);
    soundEngine.playPlayerHit();
    this.rumbleGamepad(140, 0.7, 0.8);

    // Light DMC5 Style penalty on taking damage
    if (this.comboCount > 0 || this.styleRankIndex > 0 || this.stylePoints > 0) {
      this.comboCount = 0;
      this.comboDecayTimer = 0;
      const totalPts = this.styleRankIndex * 100 + this.stylePoints;
      const nextPts = Math.max(0, totalPts - 55);
      this.styleRankIndex = Math.min(RANK_LADDER.length - 1, Math.floor(nextPts / 100));
      this.stylePoints = nextPts - this.styleRankIndex * 100;
    }

    const dx = this.px - srcX;
    const dz = this.pz - srcZ;
    const d = Math.hypot(dx, dz) || 1;
    this.pvx = (dx / d) * 6;
    this.pvz = (dz / d) * 6;

    if (this.hp <= 0) {
      const undyingRank = this.saveData.skillNodes?.skill_undying || 0;
      if (!this.undyingUsed && undyingRank > 0) {
        this.undyingUsed = true;
        const pct = undyingRank >= 3 ? 1.0 : undyingRank === 2 ? 0.75 : 0.5;
        this.hp = Math.round(this.maxHp * pct);
        this.invulnTimer = 2.0;
        this.hitStunTimer = 0;
        this.vfx.spawnRing(this.px, this.py, this.pz, '#e11d48', 0.5, 5.5, 0.5);
        this.vfx.spawnCombatLight(this.px, this.py + 1.4, this.pz, '#e11d48', 11, 16, 0.5);
        soundEngine.playStagger();
        this.showBanner('UNDYING ECLIPSE ACTIVATED!', 2.4);
        return;
      }
      this.actionState = 'dead';
      this.running = false;
      soundEngine.setMusicMode('title');
      this.callbacks.onRunGameOver({
        victory: false,
        biomeName: STAGES_3D[this.stageId].chambers[0].name,
        roadTier: this.roadTier,
        kills: this.kills,
        shardsEarned: this.runShards,
        forgeOreEarned: this.runForgeOre,
        eclipseCoresEarned: this.runEclipseCores,
        bestStyleRank: this.bestStyleRank,
        perfectParries: this.perfectParries,
        perfectDodges: this.perfectDodges,
        runTimeSec: this.runTimeSec,
      });
    }
  }

  private checkChambersAndChest(): void {
    const def = STAGES_3D[this.stageId];

    // Check secret alcove chest (Cursed Castle)
    const chest = this.level?.secretChest;
    if (chest && !chest.opened && Math.hypot(this.px - chest.x, this.pz - chest.z) <= 2.3) {
      chest.opened = true;
      chest.group.scale.setScalar(0.5);
      this.runShards += 85;
      this.runForgeOre += 3;
      this.runEclipseCores += 1;
      this.hp = Math.min(this.maxHp, this.hp + 30);
      this.showBanner('SECRET RELIC CHEST: +85 SHARDS · +3 ORE · +1 CORE', 3.0);
      this.vfx.spawnRing(chest.x, 0.2, chest.z, '#fde047', 0.4, 3.2, 0.4);
      soundEngine.playOrePickup(true);
      this.callbacks.onSaveProgress(85, 0, this.bestStyleRank, null, null, null, this.roadTier, 3, 1);
    }

    // Trigger chambers as player advances (-Z)
    def.chambers.forEach((ch, idx) => {
      if (!this.activatedChambers.has(idx) && this.pz <= ch.triggerZ) {
        this.activateChamber(idx);
      }
    });

    // Check if current chamber is cleared
    const alive = this.enemies.some((e) => e.aiState !== 'dead');
    if (!alive && this.activatedChambers.has(this.currentChamberIndex) && !this.clearedChambers.has(this.currentChamberIndex)) {
      this.clearedChambers.add(this.currentChamberIndex);
      const ch = def.chambers[this.currentChamberIndex];
      this.level?.unlockGate(this.currentChamberIndex);

      if (ch?.isBossChamber) {
        this.running = false;
        soundEngine.setMusicMode('title');
        const bonusOre = 2 + (this.roadTier === 'nightmare' ? 2 : 0);
        const bonusCore = 1 + (this.roadTier === 'nightmare' ? 1 : 0);
        this.runForgeOre += bonusOre;
        this.runEclipseCores += bonusCore;
        this.callbacks.onSaveProgress(
          60,
          0,
          this.bestStyleRank,
          def.bossId,
          null,
          this.stageId,
          this.roadTier,
          bonusOre,
          bonusCore
        );
        this.callbacks.onRunVictory({
          victory: true,
          biomeName: ch.name,
          roadTier: this.roadTier,
          kills: this.kills,
          shardsEarned: this.runShards + 60,
          forgeOreEarned: this.runForgeOre,
          eclipseCoresEarned: this.runEclipseCores,
          bestStyleRank: this.bestStyleRank,
          perfectParries: this.perfectParries,
          perfectDodges: this.perfectDodges,
          runTimeSec: this.runTimeSec,
        });
      } else if (ch?.grantRelicOnClear && !this.pendingRewardAfterChamber) {
        this.pendingRewardAfterChamber = true;
        this.paused = true;
        this.callbacks.onEncounterRewardRequest();
      } else {
        this.showBanner('CHAMBER SEAL BROKEN — ADVANCE', 2.4);
      }
    }
  }

  private updateCamera(dt: number): void {
    // Soft auto-align toward lock-on target if active
    const locked =
      this.lockTargetId !== null
        ? this.enemies.find((e) => e.id === this.lockTargetId && e.aiState !== 'dead')
        : null;

    if (locked) {
      const desiredYaw = Math.atan2(this.px - locked.x, this.pz - locked.z);
      let diff = desiredYaw - this.camYaw;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;
      this.camYaw += diff * Math.min(1, dt * 4.5);
    }

    // Look target slightly framed between Kaelen and locked enemy
    _camTarget.set(this.px, this.py + 1.48, this.pz);
    if (locked) {
      _camTarget.x = this.px * 0.78 + locked.x * 0.22;
      _camTarget.z = this.pz * 0.78 + locked.z * 0.22;
    }

    // Desired third-person orbit camera position
    const horizDist = Math.cos(this.camPitch) * this.camDist;
    const vertOffset = Math.sin(this.camPitch) * this.camDist;
    _camDesired.set(
      _camTarget.x + Math.sin(this.camYaw) * horizDist,
      _camTarget.y + vertOffset,
      _camTarget.z + Math.cos(this.camYaw) * horizDist
    );

    // Wall/pillar camera collision prevention ray-step
    if (this.level) {
      _camDir.subVectors(_camDesired, _camTarget);
      const totalLen = _camDir.length();
      if (totalLen > 0.2) {
        _camDir.divideScalar(totalLen);
        const steps = 10;
        let safeDist = totalLen;
        for (let s = 1; s <= steps; s++) {
          const d = (s / steps) * totalLen;
          _rayHit.copy(_camTarget).addScaledVector(_camDir, d);
          let blocked = false;
          for (const c of this.level.colliders) {
            if (!c.blocksCamera) continue;
            if (
              _rayHit.y <= c.maxY &&
              _rayHit.x >= c.minX - 0.35 &&
              _rayHit.x <= c.maxX + 0.35 &&
              _rayHit.z >= c.minZ - 0.35 &&
              _rayHit.z <= c.maxZ + 0.35
            ) {
              blocked = true;
              break;
            }
          }
          if (blocked) {
            safeDist = Math.max(1.4, ((s - 1) / steps) * totalLen);
            break;
          }
        }
        _camDesired.copy(_camTarget).addScaledVector(_camDir, safeDist);
      }
    }

    // Keep camera above floor
    const camFloor = this.level ? this.level.heightAt(_camDesired.x, _camDesired.z, _camDesired.y) : 0;
    if (_camDesired.y < camFloor + 0.65) _camDesired.y = camFloor + 0.65;

    // Exponential damping follow
    const damp = 1 - Math.exp(-14 * dt);
    this.camera.position.lerp(_camDesired, damp);

    // Dynamic FOV punch for DMC5 dash / Stinger / slow-mo finishers
    this.camFovOffset += (0 - this.camFovOffset) * (1 - Math.exp(-8 * dt));
    const targetFov = 58 + this.camFovOffset;
    if (Math.abs(this.camera.fov - targetFov) > 0.05) {
      this.camera.fov = targetFov;
      this.camera.updateProjectionMatrix();
    }

    // Screen shake trauma
    if (this.shakeTrauma > 0) {
      const sh = this.shakeTrauma * this.shakeTrauma * 0.28 * (this.saveData.settings.screenShakeScale ?? 1);
      this.camera.position.x += (Math.random() - 0.5) * sh;
      this.camera.position.y += (Math.random() - 0.5) * sh;
    }

    this.camera.lookAt(_camTarget);
  }

  private emitHud(): void {
    const def = STAGES_3D[this.stageId];
    const ch = def.chambers[this.currentChamberIndex] || def.chambers[0];
    const rankObj = RANK_LADDER[this.styleRankIndex] ?? RANK_LADDER[0];
    const aliveEnemies = this.enemies.filter((e) => e.aiState !== 'dead');
    const boss = aliveEnemies.find((e) => e.isBoss) || null;
    const locked =
      this.lockTargetId !== null
        ? aliveEnemies.find((e) => e.id === this.lockTargetId) || null
        : null;

    this.callbacks.onHudUpdate({
      mode: '3d',
      hp: Math.round(this.hp),
      maxHp: this.maxHp,
      energy: Math.round(this.energy),
      maxEnergy: this.maxEnergy,
      weapon: this.weapon,
      weaponLevel: this.saveData.weaponLevels?.[this.weapon] ?? 1,
      oath: this.oath,
      roadTier: this.roadTier,
      comboCount: this.comboCount,
      styleRank: rankObj.rank,
      styleTitle: rankObj.title,
      stylePoints: Math.round(this.stylePoints),
      royalCharge: this.royalCharge,
      lastMoveName: this.lastMoveName,
      biomeIndex: this.stageIndex,
      biomeId: this.stageId,
      biomeName: ch.name,
      waveIndex: this.currentChamberIndex + 1,
      totalWaves: def.chambers.length,
      chamberName: ch.name,
      chamberIndex: this.currentChamberIndex + 1,
      totalChambers: def.chambers.length,
      lockTargetName: locked ? locked.name : null,
      lockTargetHpPct: locked ? Math.max(0, locked.hp / Math.max(1, locked.maxHp)) : 0,
      runShards: this.runShards,
      runForgeOre: this.runForgeOre,
      runEclipseCores: this.runEclipseCores,
      activeRelics: [...this.activeRelics],
      parryCooldownPct: Math.min(1, this.parryCooldown / 0.6),
      specialCooldownPct: Math.min(1, this.specialCooldown / 2.6),
      dodgeCooldownPct: Math.min(1, this.dodgeCooldown / 0.5),
      switchBurstCooldownPct: Math.min(1, this.switchBurstCooldown / 0.9),
      eclipseTriggerActive: this.eclipseActive,
      eclipseTriggerCooldownPct: Math.min(1, this.eclipseCooldown / 16),
      lockedOn: Boolean(locked),
      enemiesRemaining: aliveEnemies.length,
      boss: boss
        ? {
            name: boss.name,
            title: boss.title,
            hp: Math.round(boss.hp),
            maxHp: boss.maxHp,
            poise: Math.round(boss.poise),
            maxPoise: boss.maxPoise,
            phase: boss.phase,
            staggered: boss.aiState === 'staggered',
          }
        : null,
      bannerText: this.bannerText,
      gamepadConnected: this.gamepadConnected,
      gamepadVendor: this.gamepadVendor,
      gamepadName: this.gamepadName,
      fps: this.fpsCounter,
      runTimeSec: this.runTimeSec,
      perfectParries: this.perfectParries,
      perfectDodges: this.perfectDodges,
      kills: this.kills,
    });
  }

  public destroy(): void {
    if (this.destroyed) return;
    this.destroyed = true;
    this.running = false;
    if (this.rafId !== null) window.cancelAnimationFrame(this.rafId);

    window.removeEventListener('resize', this.onResizeBound);
    window.removeEventListener('keydown', this.onKeyDownBound);
    window.removeEventListener('keyup', this.onKeyUpBound);
    this.renderer.domElement.removeEventListener('mousedown', this.onMouseDownBound);
    window.removeEventListener('mousemove', this.onMouseMoveBound);
    window.removeEventListener('mouseup', this.onMouseUpBound);
    this.renderer.domElement.removeEventListener('wheel', this.onWheelBound);
    this.renderer.domElement.removeEventListener('contextmenu', this.onContextMenuBound);
    this.renderer.domElement.removeEventListener('webglcontextlost', this.onContextLostBound);
    this.renderer.domElement.removeEventListener('webglcontextrestored', this.onContextRestoredBound);

    this.clearLevelAndEnemies();
    this.vfx.dispose();
    this.scene.remove(this.playerRig.root);
    this.playerRig.dispose();
    this.textures.dispose();
    this.envRenderTarget.dispose();
    this.pmremGenerator.dispose();
    this.renderer.dispose();
    if (this.renderer.domElement.parentElement === this.container) {
      this.container.removeChild(this.renderer.domElement);
    }
  }
}
