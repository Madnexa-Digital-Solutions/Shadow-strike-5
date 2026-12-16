/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useCallback, useEffect, useRef, useState } from 'react';
import { createInitialStats } from './game/CombatSystem';
import { CameraUiState, GameEngine } from './game/GameEngine';
import { createDefaultProfile, PlayerProfile } from './game/profile';
import {
  AllSettings,
  createDefaultSettings,
  DetectedGpuProfile,
  GraphicsPreset,
} from './game/settings';
import {
  ControlMode,
  Difficulty,
  HudSnapshot,
  ROUND_DURATION_SECONDS,
  SettingsTab,
  TrackingDiagnostics,
  WarriorId,
} from './game/types';
import { CharacterSelectScreen } from './ui/CharacterSelectScreen';
import { CombatHUD } from './ui/CombatHUD';
import { ControlSelectScreen } from './ui/ControlSelectScreen';
import { MainMenu } from './ui/MainMenu';
import { MatchResultModal, PauseModal } from './ui/Overlays';
import { PlayerIdentityScreen } from './ui/PlayerIdentityScreen';
import { SettingsModal } from './ui/SettingsModal';
import { TrainingArenaHUD } from './ui/TrainingArenaHUD';

const INITIAL_DIAGNOSTICS: TrackingDiagnostics = {
  webcamFps: 0,
  poseFps: 0,
  handFps: 0,
  avgInferenceMs: 0,
  lastInferenceMs: 0,
  responsivenessMs: 0,
  trackingConfidence: 0,
  trackingStatus: 'Inactive',
  activeGesture: 'Neutral',
  renderFps: 60,
  delegateMode: 'None',
  adaptivePoseIntervalMs: 32,
};

const INITIAL_HUD: HudSnapshot = {
  phase: 'menu',
  difficulty: 'shinobi',
  controlMode: 'keyboard',
  playerName: '',
  playerWarriorId: 'shadow_ninja',
  aiWarriorId: 'ronin',
  roundNumber: 1,
  roundTimer: ROUND_DURATION_SECONDS,
  playerHp: 100,
  aiHp: 100,
  playerRoundsWon: 0,
  aiRoundsWon: 0,
  playerCombo: 0,
  aiCombo: 0,
  playerAction: 'idle',
  aiAction: 'idle',
  activeGesture: 'Neutral',
  bannerText: '',
  bannerSubtext: '',
  matchWinner: null,
  victoryMessageIndex: 0,
  lastCallout: null,
  trainingFeedback: null,
  trainingTestedMoves: [],
  activeTrainingKeys: [],
  playerHitFlash: 0,
  stats: createInitialStats(),
  cameraActive: false,
  cameraCalibrated: false,
  muted: false,
  webglLost: false,
  totalWins: 0,
  winStreak: 0,
  diagnostics: INITIAL_DIAGNOSTICS,
};

const INITIAL_CAMERA_UI: CameraUiState = {
  webcamStatus: 'idle',
  webcamError: '',
  modelLoading: false,
  modelReady: false,
  modelError: '',
  calibrated: false,
  liveGesture: 'Neutral',
};

const INITIAL_GPU_PROFILE: DetectedGpuProfile = {
  isSoftwareGl: false,
  gpuName: 'Detecting GPU...',
  recommendedTier: 'medium',
};

