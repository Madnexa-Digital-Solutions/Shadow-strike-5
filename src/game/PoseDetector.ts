import {
  FilesetResolver,
  HandLandmarker,
  NormalizedLandmark,
  PoseLandmarker,
} from '@mediapipe/tasks-vision';
import { GestureLabel } from './types';

export interface VisionDetectionFrame {
  timestampMs: number;
  poseLandmarks: NormalizedLandmark[] | null;
  handLandmarks: NormalizedLandmark[][];
  confidence: number;
  inferenceMs: number;
}

export interface PoseDetectorMetrics {
  poseFps: number;
  handFps: number;
  avgInferenceMs: number;
  lastInferenceMs: number;
  trackingConfidence: number;
  delegateMode: 'GPU' | 'CPU' | 'None';
  adaptivePoseIntervalMs: number;
}

const POSE_CONNECTIONS: [number, number][] = [
  [11, 12],
  [11, 13],
  [13, 15],
  [12, 14],
  [14, 16],
  [11, 23],
  [12, 24],
  [23, 24],
  [23, 25],
  [25, 27],
  [24, 26],
  [26, 28],
];

const HAND_CONNECTIONS: [number, number][] = [
  [0, 1],
  [1, 2],
  [2, 3],
  [3, 4],
  [0, 5],
  [5, 6],
  [6, 7],
  [7, 8],
  [5, 9],
  [9, 10],
  [10, 11],
  [11, 12],
  [9, 13],
  [13, 14],
  [14, 15],
  [15, 16],
  [13, 17],
  [17, 18],
  [18, 19],
  [19, 20],
  [0, 17],
];

const CORE_VISIBILITY_INDICES = [11, 12, 13, 14, 15, 16];

const WASM_CDN = 'https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@latest/wasm';
const POSE_MODEL_URL =
  'https://storage.googleapis.com/mediapipe-models/pose_landmarker/pose_landmarker_lite/float16/latest/pose_landmarker_lite.task';
const HAND_MODEL_URL =
  'https://storage.googleapis.com/mediapipe-models/hand_landmarker/hand_landmarker/float16/latest/hand_landmarker.task';

export class PoseDetector {
  private poseLandmarker: PoseLandmarker | null = null;
  private handLandmarker: HandLandmarker | null = null;
  private loadingPromise: Promise<boolean> | null = null;
  private ready = false;
  private loadError = '';
  private delegateMode: 'GPU' | 'CPU' | 'None' = 'None';

  // Decoupled adaptive scheduler state (never accumulates stale frames)
  private lastVideoToken = Number.NaN;
  private lastPoseTimestamp = 0;
  private lastHandTimestamp = 0;
  private scheduledTimeout: number | null = null;
  private inferring = false;

  // Target ~28-30 FPS Pose and ~16-19 FPS Hands, adapting dynamically to measured inference cost
  private adaptivePoseIntervalMs = 30;
  private adaptiveHandIntervalMs = 54;
  private avgInferenceMs = 0;
  private lastInferenceMs = 0;
  private trackingConfidence = 0;

  private poseTicks: number[] = [];
  private handTicks: number[] = [];

  private latestFrame: VisionDetectionFrame = {
    timestampMs: 0,
    poseLandmarks: null,
    handLandmarks: [],
    confidence: 0,
    inferenceMs: 0,
  };

  private cachedOverlayCanvas: HTMLCanvasElement | null = null;
  private cachedOverlayCtx: CanvasRenderingContext2D | null = null;

  public isReady(): boolean {
    return this.ready;
  }

  public getLoadError(): string {
    return this.loadError;
  }

  public getLatestFrame(): VisionDetectionFrame {
    return this.latestFrame;
  }

  public getMetrics(): PoseDetectorMetrics {
    const now = performance.now();
    this.pruneTicks(this.poseTicks, now);
    this.pruneTicks(this.handTicks, now);

    return {
      poseFps: this.computeRate(this.poseTicks),
      handFps: this.computeRate(this.handTicks),
      avgInferenceMs: Math.round(this.avgInferenceMs * 10) / 10,
      lastInferenceMs: Math.round(this.lastInferenceMs * 10) / 10,
      trackingConfidence: Math.round(this.trackingConfidence * 100) / 100,
      delegateMode: this.delegateMode,
      adaptivePoseIntervalMs: Math.round(this.adaptivePoseIntervalMs),
    };
  }

