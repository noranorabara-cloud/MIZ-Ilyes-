import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ArmoryModal } from './components/ArmoryModal';
import { CutsceneModal } from './components/CutsceneModal';
import { GameHud } from './components/GameHud';
import { GameHud3D } from './components/GameHud3D';
import { EndRunModal, PauseModal, RewardModal, SettingsModal } from './components/GameModals';
import { OstModal } from './components/OstModal';
import { ApkDownloadModal, OfflineIndicator } from './components/PWAInstallBanner';
import { Stages3DModal } from './components/Stages3DModal';
import { StagesModal } from './components/StagesModal';
import { TitleScreen } from './components/TitleScreen';
import { TouchControls } from './components/TouchControls';
import { TouchControls3D } from './components/TouchControls3D';
import { TutorialModal } from './components/TutorialModal';
import { soundEngine } from './game/audio/SoundEngine';
import { BIOMES, RELICS, RUNES, SKILL_TREE_NODES } from './game/data/progression';
import { GameEngine, type RunSummary } from './game/engine/GameEngine';
import { GameEngine3D } from './game/engine3d/GameEngine3D';
import { STAGE_3D_ORDER } from './game/engine3d/stage3dData';
import { getDirection } from './game/i18n/translations';
import {
  getWeaponUpgradeCost,
  loadSaveData,
  MAX_WEAPON_LEVEL,
  maxStyleRank,
  persistSaveData,
  resetSaveData,
} from './game/storage/saveSystem';
import type {
  GameMode,
  GamepadVendor,
  GameScreenState,
  GameSettings,
  HudSnapshot,
  Language,
  OathModifierId,
  OstConfig,
  RelicDef,
  RoadTier,
  SaveData,
  SkillNodeId,
  StyleRank,
  WeaponId,
} from './game/types';
import { usePWAInstall } from './hooks/usePWAInstall';

interface PendingCutscene {
  mode: 'start' | 'advance';
  gameMode: GameMode;
  biomeIndex: number;
  oath: OathModifierId;
  roadTier: RoadTier;
}

function detectGamepadVendorFromId(id: string): GamepadVendor {
  const lower = id.toLowerCase();
  if (
    lower.includes('sony') ||
    lower.includes('playstation') ||
    lower.includes('dualsense') ||
    lower.includes('dualshock') ||
    lower.includes('054c') ||
    lower.includes('wireless controller')
  ) {
    return 'playstation';
  }
  if (
    lower.includes('xbox') ||
    lower.includes('microsoft') ||
    lower.includes('xinput') ||
    lower.includes('045e')
  ) {
    return 'xbox';
  }
  return 'generic';
}

