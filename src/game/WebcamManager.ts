export type WebcamStatus =
  | 'idle'
  | 'requesting'
  | 'active'
  | 'reconnecting'
  | 'denied'
  | 'unavailable'
  | 'disconnected';

type VideoFrameCallbackHandle = number;

export class WebcamManager {
  private stream: MediaStream | null = null;
  private video: HTMLVideoElement;
  private status: WebcamStatus = 'idle';
  private errorMessage = '';
  private rvfcHandle: VideoFrameCallbackHandle | null = null;
  private pollTimer: number | null = null;
  private watchdogTimer: number | null = null;
  private reconnectTimer: number | null = null;
  private reconnectAttempts = 0;

  // Measured live webcam FPS & frame freshness tracking
  private frameTimestamps: number[] = [];
  private measuredFps = 0;
  private lastPresentedFrames = -1;
  private lastVideoCurrentTime = -1;
  private lastFrameDispatchedMs = 0;
  private syntheticFrameSeq = 0;

  private onStatusChange?: (status: WebcamStatus, error: string) => void;
  private onFrameArrived?: (nowMs: number, frameToken: number) => void;

  constructor(
    onStatusChange?: (status: WebcamStatus, error: string) => void,
    onFrameArrived?: (nowMs: number, frameToken: number) => void
  ) {
    this.onStatusChange = onStatusChange;
    this.onFrameArrived = onFrameArrived;

    // Attach a tiny 1x1 nearly-transparent video node to the DOM so Chromium's
    // compositor ALWAYS decodes & presents live MediaStream frames reliably.
    this.video = document.createElement('video');
    this.video.playsInline = true;
    this.video.muted = true;
    this.video.autoplay = true;
    this.video.width = 640;
    this.video.height = 480;
    this.video.setAttribute('aria-hidden', 'true');
    this.video.style.position = 'fixed';
    this.video.style.width = '2px';
    this.video.style.height = '2px';
    this.video.style.opacity = '0.001';
    this.video.style.pointerEvents = 'none';
    this.video.style.left = '0';
    this.video.style.top = '0';
    this.video.style.zIndex = '-1';
    document.body.appendChild(this.video);
  }

  public setFrameListener(cb: ((nowMs: number, frameToken: number) => void) | undefined): void {
    this.onFrameArrived = cb;
  }

  public getVideoElement(): HTMLVideoElement {
    return this.video;
  }

  public getStatus(): WebcamStatus {
    return this.status;
  }

  public getErrorMessage(): string {
    return this.errorMessage;
  }

  public getMeasuredFps(): number {
    return this.measuredFps;
  }

  public isReady(): boolean {
    return (
      this.status === 'active' &&
      this.video.readyState >= 2 &&
      this.video.videoWidth > 0 &&
      this.video.videoHeight > 0
    );
  }

  private setStatus(status: WebcamStatus, error = ''): void {
    this.status = status;
    this.errorMessage = error;
    this.onStatusChange?.(status, error);
  }

  public async start(): Promise<boolean> {
    if (this.status === 'active' && this.stream) {
      return true;
    }

    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      this.setStatus(
        'unavailable',
        'Webcam access is not supported in this browser. Use keyboard controls instead.'
      );
      return false;
    }

