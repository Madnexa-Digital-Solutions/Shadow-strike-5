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
import { CombatSystem, createInitialFighterState, createInitialStats } from './CombatSystem';
import { CombatVFX } from './CombatVFX';
import { MovementRecognizer } from './MovementRecognizer';
import { NinjaCharacter } from './NinjaCharacter';
import { PoseDetector, VisionDetectionFrame } from './PoseDetector';
import {
  AllSettings,
  createDefaultSettings,
  DetectedGpuProfile,
  detectGpuProfile,
  getGraphicsPresetValues,
  loadPersistedSettings,
  savePersistedSettings,
} from './settings';
import {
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
  private vfx: CombatVFX;
  private audio: AudioManager;
  private controller: CharacterController;
  private aiBrain: AIOpponent;
  private combat: CombatSystem;

  private webcam: WebcamManager;
  private poseDetector: PoseDetector;
  private recognizer: MovementRecognizer;

  private settings: AllSettings;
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
  private bannerText = '';
  private bannerSubtext = '';
  private lastCallout: CombatCallout | null = null;
  private activeGesture: GestureLabel = 'Neutral';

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

  constructor(
    container: HTMLElement,
    onHudUpdate: (snapshot: HudSnapshot) => void,
    onCameraUiUpdate: (state: CameraUiState) => void,
    onSettingsUpdate: (settings: AllSettings, gpu: DetectedGpuProfile) => void
  ) {
    this.container = container;
    this.onHudUpdate = onHudUpdate;
    this.onCameraUiUpdate = onCameraUiUpdate;
    this.onSettingsUpdate = onSettingsUpdate;

    this.gpuProfile = detectGpuProfile();
    this.isSoftwareGl = this.gpuProfile.isSoftwareGl;
    this.settings = loadPersistedSettings(this.gpuProfile);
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
    this.playerRig = new NinjaCharacter('player', this.arena.textures);
    this.aiRig = new NinjaCharacter('ai', this.arena.textures);
    this.arena.scene.add(this.playerRig.root);
    this.arena.scene.add(this.aiRig.root);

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
      (_nowMs, mediaTime) => {
        this.handleIncomingWebcamFrame(mediaTime);
      }
    );

    if (!this.isSoftwareGl) {
      this.setupPostProcessing(width, height);
    }

    // Apply loaded Graphics, Gameplay, and Audio settings cleanly
    this.applySettingsInternal(this.settings, false);

    if (!this.isSoftwareGl) {
      this.renderer.compile(this.arena.scene, this.camera);
    }

    window.addEventListener('resize', this.handleResize);

    this.onSettingsUpdate(this.getSettingsSnapshot(), this.gpuProfile);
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

    // Half-res UnrealBloomPass calibrated strictly for bright lantern embers, slash arcs, and sparks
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

    // 1. Graphics settings applied live without recreating renderer or losing match state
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

    // 2. Gameplay & Camera settings applied live
    this.recognizer.applySettings(this.settings.gameplay);

    // 3. Audio settings applied live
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

  public openCameraSetup(): void {
    this.audio.unlock();
    this.phase = 'camera_setup';
    this.pushHud(true);
    this.pushCameraUi();
  }

  public returnToMenu(): void {
    this.poseDetector.cancelPending();
    this.webcam.stop();
    this.controller.clearMotion();
    this.controller.resetBuffers();
    this.vfx.clear();
    this.phase = 'menu';
    this.playerState = createInitialFighterState('player');
    this.aiState = createInitialFighterState('ai');
    this.bannerText = '';
    this.bannerSubtext = '';
    this.lastCallout = null;
    this.matchWinner = null;
    this.pushHud(true);
    this.pushCameraUi();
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
    this.phaseTimer = 1.65;
    this.bannerText = `Round ${this.roundNumber}`;
    this.bannerSubtext = 'Prepare Your Stance';
    this.audio.playTaikoGong(false);
    this.pushHud(true);
  }

  /**
   * Decoupled video-frame callback: fires only when a fresh camera frame arrives,
   * schedules adaptive inference outside Three.js rAF, and updates the preview overlay.
   */
  private handleIncomingWebcamFrame(mediaTime: number): void {
    if (this.disposed) return;

    const webcamShouldRun =
      this.webcam.isReady() &&
      (this.phase === 'camera_setup' ||
        (this.controlMode === 'webcam' &&
          (this.phase === 'fighting' ||
            this.phase === 'round_intro' ||
            this.phase === 'round_end' ||
            this.phase === 'paused')));

    if (!webcamShouldRun) return;

    const video = this.webcam.getVideoElement();

    if (this.phase !== 'paused') {
      this.poseDetector.scheduleInferenceForFrame(video, mediaTime, (frame: VisionDetectionFrame) => {
        if (this.disposed) return;
        const cmd = this.recognizer.process(frame);
        this.activeGesture = cmd.activeGesture;
        if (this.phase === 'fighting') {
          this.controller.pushMotionCommand(cmd);
        }
        if (this.phase === 'camera_setup') {
          this.pushCameraUi();
        }
      });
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

    // Optional 30 FPS cap mode for weaker laptops / battery saving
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

  private updateSimulation(dt: number): void {
    if (this.playerHitFlash > 0) {
      this.playerHitFlash = Math.max(0, this.playerHitFlash - dt * 2.5);
    }
    if (this.shakeIntensity > 0) {
      this.shakeIntensity = Math.max(0, this.shakeIntensity - dt * 2.1);
    }

    if (this.phase === 'round_intro') {
      this.phaseTimer -= dt;
      if (this.phaseTimer < 0.55) {
        this.bannerText = 'FIGHT';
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

        const webcamActive = this.controlMode === 'webcam' && this.webcam.isReady();
        const playerIntent = this.controller.consumeIntent(dt, webcamActive);
        this.activeGesture = playerIntent.activeGesture;
        const aiIntent = this.aiBrain.update(this.aiState, this.playerState, this.difficulty, dt);

        const frameRes = this.combat.step(
          this.playerState,
          this.aiState,
          playerIntent,
          aiIntent,
          this.difficulty,
          this.stats,
          this.audio,
          this.vfx,
          dt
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
          this.saveRecord(this.matchWinner === 'player');
          this.audio.playMatchResult(this.matchWinner === 'player');
          this.phase = 'match_end';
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
      this.bannerSubtext = 'Shadow Shinobi Wins Round';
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
      this.bannerSubtext = 'Crimson Ronin Wins Round';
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
    if (this.phase === 'menu' || this.phase === 'camera_setup') {
      const orbit = Math.sin(this.elapsed * 0.22) * 2.15;
      _camTargetPos.set(orbit, 2.95 + Math.sin(this.elapsed * 0.34) * 0.14, 9.6);
      _camTargetLook.set(0, 1.55, -1.3);
    } else if (this.phase === 'match_end') {
      const winnerX = this.matchWinner === 'ai' ? this.aiState.x : this.playerState.x;
      const angle = this.elapsed * 0.35;
      _camTargetPos.set(winnerX + Math.sin(angle) * 4.5, 2.25, 5.4 + Math.cos(angle) * 1.1);
      _camTargetLook.set(winnerX, 1.35, 0);
    } else {
      // Aspect-aware 3/4 side-view duel framing ensuring both fighters stay comfortably inside view
      const midX = (this.playerState.x + this.aiState.x) * 0.5;
      const spacing = Math.abs(this.aiState.x - this.playerState.x);
      const aspectComp = this.camera.aspect < 1.45 ? (1.45 / Math.max(0.85, this.camera.aspect)) * 1.2 : 1.0;
      const dynamicZ = THREE.MathUtils.clamp((6.9 + spacing * 0.58) * aspectComp, 7.5, 11.8);
      const dynamicY = THREE.MathUtils.clamp(2.45 + spacing * 0.08, 2.45, 3.15);

      _camTargetPos.set(midX * 0.78, dynamicY, dynamicZ);
      _camTargetLook.set(midX * 0.88, 1.35, -0.35);
    }

    const damp = this.phase === 'menu' ? 3.5 : 6.8;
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
      trackingStatus = poseMetrics.trackingConfidence >= 0.45 ? 'Tracking' : 'Low Visibility';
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
      lastCallout: this.lastCallout,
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
    this.arena.dispose();
    this.bloomPass?.dispose();
    this.composer?.dispose();
    this.renderer.dispose();

    if (this.renderer.domElement.parentNode === this.container) {
      this.container.removeChild(this.renderer.domElement);
    }
  }
}