export default function App() {
  const canvasMountRef = useRef<HTMLDivElement | null>(null);
  const engineRef = useRef<GameEngine | null>(null);

  const [hud, setHud] = useState<HudSnapshot>(INITIAL_HUD);
  const [cameraUi, setCameraUi] = useState<CameraUiState>(INITIAL_CAMERA_UI);
  const [profile, setProfile] = useState<PlayerProfile>(() => createDefaultProfile());
  const [settings, setSettings] = useState<AllSettings>(() =>
    createDefaultSettings(INITIAL_GPU_PROFILE)
  );
  const [gpuProfile, setGpuProfile] = useState<DetectedGpuProfile>(INITIAL_GPU_PROFILE);
  const [settingsTab, setSettingsTab] = useState<SettingsTab | null>(null);
  const [editingNameOnly, setEditingNameOnly] = useState(false);

  // Mount Three.js GameEngine exactly once inside dedicated isolated ref container
  useEffect(() => {
    const mount = canvasMountRef.current;
    if (!mount) return;

    const engine = new GameEngine(
      mount,
      (snapshot) => setHud(snapshot),
      (camState) => setCameraUi(camState),
      (nextSettings, detectedGpu) => {
        setSettings(nextSettings);
        setGpuProfile(detectedGpu);
      },
      (nextProfile) => setProfile(nextProfile)
    );
    engineRef.current = engine;

    return () => {
      engine.dispose();
      engineRef.current = null;
    };
  }, []);

  const handleSelectDifficulty = useCallback((d: Difficulty) => {
    engineRef.current?.setDifficulty(d);
  }, []);

  const handleStartGame = useCallback(() => {
    setSettingsTab(null);
    setEditingNameOnly(false);
    engineRef.current?.beginStartFlow();
  }, []);

  const handleEditNameFromMenu = useCallback(() => {
    setSettingsTab(null);
    setEditingNameOnly(true);
    engineRef.current?.openIdentityScreen();
  }, []);

  const handleSubmitIdentity = useCallback((name: string, advanceToControlSelect: boolean) => {
    const ok = engineRef.current?.submitPlayerName(name, advanceToControlSelect);
    if (ok && !advanceToControlSelect) {
      setEditingNameOnly(false);
      engineRef.current?.returnToMenu();
    }
  }, []);

  const handleUpdatePlayerNameInSettings = useCallback((name: string): boolean => {
    return engineRef.current?.submitPlayerName(name, false) ?? false;
  }, []);

  const handleResetProfile = useCallback(() => {
    setEditingNameOnly(false);
    engineRef.current?.resetPlayerProfile();
  }, []);

  const handleSelectControlMode = useCallback((mode: ControlMode) => {
    engineRef.current?.selectControlMethod(mode);
  }, []);

  const handleOpenControlSelect = useCallback(() => {
    setSettingsTab(null);
    engineRef.current?.openControlSelect();
  }, []);

  const handleOpenCharacterSelect = useCallback(() => {
    setSettingsTab(null);
    engineRef.current?.openCharacterSelect();
  }, []);

  const handleSelectWarrior = useCallback((id: WarriorId) => {
    engineRef.current?.setPlayerWarrior(id);
  }, []);

  const handleRotatePreview = useCallback((deltaYaw: number) => {
    engineRef.current?.rotateCharacterPreview(deltaYaw);
  }, []);

  const handleResetPreview = useCallback(() => {
    engineRef.current?.resetCharacterPreview();
  }, []);

  const handleOpenTrainingArena = useCallback(() => {
    setSettingsTab(null);
    engineRef.current?.openTrainingArena();
  }, []);

  const handleResetTrainingPosition = useCallback(() => {
    engineRef.current?.resetTrainingPosition();
  }, []);

  const handleStartFightFromTraining = useCallback(() => {
    setSettingsTab(null);
    engineRef.current?.startFightFromTraining();
  }, []);

  const handleAttachCanvas = useCallback((canvas: HTMLCanvasElement | null) => {
    engineRef.current?.attachPreviewCanvas(canvas);
  }, []);

  const handleEnableCamera = useCallback(() => {
    engineRef.current?.requestWebcamAndModels();
  }, []);

  const handleRecalibrate = useCallback(() => {
    engineRef.current?.recalibratePose();
  }, []);

  const handleRestartMatch = useCallback(() => {
    setSettingsTab(null);
    engineRef.current?.restartMatch();
  }, []);

  const handleTogglePause = useCallback(() => {
    setSettingsTab(null);
    engineRef.current?.togglePause();
  }, []);

  const handleToggleMute = useCallback(() => {
    engineRef.current?.toggleMute();
  }, []);

  const handleReturnToMenu = useCallback(() => {
    setSettingsTab(null);
    setEditingNameOnly(false);
    engineRef.current?.returnToMenu();
  }, []);

  const handleOpenSettings = useCallback((tab: SettingsTab) => {
    setSettingsTab(tab);
  }, []);

  const handleOpenSettingsFromHud = useCallback(() => {
    if (hud.phase === 'fighting') {
      engineRef.current?.togglePause();
    }
    setSettingsTab('graphics');
  }, [hud.phase]);

  const handleUpdateSettings = useCallback((next: AllSettings) => {
    engineRef.current?.updateSettings(next);
  }, []);

  const handleApplyPreset = useCallback((preset: GraphicsPreset) => {
    engineRef.current?.applyGraphicsPreset(preset);
  }, []);

  const handleResetDefaults = useCallback(() => {
    engineRef.current?.resetSettingsToDefaults();
  }, []);

  const handleToggleMirror = useCallback(() => {
    const current = engineRef.current?.getSettingsSnapshot();
    if (!current) return;
    engineRef.current?.updateSettings({
      ...current,
      gameplay: {
        ...current.gameplay,
        mirrorPreview: !current.gameplay.mirrorPreview,
      },
    });
  }, []);

  const inCombatView =
    hud.phase === 'round_intro' ||
    hud.phase === 'fighting' ||
    hud.phase === 'paused' ||
    hud.phase === 'round_end' ||
    hud.phase === 'match_end';

  return (
    <div className="relative h-screen w-screen overflow-hidden bg-[#0b1020]">
      {/* Dedicated Single WebGL Mount Container */}
      <div ref={canvasMountRef} className="fixed inset-0 z-0 h-full w-full" />

      {/* Graceful WebGL Context Loss Fallback */}
      {hud.webglLost && (
        <div className="fixed inset-0 z-50 flex flex-col items-center justify-center bg-[#0b1020]/95 p-6 text-center">
          <h2 className="font-display text-2xl font-bold text-slate-100">
            Graphics Context Interrupted
          </h2>
          <p className="mt-2 max-w-md text-sm text-slate-400">
            Waiting for the browser graphics context to restore. If it does not resume automatically, reload the page.
          </p>
        </div>
      )}

      {/* Main Menu */}
      {hud.phase === 'menu' && (
        <MainMenu
          profile={profile}
          difficulty={hud.difficulty}
          muted={hud.muted}
          totalWins={hud.totalWins}
          winStreak={hud.winStreak}
          onSelectDifficulty={handleSelectDifficulty}
          onStartGame={handleStartGame}
          onEditName={handleEditNameFromMenu}
          onOpenSettings={handleOpenSettings}
          onToggleMute={handleToggleMute}
        />
      )}

      {/* Player Identity Screen */}
      {hud.phase === 'identity' && (
        <PlayerIdentityScreen
          initialName={profile.gamingName}
          isReturningEdit={editingNameOnly}
          onSubmit={handleSubmitIdentity}
          onBack={handleReturnToMenu}
        />
      )}

      {/* Control Method Selection Screen */}
      {hud.phase === 'control_select' && (
        <ControlSelectScreen
          playerName={profile.gamingName}
          selectedMode={hud.controlMode}
          cameraUi={cameraUi}
          diagnostics={hud.diagnostics}
          mirrorPreview={settings.gameplay.mirrorPreview}
          onSelectMode={handleSelectControlMode}
          onEnableCamera={handleEnableCamera}
          onAttachCanvas={handleAttachCanvas}
          onRecalibrate={handleRecalibrate}
          onToggleMirror={handleToggleMirror}
          onContinue={handleOpenCharacterSelect}
          onBack={handleReturnToMenu}
        />
      )}

      {/* 3D Character Selection Showcase */}
      {hud.phase === 'character_select' && (
        <CharacterSelectScreen
          playerName={profile.gamingName}
          controlMode={hud.controlMode}
          selectedWarriorId={hud.playerWarriorId}
          onSelectWarrior={handleSelectWarrior}
          onRotatePreview={handleRotatePreview}
          onResetPreview={handleResetPreview}
          onContinueToTraining={handleOpenTrainingArena}
          onBack={handleOpenControlSelect}
        />
      )}

      {/* Training / Preview Arena */}
      {hud.phase === 'training' && (
        <TrainingArenaHUD
          hud={hud}
          cameraUi={cameraUi}
          mirrorPreview={settings.gameplay.mirrorPreview}
          onAttachCanvas={handleAttachCanvas}
          onEnableCamera={handleEnableCamera}
          onSwitchToKeyboard={() => handleSelectControlMode('keyboard')}
          onRecalibrate={handleRecalibrate}
          onToggleMirror={handleToggleMirror}
          onResetPosition={handleResetTrainingPosition}
          onChangeCharacter={handleOpenCharacterSelect}
          onChangeControl={handleOpenControlSelect}
          onStartFight={handleStartFightFromTraining}
          onReturnToMenu={handleReturnToMenu}
        />
      )}

      {/* Active Match HUD */}
      {inCombatView && (
        <CombatHUD
          hud={hud}
          showDiagnostics={settings.gameplay.showDiagnostics}
          webcamStatus={cameraUi.webcamStatus}
          onAttachPipCanvas={handleAttachCanvas}
          onPause={handleTogglePause}
          onOpenSettings={handleOpenSettingsFromHud}
          onToggleMute={handleToggleMute}
          onRecalibrate={handleRecalibrate}
          onReconnectCamera={handleEnableCamera}
        />
      )}

      {/* Pause Overlay (hidden while Settings modal is open above it) */}
      {hud.phase === 'paused' && settingsTab === null && (
        <PauseModal
          onResume={handleTogglePause}
          onRestart={handleRestartMatch}
          onOpenSettings={handleOpenSettings}
          onMainMenu={handleReturnToMenu}
        />
      )}

      {/* Personalized Victory / Defeat Screen */}
      {hud.phase === 'match_end' && (
        <MatchResultModal
          hud={hud}
          onRematch={handleRestartMatch}
          onChangeWarrior={handleOpenCharacterSelect}
          onReturnToTraining={handleOpenTrainingArena}
          onMainMenu={handleReturnToMenu}
        />
      )}

      {/* Unified Settings Hub (Profile, Graphics, Gameplay & Camera, Audio, Controls) */}
      {settingsTab !== null && (
        <SettingsModal
          activeTab={settingsTab}
          profile={profile}
          settings={settings}
          gpuProfile={gpuProfile}
          cameraActive={hud.cameraActive}
          onChangeTab={setSettingsTab}
          onUpdatePlayerName={handleUpdatePlayerNameInSettings}
          onResetProfile={handleResetProfile}
          onUpdateSettings={handleUpdateSettings}
          onApplyPreset={handleApplyPreset}
          onResetDefaults={handleResetDefaults}
          onRecalibrate={handleRecalibrate}
          onClose={() => setSettingsTab(null)}
        />
      )}
    </div>
  );
}