  private pruneTicks(arr: number[], now: number): void {
    const cutoff = now - 1000;
    while (arr.length > 0 && arr[0] < cutoff) {
      arr.shift();
    }
  }

  private computeRate(arr: number[]): number {
    if (arr.length < 2) return arr.length;
    const span = Math.max(250, arr[arr.length - 1] - arr[0]);
    return Math.round(((arr.length - 1) / span) * 1000);
  }

  public async init(): Promise<boolean> {
    if (this.ready) return true;
    if (this.loadingPromise) return this.loadingPromise;

    this.loadingPromise = (async () => {
      try {
        const vision = await FilesetResolver.forVisionTasks(WASM_CDN);

        const createPose = (delegate: 'GPU' | 'CPU') =>
          PoseLandmarker.createFromOptions(vision, {
            baseOptions: {
              modelAssetPath: POSE_MODEL_URL,
              delegate,
            },
            runningMode: 'VIDEO',
            numPoses: 1,
            minPoseDetectionConfidence: 0.38,
            minPosePresenceConfidence: 0.38,
            minTrackingConfidence: 0.38,
          });

        const createHand = (delegate: 'GPU' | 'CPU') =>
          HandLandmarker.createFromOptions(vision, {
            baseOptions: {
              modelAssetPath: HAND_MODEL_URL,
              delegate,
            },
            runningMode: 'VIDEO',
            numHands: 2,
            minHandDetectionConfidence: 0.4,
            minHandPresenceConfidence: 0.4,
            minTrackingConfidence: 0.4,
          });

        try {
          this.poseLandmarker = await createPose('GPU');
          this.delegateMode = 'GPU';
        } catch {
          this.poseLandmarker = await createPose('CPU');
          this.delegateMode = 'CPU';
        }

        // Load HandLandmarker independently so a hand model failure never disables pose tracking
        try {
          this.handLandmarker = await createHand(this.delegateMode === 'GPU' ? 'GPU' : 'CPU');
        } catch {
          try {
            this.handLandmarker = await createHand('CPU');
          } catch {
            this.handLandmarker = null;
          }
        }

        this.ready = true;
        this.loadError = '';
        return true;
      } catch (err) {
        this.loadError =
          err instanceof Error
            ? `Vision model failed to load (${err.message}). Keyboard controls remain available.`
            : 'Vision tracking failed to initialize. Keyboard controls remain available.';
        this.ready = false;
        this.delegateMode = 'None';
        this.loadingPromise = null;
        return false;
      }
    })();

    return this.loadingPromise;
  }

  /**
   * Schedules a single non-blocking inference pass outside the Three.js rAF callback.
   * Skips duplicate/stale video frames and drops overlaps so latency never queues up.
   */
  public scheduleInferenceForFrame(
    video: HTMLVideoElement,
    frameToken: number,
    onResult: (frame: VisionDetectionFrame) => void
  ): void {
    if (!this.ready || !this.poseLandmarker) return;
    if (this.inferring || this.scheduledTimeout !== null) return;
    if (video.readyState < 2 || video.videoWidth === 0) return;

    const nowMs = performance.now();
    if (frameToken === this.lastVideoToken) return;
    // Allow 6ms jitter margin so a 30 FPS camera (~33.3ms) never drops alternate frames
    const effectiveInterval = Math.max(18, this.adaptivePoseIntervalMs - 6);
    if (nowMs - this.lastPoseTimestamp < effectiveInterval) return;

    // Yield via macrotask so WebGL rAF rendering is never blocked synchronously
    this.scheduledTimeout = window.setTimeout(() => {
      this.scheduledTimeout = null;
      this.runInferenceOnce(video, frameToken, onResult);
    }, 0);
  }