export default function App() {
  const [saveData, setSaveData] = useState<SaveData>(() => loadSaveData());
  const [activeMode, setActiveMode] = useState<GameMode>(() => loadSaveData().preferredMode ?? '3d');
  const [screen, setScreen] = useState<GameScreenState>('TITLE_MENU');
  const [previousScreen, setPreviousScreen] = useState<GameScreenState>('TITLE_MENU');
  const [hud, setHud] = useState<HudSnapshot | null>(null);
  const [rewardChoices, setRewardChoices] = useState<RelicDef[]>([]);
  const [runSummary, setRunSummary] = useState<RunSummary | null>(null);
  const [lastStartBiome, setLastStartBiome] = useState(0);
  const [lastStart3DStage, setLastStart3DStage] = useState(0);
  const [lastOath, setLastOath] = useState<OathModifierId>('standard');
  const [lastRoadTier, setLastRoadTier] = useState<RoadTier>('normal');
  const [pendingCutscene, setPendingCutscene] = useState<PendingCutscene | null>(null);
  const [ostModalOpen, setOstModalOpen] = useState(false);
  const [tutorialOpen, setTutorialOpen] = useState(() => !loadSaveData().tutorialSeen);
  const [installModalOpen, setInstallModalOpen] = useState(false);
  const [menuGamepadVendor, setMenuGamepadVendor] = useState<GamepadVendor>('none');

  const pwa = usePWAInstall();

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const engineRef = useRef<GameEngine | null>(null);
  const container3DRef = useRef<HTMLDivElement | null>(null);
  const engine3DRef = useRef<GameEngine3D | null>(null);
  const activeModeRef = useRef<GameMode>(activeMode);
  const saveRef = useRef<SaveData>(saveData);
  const screenRef = useRef<GameScreenState>(screen);
  const lastOathRef = useRef<OathModifierId>(lastOath);
  const lastRoadTierRef = useRef<RoadTier>(lastRoadTier);
  const resumeAfterOstRef = useRef(false);

  const language = saveData.settings.language ?? 'en';

  useEffect(() => {
    activeModeRef.current = activeMode;
  }, [activeMode]);

  useEffect(() => {
    saveRef.current = saveData;
    persistSaveData(saveData);
    soundEngine.setVolumes(
      saveData.settings.musicVolume,
      saveData.settings.sfxVolume,
      saveData.settings.muted
    );
    soundEngine.setCustomOstConfig({
      mode: saveData.ost.mode,
      activeTrack: saveData.ost.activeTrack,
      bossTrack: saveData.ost.bossTrack,
    });
    engineRef.current?.updateSaveData(saveData);
    engine3DRef.current?.updateSaveData(saveData);
  }, [saveData]);

  useEffect(() => {
    document.documentElement.lang = language;
    document.documentElement.dir = getDirection(language);
  }, [language]);

  useEffect(() => {
    screenRef.current = screen;
  }, [screen]);

  useEffect(() => {
    lastOathRef.current = lastOath;
  }, [lastOath]);

  useEffect(() => {
    lastRoadTierRef.current = lastRoadTier;
  }, [lastRoadTier]);

  useEffect(() => {
    const syncPads = () => {
      const pads = navigator.getGamepads?.() || [];
      const pad = Array.from(pads).find((p) => p && p.connected);
      setMenuGamepadVendor(pad ? detectGamepadVendorFromId(pad.id) : 'none');
    };
    syncPads();
    window.addEventListener('gamepadconnected', syncPads);
    window.addEventListener('gamepaddisconnected', syncPads);
    return () => {
      window.removeEventListener('gamepadconnected', syncPads);
      window.removeEventListener('gamepaddisconnected', syncPads);
    };
  }, []);

  const isTouchCapable = useMemo(() => {
    if (typeof window === 'undefined') return false;
    return 'ontouchstart' in window || navigator.maxTouchPoints > 0;
  }, []);

  const showTouchOverlay =
    screen === 'PLAYING' &&
    (saveData.settings.touchControlsMode === 'always' ||
      (saveData.settings.touchControlsMode === 'auto' && isTouchCapable));

  const openRewards = useCallback((activeRelics: string[]) => {
    const pool = RELICS.filter((r) => !activeRelics.includes(r.id));
    const shuffled = [...pool].sort(() => Math.random() - 0.5);
    setRewardChoices(shuffled.slice(0, 3));
    setScreen('REWARD_PICK');
  }, []);

  // Initialize isolated GameEngine once when canvas mounts
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const engine = new GameEngine(canvas, saveRef.current, {
      onHudUpdate: (snapshot) => {
        setHud(snapshot);
      },
      onPauseRequest: () => {
        const curr = screenRef.current;
        if (curr === 'PLAYING') {
          engineRef.current?.pause();
          setScreen('PAUSED');
        } else if (curr === 'PAUSED') {
          engineRef.current?.resume();
          setScreen('PLAYING');
        }
      },
      onEncounterRewardRequest: () => {
        setHud((latestHud) => {
          openRewards(latestHud?.activeRelics || []);
          return latestHud;
        });
      },
      onStageTransitionCutscene: (nextBiomeIndex) => {
        setPendingCutscene({
          mode: 'advance',
          gameMode: '2d',
          biomeIndex: nextBiomeIndex,
          oath: lastOathRef.current,
          roadTier: lastRoadTierRef.current,
        });
        setScreen('CUTSCENE');
      },
      onRunVictory: (summary) => {
        setRunSummary(summary);
        setSaveData((prev) => ({
          ...prev,
          runsCompleted: prev.runsCompleted + 1,
          bestStyleRank: maxStyleRank(prev.bestStyleRank, summary.bestStyleRank),
        }));
        setScreen('VICTORY');
      },
      onRunGameOver: (summary) => {
        setRunSummary(summary);
        setSaveData((prev) => ({
          ...prev,
          bestStyleRank: maxStyleRank(prev.bestStyleRank, summary.bestStyleRank),
        }));
        setScreen('GAME_OVER');
      },
      onSaveProgress: (
        shardsEarned,
        kills,
        bestRank,
        bossId,
        enemyId,
        clearedBiomeId,
        roadTier,
        forgeOreEarned = 0,
        eclipseCoresEarned = 0
      ) => {
        setSaveData((prev) => ({
          ...prev,
          eclipseShards: prev.eclipseShards + shardsEarned,
          forgeOre: (prev.forgeOre ?? 0) + forgeOreEarned,
          eclipseCores: (prev.eclipseCores ?? 0) + eclipseCoresEarned,
          totalKills: prev.totalKills + kills,
          bestStyleRank: maxStyleRank(prev.bestStyleRank, bestRank as StyleRank),
          enemyKillsById: enemyId
            ? {
                ...prev.enemyKillsById,
                [enemyId]: (prev.enemyKillsById?.[enemyId] || 0) + 1,
              }
            : prev.enemyKillsById,
          bossesDefeated:
            bossId && !prev.bossesDefeated.includes(bossId)
              ? [...prev.bossesDefeated, bossId]
              : prev.bossesDefeated,
          clearedBiomes:
            clearedBiomeId && !prev.clearedBiomes.includes(clearedBiomeId)
              ? [...prev.clearedBiomes, clearedBiomeId]
              : prev.clearedBiomes,
          clearedNightmareBiomes:
            roadTier === 'nightmare' &&
            clearedBiomeId &&
            !(prev.clearedNightmareBiomes || []).includes(clearedBiomeId)
              ? [...(prev.clearedNightmareBiomes || []), clearedBiomeId]
              : prev.clearedNightmareBiomes || [],
        }));
      },
    });

    engineRef.current = engine;
    return () => {
      engine.destroy();
      engineRef.current = null;
    };
  }, [openRewards]);

  // Initialize isolated 3D GameEngine3D ONLY when activeMode === '3d' and not on menu/stages/cutscene
  const shouldMount3D =
    activeMode === '3d' &&
    screen !== 'TITLE_MENU' &&
    screen !== 'STAGES' &&
    screen !== 'CUTSCENE' &&
    !(screen === 'ARMORY' && previousScreen === 'TITLE_MENU') &&
    !(screen === 'SETTINGS' && previousScreen === 'TITLE_MENU');

  useEffect(() => {
    if (!shouldMount3D) return;
    const container = container3DRef.current;
    if (!container) return;

    const engine3d = new GameEngine3D(container, saveRef.current, {
      onHudUpdate: (snapshot) => setHud(snapshot),
      onPauseRequest: () => {
        const curr = screenRef.current;
        if (curr === 'PLAYING') {
          engine3DRef.current?.pause();
          setScreen('PAUSED');
        } else if (curr === 'PAUSED') {
          engine3DRef.current?.resume();
          setScreen('PLAYING');
        }
      },
      onEncounterRewardRequest: () => {
        setHud((latestHud) => {
          openRewards(latestHud?.activeRelics || []);
          return latestHud;
        });
      },
      onRunVictory: (summary) => {
        setRunSummary(summary);
        setSaveData((prev) => ({
          ...prev,
          runsCompleted: prev.runsCompleted + 1,
          bestStyleRank: maxStyleRank(prev.bestStyleRank, summary.bestStyleRank),
        }));
        setScreen('VICTORY');
      },
      onRunGameOver: (summary) => {
        setRunSummary(summary);
        setSaveData((prev) => ({
          ...prev,
          bestStyleRank: maxStyleRank(prev.bestStyleRank, summary.bestStyleRank),
        }));
        setScreen('GAME_OVER');
      },
      onSaveProgress: (
        shardsEarned,
        kills,
        bestRank,
        bossId,
        enemyId,
        clearedStageId,
        roadTier,
        forgeOreEarned = 0,
        eclipseCoresEarned = 0
      ) => {
        setSaveData((prev) => ({
          ...prev,
          eclipseShards: prev.eclipseShards + shardsEarned,
          forgeOre: (prev.forgeOre ?? 0) + forgeOreEarned,
          eclipseCores: (prev.eclipseCores ?? 0) + eclipseCoresEarned,
          totalKills: prev.totalKills + kills,
          bestStyleRank: maxStyleRank(prev.bestStyleRank, bestRank as StyleRank),
          enemyKillsById: enemyId
            ? {
                ...prev.enemyKillsById,
                [enemyId]: (prev.enemyKillsById?.[enemyId] || 0) + 1,
              }
            : prev.enemyKillsById,
          bosses3DDefeated:
            bossId && !(prev.bosses3DDefeated || []).includes(bossId)
              ? [...(prev.bosses3DDefeated || []), bossId]
              : prev.bosses3DDefeated || [],
          cleared3DStages:
            clearedStageId && !(prev.cleared3DStages || []).includes(clearedStageId)
              ? [...(prev.cleared3DStages || []), clearedStageId]
              : prev.cleared3DStages || [],
          cleared3DNightmareStages:
            roadTier === 'nightmare' &&
            clearedStageId &&
            !(prev.cleared3DNightmareStages || []).includes(clearedStageId)
              ? [...(prev.cleared3DNightmareStages || []), clearedStageId]
              : prev.cleared3DNightmareStages || [],
        }));
      },
    });

    engine3DRef.current = engine3d;
    engine3d.startNewRun(lastStart3DStage, lastOathRef.current, lastRoadTierRef.current);

    return () => {
      engine3d.destroy();
      engine3DRef.current = null;
    };
  }, [shouldMount3D, lastStart3DStage, openRewards]);

  const handleSelectMode = useCallback((mode: GameMode) => {
    soundEngine.unlock();
    soundEngine.playUiClick(false);
    setActiveMode(mode);
    setSaveData((prev) => ({ ...prev, preferredMode: mode }));
  }, []);

  const handleStartRun = useCallback(
    (
      startBiomeIndex: number,
      oath: OathModifierId = 'standard',
      roadTier: RoadTier = 'normal'
    ) => {
      soundEngine.unlock();
      soundEngine.playUiClick(true);
      setLastOath(oath);
      setLastRoadTier(roadTier);
      setRunSummary(null);

      if (activeModeRef.current === '3d') {
        engineRef.current?.stop();
        setLastStart3DStage(startBiomeIndex);
        setPendingCutscene({
          mode: 'start',
          gameMode: '3d',
          biomeIndex: startBiomeIndex,
          oath,
          roadTier,
        });
        setScreen('CUTSCENE');
        return;
      }

      setLastStartBiome(startBiomeIndex);
      setPendingCutscene({
        mode: 'start',
        gameMode: '2d',
        biomeIndex: startBiomeIndex,
        oath,
        roadTier,
      });
      setScreen('CUTSCENE');
    },
    []
  );

  const handleContinueHunt = useCallback(() => {
    if (activeModeRef.current === '3d') {
      const next3D = STAGE_3D_ORDER.findIndex(
        (id) => !(saveRef.current.cleared3DStages || []).includes(id)
      );
      handleStartRun(next3D >= 0 ? next3D : lastStart3DStage, lastOath, lastRoadTier);
      return;
    }
    const nextUnclearedIndex = BIOMES.findIndex(
      (b) => !saveRef.current.clearedBiomes?.includes(b.id)
    );
    const targetIdx = nextUnclearedIndex >= 0 ? nextUnclearedIndex : lastStartBiome;
    handleStartRun(targetIdx, lastOath, lastRoadTier);
  }, [handleStartRun, lastOath, lastRoadTier, lastStart3DStage, lastStartBiome]);

  const handleCompleteCutscene = useCallback(() => {
    soundEngine.unlock();
    soundEngine.playUiClick(true);
    const current = pendingCutscene;
    setPendingCutscene(null);
    if (current?.gameMode === '3d') {
      setLastStart3DStage(current.biomeIndex);
      setScreen('PLAYING');
      return;
    }
    setScreen('PLAYING');
    if (current?.mode === 'advance') {
      engineRef.current?.resume();
    } else if (current) {
      engineRef.current?.startNewRun(current.biomeIndex, current.oath, current.roadTier);
    } else {
      engineRef.current?.startNewRun(lastStartBiome, lastOath, lastRoadTier);
    }
  }, [lastOath, lastRoadTier, lastStartBiome, pendingCutscene]);

  const handleToggleMute = useCallback(() => {
    soundEngine.unlock();
    setSaveData((prev) => ({
      ...prev,
      settings: { ...prev.settings, muted: !prev.settings.muted },
    }));
  }, []);

  const handleEquipWeapon = useCallback((weapon: WeaponId) => {
    soundEngine.unlock();
    soundEngine.playUiClick(true);
    setSaveData((prev) => ({ ...prev, equippedWeapon: weapon }));
    if (screenRef.current === 'PLAYING') {
      if (activeModeRef.current === '3d') {
        engine3DRef.current?.equipWeaponInRun(weapon);
      } else {
        engineRef.current?.equipWeaponInRun(weapon);
      }
    }
  }, []);

  const handleUpgradeWeapon = useCallback((weapon: WeaponId) => {
    soundEngine.unlock();
    setSaveData((prev) => {
      const currentLevel = prev.weaponLevels?.[weapon] ?? 1;
      if (currentLevel >= MAX_WEAPON_LEVEL) return prev;
      const cost = getWeaponUpgradeCost(currentLevel);
      if (
        prev.eclipseShards < cost.shards ||
        (prev.forgeOre ?? 0) < cost.ore ||
        (prev.eclipseCores ?? 0) < cost.cores
      ) {
        return prev;
      }
      soundEngine.playUiClick(true);
      return {
        ...prev,
        eclipseShards: prev.eclipseShards - cost.shards,
        forgeOre: (prev.forgeOre ?? 0) - cost.ore,
        eclipseCores: (prev.eclipseCores ?? 0) - cost.cores,
        weaponLevels: {
          ...prev.weaponLevels,
          [weapon]: currentLevel + 1,
        },
      };
    });
  }, []);

  const handleUnlockSkillNode = useCallback((nodeId: SkillNodeId) => {
    soundEngine.unlock();
    const def = SKILL_TREE_NODES.find((n) => n.id === nodeId);
    if (!def) return;
    setSaveData((prev) => {
      const nodes = prev.skillNodes || {};
      const currentRank = nodes[nodeId] ?? 0;
      if (currentRank >= def.maxRank) return prev;
      const prereqsMet =
        def.prereqIds.length === 0 || def.prereqIds.every((pid) => (nodes[pid] ?? 0) > 0);
      if (!prereqsMet) return prev;
      const cost = def.baseCost + currentRank * def.costStep;
      if (prev.eclipseShards < cost) return prev;
      soundEngine.playUiClick(true);
      return {
        ...prev,
        eclipseShards: prev.eclipseShards - cost,
        skillNodes: {
          ...nodes,
          [nodeId]: currentRank + 1,
        },
      };
    });
  }, []);

  const handleToggleRune = useCallback((runeId: string) => {
    soundEngine.unlock();
    const rune = RUNES.find((r) => r.id === runeId);
    if (!rune) return;
    setSaveData((prev) => {
      if (!prev.unlockedRunes.includes(runeId)) {
        if (prev.eclipseShards < rune.unlockCost) return prev;
        soundEngine.playUiClick(true);
        const equipped =
          prev.equippedRunes.length < 3
            ? [...prev.equippedRunes, runeId]
            : prev.equippedRunes;
        return {
          ...prev,
          eclipseShards: prev.eclipseShards - rune.unlockCost,
          unlockedRunes: [...prev.unlockedRunes, runeId],
          equippedRunes: equipped,
        };
      }
      soundEngine.playUiClick(false);
      if (prev.equippedRunes.includes(runeId)) {
        return {
          ...prev,
          equippedRunes: prev.equippedRunes.filter((id) => id !== runeId),
        };
      }
      const next =
        prev.equippedRunes.length >= 3
          ? [...prev.equippedRunes.slice(1), runeId]
          : [...prev.equippedRunes, runeId];
      return { ...prev, equippedRunes: next };
    });
  }, []);

  const handlePickReward = useCallback((relicId: string) => {
    soundEngine.playUiClick(true);
    if (relicId !== 'shrine_heal') {
      setSaveData((prev) =>
        prev.discoveredRelics.includes(relicId)
          ? prev
          : { ...prev, discoveredRelics: [...prev.discoveredRelics, relicId] }
      );
    }
    setScreen('PLAYING');
    if (activeModeRef.current === '3d') {
      engine3DRef.current?.applyRelicReward(relicId);
    } else {
      engineRef.current?.applyRelicReward(relicId);
    }
  }, []);

  const handleUpdateSettings = useCallback((patch: Partial<GameSettings>) => {
    setSaveData((prev) => ({
      ...prev,
      settings: { ...prev.settings, ...patch },
    }));
  }, []);

  const handleChangeLanguage = useCallback((lang: Language) => {
    soundEngine.playUiClick(false);
    setSaveData((prev) => ({
      ...prev,
      settings: { ...prev.settings, language: lang },
    }));
  }, []);

  const handleResetSave = useCallback(() => {
    const fresh = resetSaveData();
    setSaveData(fresh);
  }, []);

  const handleUpdateOst = useCallback((ost: OstConfig) => {
    setSaveData((prev) => ({ ...prev, ost }));
  }, []);

  const handleOpenOst = useCallback(() => {
    soundEngine.unlock();
    soundEngine.playUiClick(false);
    if (screenRef.current === 'PLAYING') {
      if (activeModeRef.current === '3d') engine3DRef.current?.pause();
      else engineRef.current?.pause();
      resumeAfterOstRef.current = true;
    } else {
      resumeAfterOstRef.current = false;
    }
    setOstModalOpen(true);
  }, []);

  const handleCloseOst = useCallback(() => {
    setOstModalOpen(false);
    if (resumeAfterOstRef.current && screenRef.current === 'PLAYING') {
      if (activeModeRef.current === '3d') engine3DRef.current?.resume();
      else engineRef.current?.resume();
    }
    resumeAfterOstRef.current = false;
  }, []);

  const handleCompleteTutorial = useCallback(() => {
    soundEngine.playUiClick(false);
    setTutorialOpen(false);
    setSaveData((prev) => (prev.tutorialSeen ? prev : { ...prev, tutorialSeen: true }));
  }, []);

  const handleQuitToTitle = useCallback(() => {
    engineRef.current?.stop();
    engine3DRef.current?.stop();
    soundEngine.setMusicMode('title');
    setScreen('TITLE_MENU');
  }, []);

  const isCanvasHidden =
    screen === 'TITLE_MENU' || screen === 'STAGES' || screen === 'CUTSCENE';

  const activeGamepadVendor = hud?.gamepadVendor ?? menuGamepadVendor;

  return (
    <main dir="ltr" className="relative w-screen h-screen overflow-hidden bg-[#08090d]">
      {/* Isolated 2D Game Canvas Container (always preserved when in 2D mode) */}
      <div
        dir="ltr"
        className={`absolute inset-0 ${
          isCanvasHidden || activeMode !== '2d' ? 'opacity-0 pointer-events-none' : 'opacity-100'
        }`}
      >
        <canvas
          ref={canvasRef}
          onMouseDown={(e) => {
            if (screen !== 'PLAYING' || activeMode !== '2d') return;
            if (e.button === 0) engineRef.current?.triggerAction('light');
            else if (e.button === 2) engineRef.current?.triggerAction('heavy');
          }}
          onContextMenu={(e) => e.preventDefault()}
          className="block w-full h-full cursor-crosshair"
        />
      </div>

      {/* Isolated 3D WebGL Viewport Container (only mounted during 3D mode gameplay) */}
      {shouldMount3D && (
        <div
          ref={container3DRef}
          dir="ltr"
          className="absolute inset-0 w-full h-full"
        />
      )}

      {/* Title Screen */}
      {screen === 'TITLE_MENU' && (
        <TitleScreen
          saveData={saveData}
          activeMode={activeMode}
          onSelectMode={handleSelectMode}
          onContinueHunt={handleContinueHunt}
          onOpenStages={() => {
            soundEngine.unlock();
            soundEngine.playUiClick(false);
            setPreviousScreen('TITLE_MENU');
            setScreen('STAGES');
          }}
          onOpenArmory={() => {
            soundEngine.unlock();
            soundEngine.playUiClick(false);
            soundEngine.setMusicMode('title');
            setPreviousScreen('TITLE_MENU');
            setScreen('ARMORY');
          }}
          onOpenTutorial={() => {
            soundEngine.unlock();
            soundEngine.playUiClick(false);
            setTutorialOpen(true);
          }}
          onOpenSettings={() => {
            soundEngine.unlock();
            soundEngine.playUiClick(false);
            setPreviousScreen('TITLE_MENU');
            setScreen('SETTINGS');
          }}
          onOpenOst={handleOpenOst}
          onOpenInstall={() => {
            soundEngine.unlock();
            soundEngine.playUiClick(false);
            setInstallModalOpen(true);
          }}
          onChangeLanguage={handleChangeLanguage}
          onToggleMute={handleToggleMute}
        />
      )}

      {/* Stages Selector (2D Castle Road vs 3D Realms) */}
      {screen === 'STAGES' && activeMode === '2d' && (
        <StagesModal
          saveData={saveData}
          language={language}
          initialStageIndex={lastStartBiome}
          initialOath={lastOath}
          initialRoadTier={lastRoadTier}
          onLaunchStage={handleStartRun}
          onClose={() => setScreen('TITLE_MENU')}
        />
      )}

      {screen === 'STAGES' && activeMode === '3d' && (
        <Stages3DModal
          saveData={saveData}
          language={language}
          initialStageIndex={lastStart3DStage}
          initialOath={lastOath}
          initialRoadTier={lastRoadTier}
          onLaunchStage={handleStartRun}
          onClose={() => setScreen('TITLE_MENU')}
        />
      )}

      {/* Pre-Stage Cutscene (2D Castle Road & 3D Realms) */}
      {screen === 'CUTSCENE' && pendingCutscene && (
        <CutsceneModal
          mode={pendingCutscene.gameMode}
          biomeIndex={pendingCutscene.biomeIndex}
          language={language}
          roadTier={pendingCutscene.roadTier}
          controllerStyle={saveData.settings.controllerPromptStyle}
          detectedVendor={activeGamepadVendor}
          onComplete={handleCompleteCutscene}
        />
      )}

      {/* Active Gameplay HUD (2D vs 3D) */}
      {!isCanvasHidden && hud && activeMode === '2d' && (
        <GameHud
          hud={hud}
          language={language}
          controllerPromptStyle={saveData.settings.controllerPromptStyle}
          muted={saveData.settings.muted}
          customOstActive={saveData.ost.mode === 'custom' && !!saveData.ost.activeTrack}
          onPause={() => {
            engineRef.current?.pause();
            setScreen('PAUSED');
          }}
          onToggleMute={handleToggleMute}
          onOpenOst={handleOpenOst}
        />
      )}

      {!isCanvasHidden && hud && activeMode === '3d' && (
        <GameHud3D
          hud={hud}
          language={language}
          controllerPromptStyle={saveData.settings.controllerPromptStyle}
          muted={saveData.settings.muted}
          customOstActive={saveData.ost.mode === 'custom' && !!saveData.ost.activeTrack}
          onPause={() => {
            engine3DRef.current?.pause();
            setScreen('PAUSED');
          }}
          onToggleMute={handleToggleMute}
          onOpenOst={handleOpenOst}
        />
      )}

      {/* Multi-Touch Controls Overlay (2D vs 3D) */}
      {showTouchOverlay && activeMode === '2d' && (
        <TouchControls
          scale={saveData.settings.touchScale}
          opacity={saveData.settings.touchOpacity}
          language={language}
          hud={hud}
          onMove={(x, y) => engineRef.current?.setTouchMove(x, y)}
          onAction={(action) => engineRef.current?.triggerAction(action)}
          onSelectWeapon={handleEquipWeapon}
        />
      )}

      {showTouchOverlay && activeMode === '3d' && (
        <TouchControls3D
          scale={saveData.settings.touchScale}
          opacity={saveData.settings.touchOpacity}
          language={language}
          hud={hud}
          onMove={(x, y) => engine3DRef.current?.setTouchMove(x, y)}
          onCameraDrag={(dx, dy) => engine3DRef.current?.addCameraDelta(dx, dy)}
          onAction={(action) => engine3DRef.current?.triggerAction(action)}
          onSelectWeapon={handleEquipWeapon}
        />
      )}

      {/* Modals */}
      {screen === 'PAUSED' && (
        <PauseModal
          hud={hud}
          saveData={saveData}
          onResume={() => {
            if (activeMode === '3d') engine3DRef.current?.resume();
            else engineRef.current?.resume();
            setScreen('PLAYING');
          }}
          onRestart={() => {
            if (activeMode === '3d') {
              engine3DRef.current?.startNewRun(lastStart3DStage, lastOath, lastRoadTier);
              setScreen('PLAYING');
            } else {
              handleStartRun(lastStartBiome, lastOath, lastRoadTier);
            }
          }}
          onOpenTutorial={() => setTutorialOpen(true)}
          onOpenSettings={() => {
            setPreviousScreen('PAUSED');
            setScreen('SETTINGS');
          }}
          onOpenOst={handleOpenOst}
          onQuitToTitle={handleQuitToTitle}
        />
      )}

      {screen === 'REWARD_PICK' && (
        <RewardModal choices={rewardChoices} language={language} onPick={handlePickReward} />
      )}

      {(screen === 'VICTORY' || screen === 'GAME_OVER') && runSummary && (
        <EndRunModal
          summary={runSummary}
          language={language}
          oath={lastOath}
          onPlayAgain={() => {
            if (activeMode === '3d') {
              engine3DRef.current?.startNewRun(lastStart3DStage, lastOath, lastRoadTier);
              setScreen('PLAYING');
            } else {
              handleStartRun(lastStartBiome, lastOath, lastRoadTier);
            }
          }}
          onOpenArmory={() => {
            setPreviousScreen(screen);
            setScreen('ARMORY');
          }}
          onQuitToTitle={handleQuitToTitle}
        />
      )}

      {screen === 'ARMORY' && (
        <ArmoryModal
          saveData={saveData}
          onClose={() =>
            setScreen(
              previousScreen === 'VICTORY' || previousScreen === 'GAME_OVER'
                ? 'TITLE_MENU'
                : previousScreen
            )
          }
          onEquipWeapon={handleEquipWeapon}
          onUpgradeWeapon={handleUpgradeWeapon}
          onUnlockSkillNode={handleUnlockSkillNode}
          onToggleRune={handleToggleRune}
        />
      )}

      {screen === 'SETTINGS' && (
        <SettingsModal
          saveData={saveData}
          hud={hud}
          onUpdateSettings={handleUpdateSettings}
          onOpenOst={handleOpenOst}
          onResetSave={handleResetSave}
          onClose={() => setScreen(previousScreen)}
        />
      )}

      {ostModalOpen && (
        <OstModal
          ost={saveData.ost}
          language={language}
          onUpdateOst={handleUpdateOst}
          onClose={handleCloseOst}
        />
      )}

      {tutorialOpen && (
        <TutorialModal
          language={language}
          controllerStyle={saveData.settings.controllerPromptStyle}
          detectedVendor={activeGamepadVendor}
          onOpenInstall={() => {
            setTutorialOpen(false);
            setInstallModalOpen(true);
          }}
          onComplete={handleCompleteTutorial}
        />
      )}

      {installModalOpen && (
        <ApkDownloadModal
          language={language}
          isInstallable={pwa.isInstallable}
          isInstalled={pwa.isInstalled}
          isNativeApp={pwa.isNativeApp}
          isIOS={pwa.isIOS}
          onPromptInstall={pwa.promptInstall}
          onClose={() => setInstallModalOpen(false)}
        />
      )}

      <OfflineIndicator language={language} />
    </main>
  );
}
