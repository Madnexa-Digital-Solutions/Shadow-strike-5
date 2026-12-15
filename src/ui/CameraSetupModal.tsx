import { useEffect, useRef } from 'react';
import {
  Activity,
  ArrowLeft,
  Camera,
  FlipHorizontal2,
  Keyboard,
  RefreshCw,
  Settings,
  Swords,
} from 'lucide-react';
import { CameraUiState } from '../game/GameEngine';
import { ControlMode, SettingsTab, TrackingDiagnostics } from '../game/types';

interface CameraSetupModalProps {
  cameraUi: CameraUiState;
  diagnostics: TrackingDiagnostics;
  mirrorPreview: boolean;
  showDiagnostics: boolean;
  onAttachCanvas: (canvas: HTMLCanvasElement | null) => void;
  onEnableCamera: () => void;
  onRecalibrate: () => void;
  onToggleMirror: () => void;
  onToggleDiagnostics: () => void;
  onOpenSettings: (tab: SettingsTab) => void;
  onStartMatch: (mode: ControlMode) => void;
  onBack: () => void;
}

export function CameraSetupModal({
  cameraUi,
  diagnostics,
  mirrorPreview,
  showDiagnostics,
  onAttachCanvas,
  onEnableCamera,
  onRecalibrate,
  onToggleMirror,
  onToggleDiagnostics,
  onOpenSettings,
  onStartMatch,
  onBack,
}: CameraSetupModalProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    onAttachCanvas(canvasRef.current);
    return () => onAttachCanvas(null);
  }, [onAttachCanvas]);

  const cameraReady = cameraUi.webcamStatus === 'active' && cameraUi.modelReady;
  const isBusy =
    cameraUi.webcamStatus === 'requesting' ||
    cameraUi.webcamStatus === 'reconnecting' ||
    cameraUi.modelLoading;
  const isDisconnected = cameraUi.webcamStatus === 'disconnected';

  return (
    <div className="fixed inset-0 z-30 flex items-center justify-center bg-[#060914]/78 p-4 md:p-8">
      <div className="flex w-full max-w-4xl flex-col gap-5 rounded-xl border border-white/15 bg-[#0b1020]/96 p-6 shadow-2xl md:p-7">
        {/* Header */}
        <div className="flex items-start justify-between gap-4 border-b border-white/10 pb-4">
          <div>
            <h2 className="font-display text-2xl font-bold tracking-[0.12em] text-slate-50">
              Motion Control Setup
            </h2>
            <p className="mt-1 text-sm text-slate-300">
              Enable your laptop webcam for adaptive MediaPipe pose &amp; hand tracking, or enter the courtyard immediately with keyboard controls.
            </p>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => onOpenSettings('gameplay')}
              className="flex h-10 items-center gap-2 rounded-lg border border-white/15 bg-[#121a30] px-3.5 text-xs font-semibold text-slate-200 transition-colors hover:border-white/30 hover:text-white whitespace-nowrap cursor-pointer"
            >
              <Settings className="h-4 w-4 text-amber-400" />
              Tuning
            </button>
            <button
              type="button"
              onClick={onBack}
              className="flex h-10 items-center gap-2 rounded-lg border border-white/15 bg-[#121a30] px-3.5 text-xs font-semibold text-slate-200 transition-colors hover:border-white/30 hover:text-white whitespace-nowrap cursor-pointer"
            >
              <ArrowLeft className="h-4 w-4" />
              Menu
            </button>
          </div>
        </div>

        {/* Body Split: Preview Canvas + Calibration / Gesture Guide */}
        <div className="grid grid-cols-1 gap-6 md:grid-cols-12 md:items-stretch">
          <div className="flex flex-col gap-3 md:col-span-7">
            <div className="relative aspect-[4/3] w-full overflow-hidden rounded-lg border border-white/15 bg-[#060914]">
              <canvas
                ref={canvasRef}
                width={480}
                height={360}
                className="h-full w-full object-cover"
              />

              {cameraUi.webcamStatus !== 'active' && (
                <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 p-6 text-center">
                  <Camera className="h-10 w-10 text-slate-400" />
                  <p className="max-w-xs text-sm text-slate-300">
                    {cameraUi.webcamStatus === 'requesting'
                      ? 'Waiting for browser camera permission...'
                      : cameraUi.webcamStatus === 'reconnecting'
                        ? 'Webcam interrupted. Attempting automatic reconnect...'
                        : isDisconnected
                          ? 'Webcam stream disconnected. Reconnect your camera or continue with keyboard.'
                          : 'Position yourself ~1.5m from your laptop camera with shoulders and hands clearly visible.'}
                  </p>
                </div>
              )}

              {cameraUi.webcamStatus === 'active' && (
                <div className="absolute inset-x-3 bottom-3 flex items-center justify-between rounded-md border border-white/12 bg-[#0b1020]/92 px-3 py-2 text-xs">
                  <span className="text-slate-300">
                    Detected Action:{' '}
                    <strong className="font-semibold text-amber-400">{cameraUi.liveGesture}</strong>
                  </span>
                  <span className="font-mono-tabular text-slate-300">
                    {cameraUi.modelLoading
                      ? 'Loading Pose + Hands...'
                      : cameraUi.calibrated
                        ? 'Stance Calibrated'
                        : 'Hold Neutral Stance'}
                  </span>
                </div>
              )}
            </div>

            {/* Preview Quick Controls */}
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={onToggleMirror}
                  className={`flex h-8 items-center gap-1.5 rounded-md border px-2.5 text-xs font-medium transition-colors cursor-pointer ${
                    mirrorPreview
                      ? 'border-amber-400/45 bg-amber-500/12 text-amber-200'
                      : 'border-white/12 bg-[#121a30] text-slate-300 hover:text-white'
                  }`}
                >
                  <FlipHorizontal2 className="h-3.5 w-3.5" />
                  Mirror: {mirrorPreview ? 'On' : 'Off'}
                </button>
                <button
                  type="button"
                  onClick={onToggleDiagnostics}
                  className={`flex h-8 items-center gap-1.5 rounded-md border px-2.5 text-xs font-medium transition-colors cursor-pointer ${
                    showDiagnostics
                      ? 'border-sky-400/45 bg-sky-500/12 text-sky-200'
                      : 'border-white/12 bg-[#121a30] text-slate-300 hover:text-white'
                  }`}
                >
                  <Activity className="h-3.5 w-3.5" />
                  Diagnostics: {showDiagnostics ? 'On' : 'Off'}
                </button>
              </div>

              {showDiagnostics && (
                <div className="font-mono-tabular text-[11px] text-slate-300">
                  Cam {diagnostics.webcamFps} · Pose {diagnostics.poseFps} · Hand {diagnostics.handFps} fps ·{' '}
                  {diagnostics.avgInferenceMs.toFixed(1)} ms ({diagnostics.delegateMode})
                </div>
              )}
            </div>

            {(cameraUi.webcamError || cameraUi.modelError) && (
              <p className="rounded-lg border border-red-500/30 bg-red-950/50 px-4 py-2.5 text-xs leading-relaxed text-red-200">
                {cameraUi.webcamError || cameraUi.modelError}
              </p>
            )}
          </div>

          <div className="flex flex-col justify-between gap-5 md:col-span-5">
            <div className="space-y-3">
              <h3 className="text-sm font-semibold text-slate-100">Motion Techniques</h3>
              <dl className="space-y-2.5 text-xs text-slate-300">
                <div className="flex items-baseline justify-between gap-3 border-b border-white/5 pb-2">
                  <dt className="font-medium text-slate-100">Left / Right Punch</dt>
                  <dd className="text-right text-slate-400">Snappy strike forward &amp; retract</dd>
                </div>
                <div className="flex items-baseline justify-between gap-3 border-b border-white/5 pb-2">
                  <dt className="font-medium text-slate-100">Defensive Block</dt>
                  <dd className="text-right text-slate-400">Raise both hands to chest/head</dd>
                </div>
                <div className="flex items-baseline justify-between gap-3 border-b border-white/5 pb-2">
                  <dt className="font-medium text-slate-100">Shadow Dodge</dt>
                  <dd className="text-right text-slate-400">Quick crouch downward</dd>
                </div>
                <div className="flex items-baseline justify-between gap-3 border-b border-white/5 pb-2">
                  <dt className="font-medium text-slate-100">Footwork</dt>
                  <dd className="text-right text-slate-400">Step or lean left / right</dd>
                </div>
                <div className="flex items-baseline justify-between gap-3 border-b border-white/5 pb-2">
                  <dt className="font-medium text-slate-100">Crescent Kick</dt>
                  <dd className="text-right text-slate-400">Snap knee high (when visible)</dd>
                </div>
                <div className="flex items-baseline justify-between gap-3">
                  <dt className="font-medium text-amber-300">Combo Finisher</dt>
                  <dd className="text-right text-slate-400">Land 2 hits, then strike again</dd>
                </div>
              </dl>
            </div>

            <div className="flex flex-col gap-2.5">
              {!cameraReady ? (
                <button
                  type="button"
                  disabled={isBusy}
                  onClick={onEnableCamera}
                  className="flex h-11 w-full items-center justify-center gap-2 rounded-lg bg-red-600 px-5 text-sm font-semibold text-white transition-colors hover:bg-red-500 disabled:cursor-not-allowed disabled:opacity-60 whitespace-nowrap cursor-pointer"
                >
                  <Camera className="h-4 w-4" />
                  {cameraUi.webcamStatus === 'requesting'
                    ? 'Requesting Camera...'
                    : cameraUi.webcamStatus === 'reconnecting'
                      ? 'Reconnecting Camera...'
                      : cameraUi.modelLoading
                        ? 'Loading MediaPipe Models...'
                        : isDisconnected
                          ? 'Reconnect Webcam'
                          : 'Enable Webcam Tracking'}
                </button>
              ) : (
                <>
                  <button
                    type="button"
                    onClick={() => onStartMatch('webcam')}
                    className="flex h-11 w-full items-center justify-center gap-2 rounded-lg bg-red-600 px-5 text-sm font-semibold text-white transition-colors hover:bg-red-500 whitespace-nowrap cursor-pointer"
                  >
                    <Swords className="h-4 w-4" />
                    Enter Arena (Webcam)
                  </button>
                  <button
                    type="button"
                    onClick={onRecalibrate}
                    className="flex h-10 w-full items-center justify-center gap-2 rounded-lg border border-white/15 bg-[#121a30] px-4 text-xs font-semibold text-slate-200 transition-colors hover:border-white/30 hover:text-white whitespace-nowrap cursor-pointer"
                  >
                    <RefreshCw className="h-3.5 w-3.5" />
                    Recalibrate Neutral Stance
                  </button>
                </>
              )}

              <button
                type="button"
                onClick={() => onStartMatch('keyboard')}
                className="flex h-10 w-full items-center justify-center gap-2 rounded-lg border border-white/15 bg-[#121a30] px-4 text-xs font-semibold text-slate-200 transition-colors hover:border-amber-400/50 hover:text-white whitespace-nowrap cursor-pointer"
              >
                <Keyboard className="h-4 w-4 text-amber-400" />
                Play with Keyboard Controls
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