  private runInferenceOnce(
    video: HTMLVideoElement,
    frameToken: number,
    onResult: (frame: VisionDetectionFrame) => void
  ): void {
    if (!this.ready || !this.poseLandmarker || video.readyState < 2 || video.videoWidth === 0) {
      return;
    }

    this.inferring = true;
    const t0 = performance.now();
    // Strictly monotonic integer timestamp for MediaPipe VIDEO mode
    const inferTimestamp = Math.max(Math.floor(t0), Math.floor(this.lastPoseTimestamp) + 1);

    try {
      this.lastVideoToken = frameToken;
      this.lastPoseTimestamp = inferTimestamp;

      const poseRes = this.poseLandmarker.detectForVideo(video, inferTimestamp);
      const poseLandmarks = poseRes.landmarks?.[0] ?? null;
      this.poseTicks.push(t0);

      // Run HandLandmarker independently at adaptive 15-20 FPS budget (50-120ms)
      let handLandmarks = this.latestFrame.handLandmarks;
      if (
        this.handLandmarker &&
        inferTimestamp - this.lastHandTimestamp >= Math.max(36, this.adaptiveHandIntervalMs - 6)
      ) {
        this.lastHandTimestamp = inferTimestamp;
        const handRes = this.handLandmarker.detectForVideo(video, inferTimestamp);
        handLandmarks = handRes.landmarks ?? [];
        this.handTicks.push(t0);
      }

      const elapsedMs = performance.now() - t0;
      this.lastInferenceMs = elapsedMs;
      this.avgInferenceMs =
        this.avgInferenceMs === 0 ? elapsedMs : this.avgInferenceMs * 0.82 + elapsedMs * 0.18;

      // Adaptive budget scheduler:
      // Fast GPUs (<=14ms) run at full 28-30 FPS pose / ~18 FPS hands; slower hardware backs off gracefully
      if (this.avgInferenceMs <= 14) {
        this.adaptivePoseIntervalMs = 30;
        this.adaptiveHandIntervalMs = 54;
      } else if (this.avgInferenceMs <= 22) {
        this.adaptivePoseIntervalMs = 36;
        this.adaptiveHandIntervalMs = 66;
      } else if (this.avgInferenceMs <= 34) {
        this.adaptivePoseIntervalMs = 46;
        this.adaptiveHandIntervalMs = 84;
      } else {
        this.adaptivePoseIntervalMs = Math.min(72, this.avgInferenceMs * 1.85);
        this.adaptiveHandIntervalMs = Math.min(130, this.avgInferenceMs * 3.0);
      }

      // Compute upper-body confidence
      let conf = 0;
      if (poseLandmarks && poseLandmarks.length >= 17) {
        let sum = 0;
        for (let i = 0; i < CORE_VISIBILITY_INDICES.length; i++) {
          sum += poseLandmarks[CORE_VISIBILITY_INDICES[i]]?.visibility ?? 0.5;
        }
        conf = sum / CORE_VISIBILITY_INDICES.length;
      }
      this.trackingConfidence = conf;

      this.latestFrame = {
        timestampMs: inferTimestamp,
        poseLandmarks,
        handLandmarks,
        confidence: conf,
        inferenceMs: elapsedMs,
      };
      onResult(this.latestFrame);
    } catch {
      // Ignore transient frame decode exceptions
    } finally {
      this.inferring = false;
    }
  }

  public cancelPending(): void {
    if (this.scheduledTimeout !== null) {
      clearTimeout(this.scheduledTimeout);
      this.scheduledTimeout = null;
    }
    this.lastVideoToken = Number.NaN;
    this.poseTicks.length = 0;
    this.handTicks.length = 0;
  }