    this.clearReconnectTimer();
    this.setStatus('requesting', '');

    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: {
          facingMode: 'user',
          width: { ideal: 640, max: 640 },
          height: { ideal: 480, max: 480 },
          frameRate: { ideal: 30, max: 30 },
        },
        audio: false,
      });

      this.stream = stream;
      this.video.srcObject = stream;
      this.reconnectAttempts = 0;

      // Monitor physical disconnect or OS camera revocation
      const videoTrack = stream.getVideoTracks()[0];
      if (videoTrack) {
        videoTrack.addEventListener('ended', this.handleTrackEnded);
      }

      await new Promise<void>((resolve, reject) => {
        if (this.video.readyState >= 1) {
          this.video.play().then(resolve).catch(reject);
          return;
        }
        const onLoaded = () => {
          this.video.removeEventListener('loadedmetadata', onLoaded);
          this.video.play().then(resolve).catch(reject);
        };
        this.video.addEventListener('loadedmetadata', onLoaded);
      });

      this.frameTimestamps.length = 0;
      this.measuredFps = 0;
      this.lastPresentedFrames = -1;
      this.lastVideoCurrentTime = -1;
      this.lastFrameDispatchedMs = performance.now();
      this.syntheticFrameSeq = 0;
      this.setStatus('active', '');
      this.startFrameMonitor();
      return true;
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      if (/NotAllowed|Permission|denied/i.test(msg)) {
        this.cleanupTracks();
        this.setStatus(
          'denied',
          'Camera permission was declined. You can play immediately using keyboard controls.'
        );
      } else {
        this.cleanupTracks();
        this.setStatus(
          'unavailable',
          'No usable webcam detected. Switch to keyboard controls to enter the arena.'
        );
      }
      return false;
    }
  }

  private handleTrackEnded = (): void => {
    if (this.status !== 'active') return;
    this.cleanupTracks();
    this.measuredFps = 0;

    if (this.reconnectAttempts < 2) {
      this.reconnectAttempts++;
      this.setStatus('reconnecting', 'Webcam disconnected. Attempting to reconnect...');
      this.reconnectTimer = window.setTimeout(() => {
        this.start().then((ok) => {
          if (!ok && this.status === 'reconnecting') {
            this.setStatus(
              'disconnected',
              'Webcam disconnected. Keyboard controls remain active.'
            );
          }
        });
      }, 1100);
    } else {
      this.setStatus(
        'disconnected',
        'Webcam disconnected. Keyboard controls remain active.'
      );
    }
  };

  private emitFreshFrame(now: number, frameToken: number): void {
    this.lastFrameDispatchedMs = now;
    this.recordFrameTimestamp(now);
    this.onFrameArrived?.(now, frameToken);
  }

  private startFrameMonitor(): void {
    this.stopFrameMonitor();

    if (typeof this.video.requestVideoFrameCallback === 'function') {
      const onFrame = (now: DOMHighResTimeStamp, meta: VideoFrameCallbackMetadata) => {
        if (this.status !== 'active') return;
        const token =
          typeof meta.presentedFrames === 'number' && meta.presentedFrames > 0
            ? meta.presentedFrames
            : meta.mediaTime;
        if (token !== this.lastPresentedFrames) {
          this.lastPresentedFrames = token;
          this.emitFreshFrame(now, token);
        }
        this.rvfcHandle = this.video.requestVideoFrameCallback(onFrame);
      };
      this.rvfcHandle = this.video.requestVideoFrameCallback(onFrame);

      // Watchdog: if rVFC ever stalls (>120ms without a callback while stream is live),
      // push a fresh frame tick automatically so motion tracking never freezes.
      this.watchdogTimer = window.setInterval(() => {
        if (this.status !== 'active') return;
        const now = performance.now();
        if (
          now - this.lastFrameDispatchedMs >= 90 &&
          this.video.readyState >= 2 &&
          this.video.videoWidth > 0
        ) {
          if (this.video.paused) {
            this.video.play().catch(() => {});
          }
          this.syntheticFrameSeq++;
          this.emitFreshFrame(now, -this.syntheticFrameSeq);
        }
      }, 33);
    } else {
      // Fallback polling synced at ~30 Hz for browsers without requestVideoFrameCallback
      this.pollTimer = window.setInterval(() => {
        if (this.status !== 'active') return;
        if (this.video.readyState < 2 || this.video.videoWidth === 0) return;
        const now = performance.now();
        const ct = this.video.currentTime;
        if (ct !== this.lastVideoCurrentTime || now - this.lastFrameDispatchedMs >= 33) {
          this.lastVideoCurrentTime = ct;
          this.syntheticFrameSeq++;
          this.emitFreshFrame(now, this.syntheticFrameSeq);
        }
      }, 33);
    }
  }

  private stopFrameMonitor(): void {
    if (this.rvfcHandle !== null) {
      if (typeof this.video.cancelVideoFrameCallback === 'function') {
        try {
          this.video.cancelVideoFrameCallback(this.rvfcHandle);
        } catch {
          // ignore
        }
      }
      this.rvfcHandle = null;
    }
    if (this.pollTimer !== null) {
      clearInterval(this.pollTimer);
      this.pollTimer = null;
    }
    if (this.watchdogTimer !== null) {
      clearInterval(this.watchdogTimer);
      this.watchdogTimer = null;
    }
  }

  private recordFrameTimestamp(now: number): void {
    this.frameTimestamps.push(now);
    const cutoff = now - 1000;
    while (this.frameTimestamps.length > 0 && this.frameTimestamps[0] < cutoff) {
      this.frameTimestamps.shift();
    }
    if (this.frameTimestamps.length >= 2) {
      const span = Math.max(
        250,
        this.frameTimestamps[this.frameTimestamps.length - 1] - this.frameTimestamps[0]
      );
      this.measuredFps = Math.round(((this.frameTimestamps.length - 1) / span) * 1000);
    }
  }

  private clearReconnectTimer(): void {
    if (this.reconnectTimer !== null) {
      clearTimeout(this.reconnectTimer);
      this.reconnectTimer = null;
    }
  }

  private cleanupTracks(): void {
    this.stopFrameMonitor();
    if (this.stream) {
      this.stream.getTracks().forEach((track) => {
        track.removeEventListener('ended', this.handleTrackEnded);
        track.stop();
      });
      this.stream = null;
    }
    this.video.srcObject = null;
  }

  public stop(): void {
    this.clearReconnectTimer();
    this.cleanupTracks();
    this.measuredFps = 0;
    this.frameTimestamps.length = 0;
    if (
      this.status === 'active' ||
      this.status === 'requesting' ||
      this.status === 'reconnecting'
    ) {
      this.setStatus('idle', '');
    }
  }

  public dispose(): void {
    this.stop();
    if (this.video.parentNode) {
      this.video.parentNode.removeChild(this.video);
    }
  }
}
