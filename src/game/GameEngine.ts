import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { FXAAShader } from 'three/addons/shaders/FXAAShader.js';
import { AIOpponent } from './AIOpponent';
import { ArenaScene } from './ArenaScene';
import { AudioManager } from './AudioManager';
import { CharacterController } from './CharacterController';
import { pickAiOpponentWarrior, WARRIORS_BY_ID } from './characters';
import { CombatSystem, createInitialFighterState, createInitialStats } from './CombatSystem';
import { CombatVFX } from './CombatVFX';
import { MovementRecognizer } from './MovementRecognizer';
import { NinjaCharacter } from './NinjaCharacter';
import { PoseDetector, VisionDetectionFrame } from './PoseDetector';
import {
  clearPlayerProfile,
  loadPlayerProfile,
  PlayerProfile,
  savePlayerProfile,
  validateGamingName,
  VICTORY_HEADLINES,
} from './profile';
import {
  AllSettings,
  createDefaultSettings,
  DetectedGpuProfile,
  detectGpuProfile,
  getGraphicsPresetValues,
  loadPersistedSettings,
  savePersistedSettings,
} from './settings';
import { TrainingDummy } from './TrainingDummy';
import {
  ARENA_MAX_X,
  ARENA_MIN_X,
  ATTACK_SPECS,
  AttackSpec,
  CombatCallout,
  ControlMode,
  Difficulty,
  FighterId,
  FighterRuntimeState,
  GamePhase,
  GestureLabel,
  HudSnapshot,
  MatchStats,
  ROUND_DURATION_SECONDS,
  ROUNDS_TO_WIN,
  TrackingDiagnostics,
  TrainingControlKey,
  TrainingFeedback,
  WarriorId,
} from './types';
import { WebcamManager, WebcamStatus } from './WebcamManager';

export interface CameraUiState {
  webcamStatus: WebcamStatus;
  webcamError: string;
  modelLoading: boolean;
  modelReady: boolean;
  modelError: string;
  calibrated: boolean;
  liveGesture: GestureLabel;
}

const _camTargetPos = new THREE.Vector3();
const _camTargetLook = new THREE.Vector3();
const _camCurrentLook = new THREE.Vector3(0, 1.38, 0);

const TRAINING_PLAYER_START_X = -1.65;
const TRAINING_DUMMY_X = 1.65;

export class GameEngine {
  private container: HTMLElement;
  private renderer: THREE.WebGLRenderer;
  private camera: THREE.PerspectiveCamera;
  private gpuProfile: DetectedGpuProfile;
  private isSoftwareGl: boolean;

  private composer: EffectComposer | null = null;
  private bloomPass: UnrealBloomPass | null = null;
  private fxaaPass: ShaderPass | null = null;

  private arena: ArenaScene;
  private playerRig: NinjaCharacter;
  private aiRig: NinjaCharacter;
  private trainingDummy: TrainingDummy;
  private vfx: CombatVFX;
  private audio: AudioManager;
  private controller: CharacterController;
  private aiBrain: AIOpponent;
  private combat: CombatSystem;

  private webcam: WebcamManager;
  private poseDetector: PoseDetector;
  private recognizer: MovementRecognizer;

  private settings: AllSettings;
  private profile: PlayerProfile;
  private aiWarriorId: WarriorId;

  private previewCanvas: HTMLCanvasElement | null = null;
  private phase: GamePhase = 'menu';
  private difficulty: Difficulty = 'shinobi';
  private controlMode: ControlMode = 'keyboard';
  private roundNumber = 1;
  private roundTimer = ROUND_DURATION_SECONDS;
  private playerRoundsWon = 0;
  private aiRoundsWon = 0;
  private phaseTimer = 0;

  private playerState: FighterRuntimeState = createInitialFighterState('player');
  private aiState: FighterRuntimeState = createInitialFighterState('ai');
  private stats: MatchStats = createInitialStats();
  private matchWinner: FighterId | null = null;
  private victoryMessageIndex = 0;
  private victorySparkCooldown = 0;

  private bannerText = '';
  private bannerSubtext = '';
  private lastCallout: CombatCallout | null = null;
  private activeGesture: GestureLabel = 'Neutral';

  // Character selection 3D turntable state
  private previewYaw = 0.25;
  private previewAutoRotate = true;

  // Training arena state
  private trainingFeedbackId = 1;
  private trainingFeedback: TrainingFeedback | null = null;
  private trainingFeedbackTimer = 0;
  private trainingTestedMoves = new Set<TrainingControlKey>();
  private lastTrainingBlockActive = false;
  private lastTrainingMoveDir = 0;

  private hitstopTimer = 0;
  private shakeIntensity = 0;
  private playerHitFlash = 0;
  private webglLost = false;
  private totalWins = 0;
  private winStreak = 0;

  private modelLoading = false;
  private frameId = 0;
  private disposed = false;
  private lastFrameMs = performance.now();
  private lastRenderMs = performance.now();
  private elapsed = 0;
  private lastHudPushMs = 0;
  private renderFrameTicks: number[] = [];
  private measuredRenderFps = 60;

  private onHudUpdate: (snapshot: HudSnapshot) => void;
  private onCameraUiUpdate: (state: CameraUiState) => void;
  private onSettingsUpdate: (settings: AllSettings, gpu: DetectedGpuProfile) => void;
  private onProfileUpdate: (profile: PlayerProfile) => void;