  /**
   * Renders webcam video + pose & hand skeleton overlay with cached 2D context & optional mirroring.
   */
  public drawOverlay(
    canvas: HTMLCanvasElement,
    video: HTMLVideoElement,
    gesture: GestureLabel,
    baselineCenterX: number | null,
    mirror: boolean
  ): void {
    if (this.cachedOverlayCanvas !== canvas) {
      this.cachedOverlayCanvas = canvas;
      this.cachedOverlayCtx = canvas.getContext('2d', { alpha: false });
    }
    const ctx = this.cachedOverlayCtx;
    if (!ctx) return;

    const w = canvas.width;
    const h = canvas.height;
    const mapX = (nx: number) => (mirror ? (1 - nx) * w : nx * w);

    if (video.readyState >= 2 && video.videoWidth > 0) {
      ctx.save();
      if (mirror) {
        ctx.translate(w, 0);
        ctx.scale(-1, 1);
      }
      ctx.drawImage(video, 0, 0, w, h);
      ctx.restore();

      ctx.fillStyle = 'rgba(9, 15, 33, 0.28)';
      ctx.fillRect(0, 0, w, h);
    } else {
      ctx.fillStyle = '#0e1529';
      ctx.fillRect(0, 0, w, h);
    }

    if (baselineCenterX !== null) {
      const gx = mapX(baselineCenterX);
      ctx.save();
      ctx.strokeStyle = 'rgba(245, 158, 11, 0.36)';
      ctx.setLineDash([4, 4]);
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(gx, 8);
      ctx.lineTo(gx, h - 8);
      ctx.stroke();
      ctx.restore();
    }

    const pose = this.latestFrame.poseLandmarks;
    if (pose && pose.length >= 29) {
      const strokeColor =
        gesture === 'Block'
          ? '#fbbf24'
          : gesture === 'Left Strike' || gesture === 'Right Strike' || gesture === 'Combo Finisher'
            ? '#f87171'
            : gesture === 'Dodge' || gesture === 'Kick'
              ? '#38bdf8'
              : '#93c5fd';

      ctx.strokeStyle = strokeColor;
      ctx.lineWidth = 2.3;
      ctx.lineCap = 'round';
      ctx.beginPath();
      for (let i = 0; i < POSE_CONNECTIONS.length; i++) {
        const [a, b] = POSE_CONNECTIONS[i];
        const la = pose[a];
        const lb = pose[b];
        if (!la || !lb) continue;
        if ((la.visibility ?? 1) < 0.25 || (lb.visibility ?? 1) < 0.25) continue;
        ctx.moveTo(mapX(la.x), la.y * h);
        ctx.lineTo(mapX(lb.x), lb.y * h);
      }
      ctx.stroke();

      const keyJoints = [11, 12, 13, 14, 15, 16, 23, 24, 25, 26];
      for (let i = 0; i < keyJoints.length; i++) {
        const idx = keyJoints[i];
        const lm = pose[idx];
        if (!lm || (lm.visibility ?? 1) < 0.25) continue;
        const isWrist = idx === 15 || idx === 16;
        ctx.fillStyle = isWrist ? '#fbbf24' : '#f1f5f9';
        ctx.beginPath();
        ctx.arc(mapX(lm.x), lm.y * h, isWrist ? 4.0 : 2.6, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    const hands = this.latestFrame.handLandmarks;
    if (hands.length > 0) {
      ctx.strokeStyle = 'rgba(251, 191, 36, 0.85)';
      ctx.lineWidth = 1.3;
      ctx.beginPath();
      for (let hIdx = 0; hIdx < hands.length; hIdx++) {
        const hand = hands[hIdx];
        for (let i = 0; i < HAND_CONNECTIONS.length; i++) {
          const [a, b] = HAND_CONNECTIONS[i];
          const la = hand[a];
          const lb = hand[b];
          if (!la || !lb) continue;
          ctx.moveTo(mapX(la.x), la.y * h);
          ctx.lineTo(mapX(lb.x), lb.y * h);
        }
      }
      ctx.stroke();
    }
  }

  public dispose(): void {
    this.cancelPending();
    this.poseLandmarker?.close();
    this.handLandmarker?.close();
    this.poseLandmarker = null;
    this.handLandmarker = null;
    this.cachedOverlayCanvas = null;
    this.cachedOverlayCtx = null;
    this.ready = false;
    this.delegateMode = 'None';
    this.loadingPromise = null;
  }
}