  constructor(
    container: HTMLElement,
    onHudUpdate: (snapshot: HudSnapshot) => void,
    onCameraUiUpdate: (state: CameraUiState) => void,
    onSettingsUpdate: (settings: AllSettings, gpu: DetectedGpuProfile) => void,
    onProfileUpdate: (profile: PlayerProfile) => void
  ) {
    this.container = container;
    this.onHudUpdate = onHudUpdate;
    this.onCameraUiUpdate = onCameraUiUpdate;
    this.onSettingsUpdate = onSettingsUpdate;
    this.onProfileUpdate = onProfileUpdate;

    this.gpuProfile = detectGpuProfile();
    this.isSoftwareGl = this.gpuProfile.isSoftwareGl;
    this.settings = loadPersistedSettings(this.gpuProfile);
    this.profile = loadPlayerProfile();
    this.controlMode = this.profile.preferredControlMode ?? 'keyboard';
    this.aiWarriorId = pickAiOpponentWarrior(this.profile.selectedCharacter);
    this.loadPersistence();

    const width = container.clientWidth || window.innerWidth;
    const height = Math.max(1, container.clientHeight || window.innerHeight);

    this.renderer = new THREE.WebGLRenderer({
      antialias: !this.isSoftwareGl && this.settings.graphics.antialiasing,
      powerPreference: 'high-performance',
    });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.1;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.setSize(width, height);

    this.renderer.domElement.style.display = 'block';
    this.renderer.domElement.style.width = '100%';
    this.renderer.domElement.style.height = '100%';
    this.container.appendChild(this.renderer.domElement);

    this.renderer.domElement.addEventListener('webglcontextlost', this.handleContextLost);
    this.renderer.domElement.addEventListener('webglcontextrestored', this.handleContextRestored);

    this.camera = new THREE.PerspectiveCamera(42, width / height, 0.2, 180);
    this.camera.position.set(0, 3.0, 9.6);
    this.camera.lookAt(0, 1.38, 0);

    this.arena = new ArenaScene(this.renderer, this.isSoftwareGl);
    this.playerRig = new NinjaCharacter(
      'player',
      this.profile.selectedCharacter,
      this.arena.textures
    );
    this.aiRig = new NinjaCharacter('ai', this.aiWarriorId, this.arena.textures);
    this.trainingDummy = new TrainingDummy(this.arena.textures, TRAINING_DUMMY_X);

    this.arena.scene.add(this.playerRig.root);
    this.arena.scene.add(this.aiRig.root);
    this.arena.scene.add(this.trainingDummy.root);

    this.vfx = new CombatVFX(this.arena.scene);
    this.audio = new AudioManager();
    this.controller = new CharacterController(() => this.togglePause());
    this.aiBrain = new AIOpponent();
    this.combat = new CombatSystem();
    this.poseDetector = new PoseDetector();
    this.recognizer = new MovementRecognizer();

    this.webcam = new WebcamManager(
      () => {
        this.pushCameraUi();
        this.pushHud(true);
      },
      (_nowMs, frameToken) => {
        this.handleIncomingWebcamFrame(frameToken);
      }
    );

    if (!this.isSoftwareGl) {
      this.setupPostProcessing(width, height);
    }

    this.applySettingsInternal(this.settings, false);
    this.syncSceneActorsForPhase();

    if (!this.isSoftwareGl) {
      this.renderer.compile(this.arena.scene, this.camera);
    }

    window.addEventListener('resize', this.handleResize);

    this.onSettingsUpdate(this.getSettingsSnapshot(), this.gpuProfile);
    this.onProfileUpdate(this.getProfileSnapshot());
    this.pushHud(true);
    this.pushCameraUi();
    this.lastFrameMs = performance.now();
    this.lastRenderMs = this.lastFrameMs;
    this.tick();
  }

  private setupPostProcessing(width: number, height: number): void {
    const composer = new EffectComposer(this.renderer);
    const renderPass = new RenderPass(this.arena.scene, this.camera);
    composer.addPass(renderPass);

    const bloomPass = new UnrealBloomPass(
      new THREE.Vector2(Math.max(1, Math.floor(width / 2)), Math.max(1, Math.floor(height / 2))),
      0.38,
      0.52,
      0.86
    );
    composer.addPass(bloomPass);

    const outputPass = new OutputPass();
    composer.addPass(outputPass);

    const fxaaPass = new ShaderPass(FXAAShader);
    const pr = this.renderer.getPixelRatio();
    fxaaPass.material.uniforms['resolution'].value.set(
      1 / Math.max(1, width * pr),
      1 / Math.max(1, height * pr)
    );
    composer.addPass(fxaaPass);

    this.composer = composer;
    this.bloomPass = bloomPass;
    this.fxaaPass = fxaaPass;
  }

  public getGpuProfile(): DetectedGpuProfile {
    return this.gpuProfile;
  }

  public getProfileSnapshot(): PlayerProfile {
    return { ...this.profile };
  }

  public getSettingsSnapshot(): AllSettings {
    return {
      graphics: { ...this.settings.graphics },
      gameplay: { ...this.settings.gameplay },
      audio: { ...this.settings.audio },
    };
  }

  public updateSettings(next: AllSettings): void {
    this.applySettingsInternal(next, true);
  }

  public applyGraphicsPreset(preset: AllSettings['graphics']['preset']): void {
    const tier = preset === 'auto' ? this.gpuProfile.recommendedTier : preset;
    const presetValues = getGraphicsPresetValues(tier, this.isSoftwareGl);
    const next: AllSettings = {
      ...this.settings,
      graphics: {
        preset,
        ...presetValues,
      },
    };
    this.applySettingsInternal(next, true);
  }

  public resetSettingsToDefaults(): void {
    const defaults = createDefaultSettings(this.gpuProfile);
    this.applySettingsInternal(defaults, true);
  }

  private applySettingsInternal(next: AllSettings, persist: boolean): void {
    this.settings = {
      graphics: { ...next.graphics },
      gameplay: { ...next.gameplay },
      audio: { ...next.audio },
    };

    if (persist) {
      savePersistedSettings(this.settings);
    }

    const g = this.settings.graphics;
    const baseDpr = this.isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 2);
    const effectivePr = Math.max(0.5, baseDpr * g.resolutionScale);
    this.renderer.setPixelRatio(effectivePr);

    const effectiveShadows = !this.isSoftwareGl && g.shadowQuality !== 'off';
    if (this.renderer.shadowMap.enabled !== effectiveShadows) {
      this.renderer.shadowMap.enabled = effectiveShadows;
      this.arena.scene.traverse((obj) => {
        if ((obj as THREE.Mesh).isMesh) {
          const mat = (obj as THREE.Mesh).material;
          if (Array.isArray(mat)) {
            mat.forEach((m) => (m.needsUpdate = true));
          } else if (mat) {
            mat.needsUpdate = true;
          }
        }
      });
    }
    this.arena.applyGraphicsSettings(g, this.isSoftwareGl);
    this.vfx.setParticleDensity(g.particleDensity);

    const width = this.container.clientWidth || window.innerWidth;
    const height = Math.max(1, this.container.clientHeight || window.innerHeight);
    this.renderer.setSize(width, height);

    if (this.composer && this.bloomPass && this.fxaaPass) {
      this.bloomPass.enabled = !this.isSoftwareGl && g.bloom;
      this.fxaaPass.enabled = !this.isSoftwareGl && g.antialiasing;
      this.composer.setPixelRatio(effectivePr);
      this.composer.setSize(width, height);
      this.bloomPass.resolution.set(
        Math.max(1, Math.floor((width * effectivePr) / 2)),
        Math.max(1, Math.floor((height * effectivePr) / 2))
      );
      this.fxaaPass.material.uniforms['resolution'].value.set(
        1 / Math.max(1, width * effectivePr),
        1 / Math.max(1, height * effectivePr)
      );
    }

    this.recognizer.applySettings(this.settings.gameplay);
    this.audio.applySettings(this.settings.audio);

    this.onSettingsUpdate(this.getSettingsSnapshot(), this.gpuProfile);
    this.pushHud(true);
  }

  private loadPersistence(): void {
    try {
      const savedDiff = localStorage.getItem('shadow_strike_difficulty');
      if (savedDiff === 'initiate' || savedDiff === 'shinobi' || savedDiff === 'master') {
        this.difficulty = savedDiff;
      }
      this.totalWins = Number(localStorage.getItem('shadow_strike_wins') || '0') || 0;
      this.winStreak = Number(localStorage.getItem('shadow_strike_streak') || '0') || 0;
    } catch {
      // ignore storage errors
    }
  }

  private saveRecord(won: boolean): void {
    if (won) {
      this.totalWins++;
      this.winStreak++;
    } else {
      this.winStreak = 0;
    }
    try {
      localStorage.setItem('shadow_strike_wins', String(this.totalWins));
      localStorage.setItem('shadow_strike_streak', String(this.winStreak));
    } catch {
      // ignore storage errors
    }
  }

  // ==================== PLAYER JOURNEY & PROFILE ACTIONS ====================

  /**
   * Entry point for START GAME on Main Menu:
   * First-time players go to Player Identity; returning players with a saved name go straight to Control Selection.
   */
  public beginStartFlow(): void {
    this.audio.unlock();
    if (!this.profile.gamingName) {
      this.transitionToPhase('identity');
    } else {
      this.transitionToPhase('control_select');
    }
  }

  public openIdentityScreen(): void {
    this.audio.unlock();
    this.transitionToPhase('identity');
  }

  public submitPlayerName(rawName: string, advanceToControlSelect: boolean): boolean {
    const check = validateGamingName(rawName);
    if (!check.valid) return false;
    this.profile = {
      ...this.profile,
      gamingName: check.sanitized,
    };
    savePlayerProfile(this.profile);
    this.onProfileUpdate(this.getProfileSnapshot());
    if (advanceToControlSelect) {
      this.transitionToPhase('control_select');
    } else {
      this.pushHud(true);
    }
    return true;
  }

  public resetPlayerProfile(): void {
    this.poseDetector.cancelPending();
    this.webcam.stop();
    this.profile = clearPlayerProfile();
    this.totalWins = 0;
    this.winStreak = 0;
    this.controlMode = 'keyboard';
    this.rebuildFighterRigs(this.profile.selectedCharacter);
    this.onProfileUpdate(this.getProfileSnapshot());
    this.transitionToPhase('menu');
  }

  public openControlSelect(): void {
    this.audio.unlock();
    this.transitionToPhase('control_select');
  }

  public selectControlMethod(mode: ControlMode): void {
    this.audio.unlock();
    this.controlMode = mode;
    this.profile = {
      ...this.profile,
      preferredControlMode: mode,
    };
    savePlayerProfile(this.profile);
    this.onProfileUpdate(this.getProfileSnapshot());

    if (mode === 'keyboard') {
      this.poseDetector.cancelPending();
      this.webcam.stop();
      this.controller.clearMotion();
    }
    this.pushCameraUi();
    this.pushHud(true);
  }

  public openCharacterSelect(): void {
    this.audio.unlock();
    this.previewYaw = 0.28;
    this.previewAutoRotate = true;
    this.transitionToPhase('character_select');
  }

  public setPlayerWarrior(warriorId: WarriorId): void {
    if (this.profile.selectedCharacter === warriorId && this.playerRig.warriorId === warriorId) {
      return;
    }
    this.profile = {
      ...this.profile,
      selectedCharacter: warriorId,
    };
    savePlayerProfile(this.profile);
    this.rebuildFighterRigs(warriorId);
    this.onProfileUpdate(this.getProfileSnapshot());
    this.pushHud(true);
  }

  private rebuildFighterRigs(playerWarrior: WarriorId): void {
    const nextAi = pickAiOpponentWarrior(playerWarrior);
    this.aiWarriorId = nextAi;

    // Dispose previous rigs cleanly to prevent any GPU memory leak
    this.arena.scene.remove(this.playerRig.root);
    this.playerRig.dispose();
    this.arena.scene.remove(this.aiRig.root);
    this.aiRig.dispose();

    this.playerRig = new NinjaCharacter('player', playerWarrior, this.arena.textures);
    this.aiRig = new NinjaCharacter('ai', nextAi, this.arena.textures);
    this.arena.scene.add(this.playerRig.root);
    this.arena.scene.add(this.aiRig.root);

    this.syncSceneActorsForPhase();
  }

  public rotateCharacterPreview(deltaYaw: number): void {
    this.previewAutoRotate = false;
    this.previewYaw += deltaYaw;
  }

  public togglePreviewAutoRotate(): void {
    this.previewAutoRotate = !this.previewAutoRotate;
  }

  public resetCharacterPreview(): void {
    this.previewYaw = 0.28;
    this.previewAutoRotate = true;
  }

  public openTrainingArena(): void {
    this.audio.unlock();
    this.playerState = createInitialFighterState('player');
    this.playerState.x = TRAINING_PLAYER_START_X;
    this.playerState.facing = 1;
    this.trainingDummy.reset();
    this.trainingFeedback = null;
    this.trainingFeedbackTimer = 0;
    this.trainingTestedMoves.clear();
    this.lastTrainingBlockActive = false;
    this.lastTrainingMoveDir = 0;
    this.controller.resetBuffers();
    this.recognizer.resetActionLocks();
    this.vfx.clear();
    this.bannerText = '';
    this.bannerSubtext = '';
    this.transitionToPhase('training');
  }

  public resetTrainingPosition(): void {
    this.playerState = createInitialFighterState('player');
    this.playerState.x = TRAINING_PLAYER_START_X;
    this.playerState.facing = 1;
    this.trainingDummy.reset();
    this.controller.resetBuffers();
    this.recognizer.resetActionLocks();
    this.setTrainingFeedback('POSITION RESET', 'Warrior centered facing training dummy', 'sky');
    this.pushHud(true);
  }

  public startFightFromTraining(): void {
    // Guard: in webcam mode, require camera & MediaPipe models to be initialized before starting fight
    if (this.controlMode === 'webcam' && (!this.webcam.isReady() || !this.poseDetector.isReady())) {
      this.setTrainingFeedback(
        'CAMERA NOT READY',
        'Enable webcam tracking or switch to Keyboard Controls',
        'amber'
      );
      this.pushHud(true);
      return;
    }
    this.startMatch(this.controlMode);
  }

  private transitionToPhase(nextPhase: GamePhase): void {
    this.phase = nextPhase;

    // Enable keyboard combat controls ONLY in Training or active Match phases
    const gameplayKeysActive =
      nextPhase === 'training' ||
      nextPhase === 'round_intro' ||
      nextPhase === 'fighting' ||
      nextPhase === 'paused';
    this.controller.setKeyboardGameplayEnabled(gameplayKeysActive);

    if (nextPhase === 'menu') {
      this.playerState = createInitialFighterState('player');
      this.aiState = createInitialFighterState('ai');
      this.bannerText = '';
      this.bannerSubtext = '';
      this.lastCallout = null;
      this.matchWinner = null;
      this.vfx.clear();
    } else if (nextPhase === 'character_select') {
      this.playerState = createInitialFighterState('player');
      this.playerState.x = 0;
      this.playerState.facing = 1;
      this.vfx.clear();
    }

    this.syncSceneActorsForPhase();
    this.pushHud(true);
    this.pushCameraUi();
  }

  private syncSceneActorsForPhase(): void {
    const showDummy = this.phase === 'training';
    const showAi =
      this.phase === 'menu' ||
      this.phase === 'identity' ||
      this.phase === 'control_select' ||
      this.phase === 'round_intro' ||
      this.phase === 'fighting' ||
      this.phase === 'paused' ||
      this.phase === 'round_end' ||
      this.phase === 'match_end';

    this.trainingDummy.root.visible = showDummy;
    this.aiRig.root.visible = showAi;
    this.playerRig.root.visible = true;
  }

  public setDifficulty(diff: Difficulty): void {
    this.difficulty = diff;
    try {
      localStorage.setItem('shadow_strike_difficulty', diff);
    } catch {
      // ignore
    }
    this.pushHud(true);
  }

  public toggleMute(): void {
    const muted = this.audio.toggleMute();
    this.settings.audio.muted = muted;
    savePersistedSettings(this.settings);
    this.onSettingsUpdate(this.getSettingsSnapshot(), this.gpuProfile);
    this.pushHud(true);
  }

  public returnToMenu(): void {
    this.poseDetector.cancelPending();
    this.webcam.stop();
    this.controller.clearMotion();
    this.controller.resetBuffers();
    this.transitionToPhase('menu');
  }

  public attachPreviewCanvas(canvas: HTMLCanvasElement | null): void {
    this.previewCanvas = canvas;
  }

  public async requestWebcamAndModels(): Promise<boolean> {
    this.audio.unlock();
    this.pushCameraUi();
    const camOk = await this.webcam.start();
    this.pushCameraUi();
    if (!camOk) return false;

    this.modelLoading = true;
    this.pushCameraUi();
    const modelOk = await this.poseDetector.init();
    this.modelLoading = false;
    if (modelOk) {
      this.recognizer.recalibrate();
    }
    this.pushCameraUi();
    this.pushHud(true);
    return modelOk;
  }

  public recalibratePose(): void {
    this.recognizer.recalibrate();
    if (this.phase === 'training') {
      this.setTrainingFeedback(
        'STANCE RECALIBRATED',
        'Hold neutral standing posture for a moment',
        'sky'
      );
    }
    this.pushCameraUi();
    this.pushHud(true);
  }

  public startMatch(mode: ControlMode): void {
    this.audio.unlock();
    this.controlMode = mode;
    if (mode === 'keyboard') {
      this.poseDetector.cancelPending();
      this.webcam.stop();
      this.controller.clearMotion();
    }
    this.roundNumber = 1;
    this.playerRoundsWon = 0;
    this.aiRoundsWon = 0;
    this.matchWinner = null;
    this.stats = createInitialStats();
    this.startRound();
  }

  public restartMatch(): void {
    this.startMatch(this.controlMode);
  }

  public togglePause(): void {
    if (this.phase === 'fighting') {
      this.phase = 'paused';
      this.pushHud(true);
    } else if (this.phase === 'paused') {
      this.phase = 'fighting';
      this.lastFrameMs = performance.now();
      this.pushHud(true);
    }
  }

  private startRound(): void {
    this.playerState = createInitialFighterState('player');
    this.aiState = createInitialFighterState('ai');
    this.aiBrain.reset();
    this.controller.resetBuffers();
    this.recognizer.resetActionLocks();
    this.vfx.clear();
    this.roundTimer = ROUND_DURATION_SECONDS;
    this.hitstopTimer = 0;
    this.shakeIntensity = 0;
    this.playerHitFlash = 0;
    this.lastCallout = null;

    this.phase = 'round_intro';
    this.controller.setKeyboardGameplayEnabled(true);
    this.syncSceneActorsForPhase();
    this.phaseTimer = this.roundNumber === 1 ? 2.35 : 1.75;
    this.bannerText = `Round ${this.roundNumber}`;
    this.bannerSubtext = 'Prepare Your Stance';
    this.audio.playTaikoGong(false);
    this.pushHud(true);
  }

  private setTrainingFeedback(
    text: string,
    subtext: string,
    tone: TrainingFeedback['tone']
  ): void {
    this.trainingFeedback = {
      id: this.trainingFeedbackId++,
      text,
      subtext,
      tone,
    };
    this.trainingFeedbackTimer = 1.35;
  }

  /**
   * Decoupled video-frame callback: fires on fresh camera frames, schedules adaptive
   * MediaPipe inference outside Three.js rAF, and updates the preview overlay canvas.
   */
  private handleIncomingWebcamFrame(frameToken: number): void {
    if (this.disposed) return;

    const webcamShouldRun =
      this.webcam.isReady() &&
      (this.phase === 'control_select' ||
        this.phase === 'training' ||
        (this.controlMode === 'webcam' &&
          (this.phase === 'fighting' ||
            this.phase === 'round_intro' ||
            this.phase === 'round_end' ||
            this.phase === 'paused')));

    if (!webcamShouldRun) return;

    const video = this.webcam.getVideoElement();

    if (this.phase !== 'paused') {
      this.poseDetector.scheduleInferenceForFrame(
        video,
        frameToken,
        (frame: VisionDetectionFrame) => {
          if (this.disposed) return;
          const cmd = this.recognizer.process(frame);
          this.activeGesture = cmd.activeGesture;
          if (this.phase === 'fighting' || this.phase === 'training') {
            this.controller.pushMotionCommand(cmd);
          }
          if (this.phase === 'control_select' || this.phase === 'training') {
            this.pushCameraUi();
          }
        }
      );
    }

    if (this.previewCanvas) {
      this.poseDetector.drawOverlay(
        this.previewCanvas,
        video,
        this.activeGesture,
        this.recognizer.getBaselineCenterX(),
        this.settings.gameplay.mirrorPreview
      );
    }
  }

  private handleContextLost = (e: Event): void => {
    e.preventDefault();
    this.webglLost = true;
    this.pushHud(true);
  };

  private handleContextRestored = (): void => {
    this.webglLost = false;
    this.pushHud(true);
  };

  private handleResize = (): void => {
    if (this.disposed) return;
    const width = this.container.clientWidth || window.innerWidth;
    const height = Math.max(1, this.container.clientHeight || window.innerHeight);
    const baseDpr = this.isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 2);
    const pr = Math.max(0.5, baseDpr * this.settings.graphics.resolutionScale);

    this.camera.aspect = width / height;
    this.camera.updateProjectionMatrix();
    this.renderer.setPixelRatio(pr);
    this.renderer.setSize(width, height);

    if (this.composer && this.bloomPass && this.fxaaPass) {
      this.composer.setPixelRatio(pr);
      this.composer.setSize(width, height);
      this.bloomPass.resolution.set(
        Math.max(1, Math.floor((width * pr) / 2)),
        Math.max(1, Math.floor((height * pr) / 2))
      );
      this.fxaaPass.material.uniforms['resolution'].value.set(
        1 / Math.max(1, width * pr),
        1 / Math.max(1, height * pr)
      );
    }
  };

  private afterDraw(cb: () => void): void {
    if (this.disposed) return;
    const gl = this.renderer.getContext() as WebGL2RenderingContext;
    if (gl && typeof gl.fenceSync === 'function') {
      const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
      gl.flush();
      const poll = () => {
        if (this.disposed) {
          if (sync) gl.deleteSync(sync);
          return;
        }
        const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
        if (state === gl.UNSIGNALED) {
          this.frameId = window.setTimeout(poll, 5);
        } else {
          if (sync) gl.deleteSync(sync);
          this.frameId = window.setTimeout(cb, 80);
        }
      };
      this.frameId = window.setTimeout(poll, 5);
    } else {
      this.frameId = window.setTimeout(cb, 80);
    }
  }

  private recordRenderFrame(nowMs: number): void {
    this.renderFrameTicks.push(nowMs);
    const cutoff = nowMs - 1000;
    while (this.renderFrameTicks.length > 0 && this.renderFrameTicks[0] < cutoff) {
      this.renderFrameTicks.shift();
    }
    if (this.renderFrameTicks.length >= 2) {
      const span = Math.max(
        250,
        this.renderFrameTicks[this.renderFrameTicks.length - 1] - this.renderFrameTicks[0]
      );
      this.measuredRenderFps = Math.round(((this.renderFrameTicks.length - 1) / span) * 1000);
    }
  }

  private tick = (): void => {
    if (this.disposed) return;

    const nowMs = performance.now();

    if (!this.isSoftwareGl && this.settings.graphics.framePacing === 'cap30') {
      if (nowMs - this.lastRenderMs < 31.5) {
        this.frameId = requestAnimationFrame(this.tick);
        return;
      }
    }
    this.lastRenderMs = nowMs;

    const rawDt = Math.min(0.05, Math.max(0.001, (nowMs - this.lastFrameMs) / 1000));
    this.lastFrameMs = nowMs;

    if (this.phase !== 'paused') {
      this.elapsed += rawDt;
      this.updateSimulation(rawDt);
      this.arena.update(rawDt, this.elapsed);
      this.trainingDummy.update(rawDt);
      this.vfx.update(rawDt);
    }

    this.updateCamera(rawDt);

    if (!this.webglLost) {
      const useComposer =
        !this.isSoftwareGl &&
        this.composer !== null &&
        (this.settings.graphics.bloom || this.settings.graphics.antialiasing);

      if (useComposer && this.composer) {
        this.composer.render();
      } else {
        this.renderer.render(this.arena.scene, this.camera);
      }
      this.recordRenderFrame(nowMs);
    }

    if (nowMs - this.lastHudPushMs >= 38) {
      this.pushHud(false);
    }

    if (this.isSoftwareGl) {
      this.afterDraw(this.tick);
    } else {
      this.frameId = requestAnimationFrame(this.tick);
    }
  };

  private updateTrainingSimulation(dt: number): void {
    const p = this.playerState;
    const tuning = WARRIORS_BY_ID[this.profile.selectedCharacter].combatTuning;

    if (this.trainingFeedbackTimer > 0) {
      this.trainingFeedbackTimer = Math.max(0, this.trainingFeedbackTimer - dt);
      if (this.trainingFeedbackTimer === 0) {
        this.trainingFeedback = null;
      }
    }

    // Decrement cooldowns cleanly
    p.dodgeCooldown = Math.max(0, p.dodgeCooldown - dt);
    p.attackCooldowns.left_strike = Math.max(0, p.attackCooldowns.left_strike - dt);
    p.attackCooldowns.right_strike = Math.max(0, p.attackCooldowns.right_strike - dt);
    p.attackCooldowns.kick = Math.max(0, p.attackCooldowns.kick - dt);
    p.attackCooldowns.finisher = Math.max(0, p.attackCooldowns.finisher - dt);

    const webcamActive = this.controlMode === 'webcam' && this.webcam.isReady();
    const intent = this.controller.consumeIntent(dt, webcamActive);
    this.activeGesture = intent.activeGesture;

    const isBusy =
      p.action === 'left_strike' ||
      p.action === 'right_strike' ||
      p.action === 'kick' ||
      p.action === 'finisher' ||
      p.action === 'dodge';

    if (isBusy) {
      p.actionTime += dt;
      if (p.action === 'dodge') {
        p.x += p.vx * dt;
        p.vx *= Math.exp(-5.5 * dt);
      } else {
        if (p.actionTime < p.actionDuration * 0.42) {
          p.x += p.facing * 1.35 * dt;
        }
        // Check hit against stationary Training Dummy during active attack window
        const spec = ATTACK_SPECS[p.action as AttackSpec['id']];
        if (
          spec &&
          !p.hasHitThisSwing &&
          p.actionTime >= spec.windup &&
          p.actionTime <= spec.windup + spec.active
        ) {
          const dist = Math.abs(this.trainingDummy.x - p.x);
          if (dist <= spec.range + 0.35) {
            p.hasHitThisSwing = true;
            const hitFromLeft = p.x <= this.trainingDummy.x;
            this.trainingDummy.triggerHit(
              p.action === 'right_strike' || p.action === 'kick' ? 1.15 : 0.85,
              hitFromLeft
            );
            this.audio.playHit(p.action === 'right_strike');
            this.vfx.spawnBurst(
              this.trainingDummy.x - (hitFromLeft ? 0.25 : -0.25),
              p.action === 'kick' ? 1.0 : 1.25,
              0.15,
              spec.slashColor,
              16,
              4.2,
              true
            );
            const scaledShake = spec.shake * 0.55 * this.settings.graphics.cameraShakeIntensity;
            this.shakeIntensity = Math.min(0.45, Math.max(this.shakeIntensity, scaledShake));
          }
        }
      }

      if (p.actionTime >= p.actionDuration) {
        p.action = 'idle';
        p.actionTime = 0;
        p.actionDuration = 0;
        p.vx = 0;
      }
    } else {
      // Free to execute training gestures immediately with zero health/round penalties
      if (intent.dodge && p.dodgeCooldown <= 0) {
        p.action = 'dodge';
        p.actionTime = 0;
        p.actionDuration = 0.44;
        p.dodgeCooldown = 0.65;
        p.blockActive = false;
        const evadeDir = intent.moveAxis !== 0 ? Math.sign(intent.moveAxis) : -p.facing;
        p.vx = evadeDir * 4.1;
        this.controller.acknowledgeAction('dodge');
        this.audio.playDodge();
        this.vfx.spawnBurst(p.x, 0.55, 0, 0x93c5fd, 10, 2.4, false);
        this.trainingTestedMoves.add('dodge');
        this.setTrainingFeedback('DODGE DETECTED', 'Crouch evade with invulnerability', 'sky');
        this.pushHud(true);
      } else if (intent.leftStrike && p.attackCooldowns.left_strike <= 0) {
        this.triggerTrainingAttack('left_strike', 'LEFT PUNCH DETECTED', 'Quick left shinobi strike', 'sky');
        this.trainingTestedMoves.add('left_strike');
      } else if (intent.rightStrike && p.attackCooldowns.right_strike <= 0) {
        this.triggerTrainingAttack(
          'right_strike',
          'RIGHT PUNCH DETECTED',
          'Heavy katana slash unleashed',
          'crimson'
        );
        this.trainingTestedMoves.add('right_strike');
      } else if (intent.kick && p.attackCooldowns.kick <= 0) {
        this.triggerTrainingAttack('kick', 'KICK DETECTED', 'High crescent knockback kick', 'amber');
        this.trainingTestedMoves.add('kick');
      } else if (intent.blockHeld) {
        p.action = 'block';
        p.blockActive = true;
        p.vx = 0;
        if (!this.lastTrainingBlockActive) {
          this.trainingTestedMoves.add('block');
          this.setTrainingFeedback('BLOCK DETECTED', 'Defensive guard absorbs 80% damage', 'amber');
          this.pushHud(true);
        }
        this.lastTrainingBlockActive = true;
      } else {
        p.blockActive = false;
        this.lastTrainingBlockActive = false;
        if (Math.abs(intent.moveAxis) > 0.12) {
          p.action = 'move';
          p.vx = intent.moveAxis * 4.35 * tuning.speedMult;
          p.x += p.vx * dt;
          const dir = Math.sign(intent.moveAxis);
          if (dir !== this.lastTrainingMoveDir) {
            this.trainingTestedMoves.add(dir < 0 ? 'move_left' : 'move_right');
            this.setTrainingFeedback(
              dir < 0 ? 'STEP LEFT DETECTED' : 'STEP RIGHT DETECTED',
              'Footwork & spacing control active',
              'emerald'
            );
            this.pushHud(true);
          }
          this.lastTrainingMoveDir = dir;
        } else {
          p.action = 'idle';
          p.vx = 0;
          this.lastTrainingMoveDir = 0;
        }
      }
    }

    // Keep player separated cleanly from the dummy post and within stone courtyard bounds
    const dxToDummy = this.trainingDummy.x - p.x;
    if (Math.abs(dxToDummy) < 1.15) {
      p.x = this.trainingDummy.x - (dxToDummy >= 0 ? 1.15 : -1.15);
    }
    p.x = Math.max(ARENA_MIN_X, Math.min(ARENA_MAX_X, p.x));
    if (p.action === 'idle' || p.action === 'move' || p.action === 'block') {
      p.facing = this.trainingDummy.x >= p.x ? 1 : -1;
    }
  }

  private triggerTrainingAttack(
    type: 'left_strike' | 'right_strike' | 'kick',
    title: string,
    subtext: string,
    tone: TrainingFeedback['tone']
  ): void {
    const p = this.playerState;
    const spec = ATTACK_SPECS[type];
    p.action = type;
    p.actionTime = 0;
    p.actionDuration = spec.windup + spec.active + spec.recovery;
    p.attackCooldowns[type] = spec.cooldown;
    p.hasHitThisSwing = false;
    p.blockActive = false;
    p.vx = 0;
    p.facing = this.trainingDummy.x >= p.x ? 1 : -1;
    this.controller.acknowledgeAction(type);
    this.playerRig.setSlashColor(spec.slashColor);
    this.audio.playSlash(type === 'right_strike');
    this.setTrainingFeedback(title, subtext, tone);
    this.pushHud(true);
  }

  private updateSimulation(dt: number): void {
    if (this.playerHitFlash > 0) {
      this.playerHitFlash = Math.max(0, this.playerHitFlash - dt * 2.5);
    }
    if (this.shakeIntensity > 0) {
      this.shakeIntensity = Math.max(0, this.shakeIntensity - dt * 2.1);
    }

    if (this.phase === 'character_select') {
      if (this.previewAutoRotate) {
        this.previewYaw += dt * 0.42;
      }
      this.playerRig.update(this.playerState, dt, this.elapsed, this.previewYaw);
      return;
    }

    if (this.phase === 'training') {
      this.updateTrainingSimulation(dt);
      this.playerRig.update(this.playerState, dt, this.elapsed);
      return;
    }

    if (this.phase === 'round_intro') {
      this.phaseTimer -= dt;
      if (this.phaseTimer < 0.62) {
        this.bannerText = 'FIGHT!';
        this.bannerSubtext = '';
      }
      if (this.phaseTimer <= 0) {
        this.phase = 'fighting';
        this.bannerText = '';
        this.bannerSubtext = '';
        this.pushHud(true);
      }
    } else if (this.phase === 'fighting') {
      if (this.hitstopTimer > 0) {
        this.hitstopTimer = Math.max(0, this.hitstopTimer - dt);
      } else {
        this.roundTimer = Math.max(0, this.roundTimer - dt);
        this.stats.matchDurationSec += dt;

        const webcamActive = this.controlMode === 'webcam' && this.webcam.isReady();
        const playerIntent = this.controller.consumeIntent(dt, webcamActive);
        this.activeGesture = playerIntent.activeGesture;
        const aiIntent = this.aiBrain.update(this.aiState, this.playerState, this.difficulty, dt);

        const playerTuning = WARRIORS_BY_ID[this.profile.selectedCharacter].combatTuning;
        const aiTuning = WARRIORS_BY_ID[this.aiWarriorId].combatTuning;

        const frameRes = this.combat.step(
          this.playerState,
          this.aiState,
          playerIntent,
          aiIntent,
          this.difficulty,
          this.stats,
          this.audio,
          this.vfx,
          dt,
          playerTuning,
          aiTuning
        );

        if (frameRes.playerConsumedAction) {
          this.controller.acknowledgeAction(frameRes.playerConsumedAction);
        }
        if (frameRes.slashColors.player !== undefined) {
          this.playerRig.setSlashColor(frameRes.slashColors.player);
        }
        if (frameRes.slashColors.ai !== undefined) {
          this.aiRig.setSlashColor(frameRes.slashColors.ai);
        }
        if (frameRes.hitstopTriggered > 0) {
          this.hitstopTimer = frameRes.hitstopTriggered;
        }
        if (frameRes.shakeTriggered > 0) {
          const scaledShake = frameRes.shakeTriggered * this.settings.graphics.cameraShakeIntensity;
          this.shakeIntensity = Math.min(0.75, Math.max(this.shakeIntensity, scaledShake));
        }
        if (frameRes.playerTookHit) {
          this.playerHitFlash = 1;
        }
        if (frameRes.callout) {
          this.lastCallout = frameRes.callout;
          this.pushHud(true);
        }

        if (this.playerState.hp <= 0 || this.aiState.hp <= 0 || this.roundTimer <= 0) {
          this.concludeRound();
        }
      }
    } else if (this.phase === 'round_end') {
      const slowDt = dt * 0.65;
      this.playerState.actionTime += slowDt;
      this.aiState.actionTime += slowDt;
      this.phaseTimer -= dt;
      if (this.phaseTimer <= 0) {
        if (this.playerRoundsWon >= ROUNDS_TO_WIN || this.aiRoundsWon >= ROUNDS_TO_WIN) {
          this.matchWinner = this.playerRoundsWon >= ROUNDS_TO_WIN ? 'player' : 'ai';
          this.victoryMessageIndex = Math.floor(Math.random() * VICTORY_HEADLINES.length);
          this.victorySparkCooldown = 0;
          this.saveRecord(this.matchWinner === 'player');
          this.audio.playMatchResult(this.matchWinner === 'player');
          this.phase = 'match_end';
          this.controller.setKeyboardGameplayEnabled(false);
          this.bannerText = '';
          this.bannerSubtext = '';
          this.pushHud(true);
        } else {
          this.roundNumber++;
          this.startRound();
        }
      }
    } else if (this.phase === 'match_end') {
      this.playerState.actionTime += dt * 0.5;
      this.aiState.actionTime += dt * 0.5;

      // Subtle celebratory sakura / golden ember bursts on player victory
      if (this.matchWinner === 'player' && this.settings.graphics.ambientEffects) {
        this.victorySparkCooldown -= dt;
        if (this.victorySparkCooldown <= 0) {
          this.victorySparkCooldown = 0.65;
          const px = this.playerState.x + (Math.random() - 0.5) * 1.4;
          const color = Math.random() > 0.45 ? 0xfbbf24 : 0xf9a8d4;
          this.vfx.spawnBurst(px, 1.55 + Math.random() * 0.8, 0.2, color, 10, 2.2, false);
        }
      }
    }

    const animDt = this.hitstopTimer > 0 ? dt * 0.08 : dt;
    this.playerRig.update(this.playerState, animDt, this.elapsed);
    this.aiRig.update(this.aiState, animDt, this.elapsed);
  }

  private concludeRound(): void {
    this.phase = 'round_end';
    this.phaseTimer = 2.35;

    let winner: FighterId | 'draw';
    if (this.aiState.hp <= 0 && this.playerState.hp > 0) {
      winner = 'player';
    } else if (this.playerState.hp <= 0 && this.aiState.hp > 0) {
      winner = 'ai';
    } else if (this.playerState.hp > this.aiState.hp) {
      winner = 'player';
    } else if (this.aiState.hp > this.playerState.hp) {
      winner = 'ai';
    } else {
      winner = 'draw';
    }

    const isTimeOver = this.roundTimer <= 0;
    const playerLabel = this.profile.gamingName || WARRIORS_BY_ID[this.profile.selectedCharacter].name;
    const aiLabel = WARRIORS_BY_ID[this.aiWarriorId].name;

    if (winner === 'player') {
      this.playerRoundsWon++;
      this.playerState.action = 'victory';
      this.playerState.actionTime = 0;
      this.playerState.actionDuration = 1.8;
      if (this.aiState.action !== 'knockdown') {
        this.aiState.action = 'hitstun';
        this.aiState.actionTime = 0;
        this.aiState.actionDuration = 1.5;
      }
      this.bannerText = isTimeOver ? 'TIME OVER' : 'K.O.';
      this.bannerSubtext = `${playerLabel} Wins Round`;
    } else if (winner === 'ai') {
      this.aiRoundsWon++;
      this.aiState.action = 'victory';
      this.aiState.actionTime = 0;
      this.aiState.actionDuration = 1.8;
      if (this.playerState.action !== 'knockdown') {
        this.playerState.action = 'hitstun';
        this.playerState.actionTime = 0;
        this.playerState.actionDuration = 1.5;
      }
      this.bannerText = isTimeOver ? 'TIME OVER' : 'DEFEATED';
      this.bannerSubtext = `${aiLabel} Wins Round`;
    } else {
      this.bannerText = 'DRAW';
      this.bannerSubtext = 'Even Clash — Resetting Round';
    }

    if (isTimeOver) {
      this.audio.playTaikoGong(true);
    }
    this.pushHud(true);
  }

  private updateCamera(dt: number): void {
    if (
      this.phase === 'menu' ||
      this.phase === 'identity' ||
      this.phase === 'control_select'
    ) {
      const orbit = Math.sin(this.elapsed * 0.22) * 2.15;
      _camTargetPos.set(orbit, 2.95 + Math.sin(this.elapsed * 0.34) * 0.14, 9.6);
      _camTargetLook.set(0, 1.55, -1.3);
    } else if (this.phase === 'character_select') {
      // Heroic close showcase framing with warrior centered slightly above bottom dock
      _camTargetPos.set(0, 1.72, 4.35);
      _camTargetLook.set(0, 1.05, 0);
    } else if (this.phase === 'training') {
      const midX = (this.playerState.x + this.trainingDummy.x) * 0.5;
      const spacing = Math.abs(this.trainingDummy.x - this.playerState.x);
      const aspectComp =
        this.camera.aspect < 1.45 ? (1.45 / Math.max(0.85, this.camera.aspect)) * 1.15 : 1.0;
      const dynamicZ = THREE.MathUtils.clamp((6.4 + spacing * 0.52) * aspectComp, 7.0, 10.6);
      _camTargetPos.set(midX * 0.72, 2.38, dynamicZ);
      _camTargetLook.set(midX * 0.82, 1.25, -0.2);
    } else if (this.phase === 'match_end') {
      const winnerX = this.matchWinner === 'ai' ? this.aiState.x : this.playerState.x;
      const angle = this.elapsed * 0.38;
      _camTargetPos.set(winnerX + Math.sin(angle) * 4.2, 2.15, 5.1 + Math.cos(angle) * 1.1);
      _camTargetLook.set(winnerX, 1.32, 0);
    } else {
      const midX = (this.playerState.x + this.aiState.x) * 0.5;
      const spacing = Math.abs(this.aiState.x - this.playerState.x);
      const aspectComp =
        this.camera.aspect < 1.45 ? (1.45 / Math.max(0.85, this.camera.aspect)) * 1.2 : 1.0;
      const dynamicZ = THREE.MathUtils.clamp((6.9 + spacing * 0.58) * aspectComp, 7.5, 11.8);
      const dynamicY = THREE.MathUtils.clamp(2.45 + spacing * 0.08, 2.45, 3.15);

      _camTargetPos.set(midX * 0.78, dynamicY, dynamicZ);
      _camTargetLook.set(midX * 0.88, 1.35, -0.35);
    }

    const damp = this.phase === 'menu' ? 3.5 : 6.4;
    this.camera.position.x = THREE.MathUtils.damp(this.camera.position.x, _camTargetPos.x, damp, dt);
    this.camera.position.y = THREE.MathUtils.damp(this.camera.position.y, _camTargetPos.y, damp, dt);
    this.camera.position.z = THREE.MathUtils.damp(this.camera.position.z, _camTargetPos.z, damp, dt);

    _camCurrentLook.x = THREE.MathUtils.damp(_camCurrentLook.x, _camTargetLook.x, damp, dt);
    _camCurrentLook.y = THREE.MathUtils.damp(_camCurrentLook.y, _camTargetLook.y, damp, dt);
    _camCurrentLook.z = THREE.MathUtils.damp(_camCurrentLook.z, _camTargetLook.z, damp, dt);

    if (this.shakeIntensity > 0.004) {
      const sx = (Math.random() - 0.5) * this.shakeIntensity * 0.55;
      const sy = (Math.random() - 0.5) * this.shakeIntensity * 0.45;
      this.camera.position.x += sx;
      this.camera.position.y += sy;
    }

    this.camera.lookAt(_camCurrentLook);
  }

  private buildDiagnostics(): TrackingDiagnostics {
    const poseMetrics = this.poseDetector.getMetrics();
    const camStatus = this.webcam.getStatus();

    let trackingStatus: TrackingDiagnostics['trackingStatus'] = 'Inactive';
    if (this.modelLoading || camStatus === 'requesting') {
      trackingStatus = 'Loading';
    } else if (camStatus === 'reconnecting') {
      trackingStatus = 'Reconnecting';
    } else if (camStatus === 'active' && this.poseDetector.isReady()) {
      trackingStatus = poseMetrics.trackingConfidence >= 0.4 ? 'Tracking' : 'Low Visibility';
    }

    return {
      webcamFps: this.webcam.getMeasuredFps(),
      poseFps: poseMetrics.poseFps,
      handFps: poseMetrics.handFps,
      avgInferenceMs: poseMetrics.avgInferenceMs,
      lastInferenceMs: poseMetrics.lastInferenceMs,
      responsivenessMs:
        trackingStatus === 'Tracking' ? this.recognizer.getResponsivenessMs() : 0,
      trackingConfidence: poseMetrics.trackingConfidence,
      trackingStatus,
      activeGesture: this.activeGesture,
      renderFps: this.measuredRenderFps,
      delegateMode: poseMetrics.delegateMode,
      adaptivePoseIntervalMs: poseMetrics.adaptivePoseIntervalMs,
    };
  }

  private pushCameraUi(): void {
    this.onCameraUiUpdate({
      webcamStatus: this.webcam.getStatus(),
      webcamError: this.webcam.getErrorMessage(),
      modelLoading: this.modelLoading,
      modelReady: this.poseDetector.isReady(),
      modelError: this.poseDetector.getLoadError(),
      calibrated: this.recognizer.isCalibrated(),
      liveGesture: this.activeGesture,
    });
  }

  private pushHud(force: boolean): void {
    const now = performance.now();
    if (!force && now - this.lastHudPushMs < 38) return;
    this.lastHudPushMs = now;

    this.onHudUpdate({
      phase: this.phase,
      difficulty: this.difficulty,
      controlMode: this.controlMode,
      playerName: this.profile.gamingName || 'Warrior',
      playerWarriorId: this.profile.selectedCharacter,
      aiWarriorId: this.aiWarriorId,
      roundNumber: this.roundNumber,
      roundTimer: this.roundTimer,
      playerHp: this.playerState.hp,
      aiHp: this.aiState.hp,
      playerRoundsWon: this.playerRoundsWon,
      aiRoundsWon: this.aiRoundsWon,
      playerCombo: this.playerState.comboCount,
      aiCombo: this.aiState.comboCount,
      playerAction: this.playerState.action,
      aiAction: this.aiState.action,
      activeGesture: this.activeGesture,
      bannerText: this.bannerText,
      bannerSubtext: this.bannerSubtext,
      matchWinner: this.matchWinner,
      victoryMessageIndex: this.victoryMessageIndex,
      lastCallout: this.lastCallout,
      trainingFeedback: this.trainingFeedback,
      trainingTestedMoves: Array.from(this.trainingTestedMoves),
      activeTrainingKeys:
        this.phase === 'training' ? this.controller.getActiveTrainingKeys() : [],
      playerHitFlash: this.playerHitFlash,
      stats: { ...this.stats },
      cameraActive: this.webcam.isReady() && this.poseDetector.isReady(),
      cameraCalibrated: this.recognizer.isCalibrated(),
      muted: this.audio.isMuted(),
      webglLost: this.webglLost,
      totalWins: this.totalWins,
      winStreak: this.winStreak,
      diagnostics: this.buildDiagnostics(),
    });
  }

  public dispose(): void {
    this.disposed = true;
    cancelAnimationFrame(this.frameId);
    clearTimeout(this.frameId);
    window.removeEventListener('resize', this.handleResize);
    this.renderer.domElement.removeEventListener('webglcontextlost', this.handleContextLost);
    this.renderer.domElement.removeEventListener('webglcontextrestored', this.handleContextRestored);

    this.webcam.dispose();
    this.poseDetector.dispose();
    this.controller.dispose();
    this.audio.dispose();
    this.vfx.dispose();
    this.playerRig.dispose();
    this.aiRig.dispose();
    this.trainingDummy.dispose();
    this.arena.dispose();
    this.bloomPass?.dispose();
    this.composer?.dispose();
    this.renderer.dispose();

    if (this.renderer.domElement.parentNode === this.container) {
      this.container.removeChild(this.renderer.domElement);
    }
  }
}
