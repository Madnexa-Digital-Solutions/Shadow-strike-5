import { useEffect, useRef } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  Camera,
  CheckCircle2,
  FlipHorizontal2,
  Keyboard,
  Loader2,
  RefreshCw,
  ShieldCheck,
} from 'lucide-react';
import { CameraUiState } from '../game/GameEngine';
import { ControlMode, TrackingDiagnostics } from '../game/types';

interface ControlSelectScreenProps {
  playerName: string;
  selectedMode: ControlMode;
  cameraUi: CameraUiState;
  diagnostics: TrackingDiagnostics;
  mirrorPreview: boolean;
  onSelectMode: (mode: ControlMode) => void;
  onEnableCamera: () => void;
  onAttachCanvas: (canvas: HTMLCanvasElement | null) => void;
  onRecalibrate: () => void;
  onToggleMirror: () => void;
  onContinue: () => void;
  onBack: () => void;
}

export function ControlSelectScreen({
  playerName,
  selectedMode,
  cameraUi,
  diagnostics,
  mirrorPreview,
  onSelectMode,
  onEnableCamera,
  onAttachCanvas,
  onRecalibrate,
  onToggleMirror,
  onContinue,
  onBack,
}: ControlSelectScreenProps) {
  const previewCanvasRef = useRef<HTMLCanvasElement | null>(null);

  const cameraStreamActive = cameraUi.webcamStatus === 'active';
  const cameraReady = cameraStreamActive && cameraUi.modelReady;
  const cameraBusy = cameraUi.webcamStatus === 'requesting' || cameraUi.modelLoading;
  const cameraFailed =
    cameraUi.webcamStatus === 'denied' ||
    cameraUi.webcamStatus === 'unavailable' ||
    cameraUi.webcamStatus === 'disconnected' ||
    Boolean(cameraUi.modelError);

  useEffect(() => {
    if (selectedMode === 'webcam' && cameraStreamActive) {
      onAttachCanvas(previewCanvasRef.current);
    } else {
      onAttachCanvas(null);
    }
    return () => onAttachCanvas(null);
  }, [selectedMode, cameraStreamActive, onAttachCanvas]);

  return (
    <div className="fixed inset-0 z-30 flex items-center justify-center bg-[#060914]/78 p-4 md:p-6">
      <div className="flex max-h-[94vh] w-full max-w-5xl flex-col overflow-hidden rounded-xl border border-white/15 bg-[#0b1020]/96 shadow-2xl">
        {/* Header */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/10 bg-[#080d1b] px-6 py-4">
          <div>
            <div className="flex items-center gap-2 text-xs text-slate-400">
              <span className="font-semibold text-amber-300">{playerName || 'Warrior'}</span>
              <span aria-hidden="true" className="text-slate-600">
                ·
              </span>
              <span>Step 1: Control Method</span>
              <span aria-hidden="true" className="text-slate-600">
                ·
              </span>
              <span className="text-slate-500">Step 2: Warrior</span>
              <span aria-hidden="true" className="text-slate-600">
                ·
              </span>
              <span className="text-slate-500">Step 3: Training</span>
            </div>
            <h2 className="font-display mt-1 text-2xl font-bold tracking-[0.14em] text-slate-50 md:text-3xl">
              CHOOSE YOUR CONTROL METHOD
            </h2>
          </div>

          <button
            type="button"
            onClick={onBack}
            className="flex h-9 items-center gap-2 rounded-lg border border-white/15 bg-[#121a30] px-3.5 text-xs font-medium text-slate-300 transition-colors hover:border-white/30 hover:text-white whitespace-nowrap cursor-pointer"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Main Menu
          </button>
        </div>

        {/* Scrollable Content */}
        <div className="flex-1 space-y-5 overflow-y-auto p-6">
          {/* Two Large Interactive Selection Cards */}
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            {/* Option A: Webcam Motion Controls */}
            <button
              type="button"
              onClick={() => onSelectMode('webcam')}
              aria-pressed={selectedMode === 'webcam'}
              className={`group flex flex-col justify-between rounded-xl border p-5 text-left transition-all cursor-pointer ${
                selectedMode === 'webcam'
                  ? 'border-red-500 bg-[#12182d] shadow-[0_0_28px_rgba(220,38,38,0.22)]'
                  : 'border-white/12 bg-[#070b17] hover:border-white/30 hover:bg-[#0d1326]'
              }`}
            >
              <div>
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-center gap-2.5">
                    <div
                      className={`flex h-10 w-10 items-center justify-center rounded-lg border ${
                        selectedMode === 'webcam'
                          ? 'border-red-400/50 bg-red-600/20 text-red-300'
                          : 'border-white/12 bg-[#0e1529] text-amber-400'
                      }`}
                    >
                      <Camera className="h-5 w-5" />
                    </div>
                    <div>
                      <div className="text-[11px] font-semibold tracking-[0.18em] text-amber-300">
                        WEBCAM MOTION TRACKING
                      </div>
                      <h3 className="font-display text-lg font-bold tracking-[0.08em] text-slate-50">
                        FIGHT WITH YOUR MOVEMENTS
                      </h3>
                    </div>
                  </div>
                  <span
                    className={`mt-1 flex h-5 w-5 shrink-0 items-center justify-center rounded-full border ${
                      selectedMode === 'webcam'
                        ? 'border-red-400 bg-red-600 text-white'
                        : 'border-white/25 bg-transparent'
                    }`}
                  >
                    {selectedMode === 'webcam' && <span className="h-2 w-2 rounded-full bg-white" />}
                  </span>
                </div>

                {/* Custom SVG Motion Warrior Illustration */}
                <div className="mt-4 flex h-32 items-center justify-center rounded-lg border border-white/8 bg-[#050812]">
                  <svg
                    viewBox="0 0 260 110"
                    className="h-28 w-full max-w-[240px]"
                    aria-hidden="true"
                  >
                    {/* Subtle scanlines */}
                    <line x1="20" y1="92" x2="240" y2="92" stroke="#1e293b" strokeWidth="1.5" />
                    {/* Camera frame corners */}
                    <path d="M18 22 V12 H30 M242 22 V12 H230 M18 88 V98 H30 M242 88 V98 H230" fill="none" stroke="#334155" strokeWidth="1.5" />
                    {/* Shinobi motion skeleton */}
                    <circle cx="115" cy="28" r="9" fill="none" stroke="#93c5fd" strokeWidth="2" />
                    <line x1="115" y1="37" x2="112" y2="66" stroke="#93c5fd" strokeWidth="2.5" strokeLinecap="round" />
                    {/* Rear guard arm */}
                    <polyline points="114,44 96,52 90,42" fill="none" stroke="#64748b" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />
                    {/* Punching strike arm */}
                    <polyline points="114,44 142,43 174,40" fill="none" stroke="#f87171" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
                    {/* Legs */}
                    <polyline points="112,66 98,80 94,91" fill="none" stroke="#93c5fd" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />
                    <polyline points="112,66 128,78 136,91" fill="none" stroke="#93c5fd" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />
                    {/* Joint tracking nodes */}
                    <circle cx="114" cy="44" r="3" fill="#fbbf24" />
                    <circle cx="142" cy="43" r="3" fill="#fbbf24" />
                    <circle cx="174" cy="40" r="4" fill="#ef4444" />
                    {/* Strike velocity arcs */}
                    <path d="M182 31 Q194 40 182 49" fill="none" stroke="#fbbf24" strokeWidth="2" strokeLinecap="round" />
                    <path d="M192 26 Q208 40 192 54" fill="none" stroke="#f87171" strokeWidth="1.8" strokeLinecap="round" opacity="0.8" />
                  </svg>
                </div>

                <ul className="mt-4 space-y-1.5 text-xs text-slate-300">
                  <li>· Real-time webcam body &amp; hand tracking</li>
                  <li>· Punch left or right, and kick with rapid knee lifts</li>
                  <li>· Raise both hands to guard against incoming strikes</li>
                  <li>· Step sideways to position and crouch to dodge</li>
                </ul>
              </div>

              <div className="mt-4 flex items-center justify-between border-t border-white/10 pt-3 text-xs">
                <span className="text-slate-400">Requires desktop webcam</span>
                <span
                  className={`font-semibold ${
                    cameraReady
                      ? 'text-emerald-300'
                      : selectedMode === 'webcam'
                        ? 'text-amber-300'
                        : 'text-slate-400'
                  }`}
                >
                  {cameraReady ? 'Camera Ready' : 'Select & Enable Below'}
                </span>
              </div>
            </button>

            {/* Option B: Classic Keyboard Combat */}
            <button
              type="button"
              onClick={() => onSelectMode('keyboard')}
              aria-pressed={selectedMode === 'keyboard'}
              className={`group flex flex-col justify-between rounded-xl border p-5 text-left transition-all cursor-pointer ${
                selectedMode === 'keyboard'
                  ? 'border-red-500 bg-[#12182d] shadow-[0_0_28px_rgba(220,38,38,0.22)]'
                  : 'border-white/12 bg-[#070b17] hover:border-white/30 hover:bg-[#0d1326]'
              }`}
            >
              <div>
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-center gap-2.5">
                    <div
                      className={`flex h-10 w-10 items-center justify-center rounded-lg border ${
                        selectedMode === 'keyboard'
                          ? 'border-red-400/50 bg-red-600/20 text-red-300'
                          : 'border-white/12 bg-[#0e1529] text-amber-400'
                      }`}
                    >
                      <Keyboard className="h-5 w-5" />
                    </div>
                    <div>
                      <div className="text-[11px] font-semibold tracking-[0.18em] text-amber-300">
                        PRECISION INPUT
                      </div>
                      <h3 className="font-display text-lg font-bold tracking-[0.08em] text-slate-50">
                        CLASSIC KEYBOARD COMBAT
                      </h3>
                    </div>
                  </div>
                  <span
                    className={`mt-1 flex h-5 w-5 shrink-0 items-center justify-center rounded-full border ${
                      selectedMode === 'keyboard'
                        ? 'border-red-400 bg-red-600 text-white'
                        : 'border-white/25 bg-transparent'
                    }`}
                  >
                    {selectedMode === 'keyboard' && <span className="h-2 w-2 rounded-full bg-white" />}
                  </span>
                </div>

                {/* Custom SVG Illuminated Keycap Cluster */}
                <div className="mt-4 flex h-32 items-center justify-center rounded-lg border border-white/8 bg-[#050812]">
                  <svg
                    viewBox="0 0 260 110"
                    className="h-28 w-full max-w-[240px]"
                    aria-hidden="true"
                  >
                    {/* Movement cluster A S D */}
                    <rect x="26" y="34" width="26" height="26" rx="5" fill="#0f172a" stroke="#64748b" strokeWidth="1.5" />
                    <text x="39" y="51" textAnchor="middle" fill="#e2e8f0" fontSize="11" fontWeight="700">A</text>
                    <rect x="57" y="34" width="26" height="26" rx="5" fill="#0f172a" stroke="#38bdf8" strokeWidth="1.5" />
                    <text x="70" y="51" textAnchor="middle" fill="#7dd3fc" fontSize="11" fontWeight="700">S</text>
                    <rect x="88" y="34" width="26" height="26" rx="5" fill="#0f172a" stroke="#64748b" strokeWidth="1.5" />
                    <text x="101" y="51" textAnchor="middle" fill="#e2e8f0" fontSize="11" fontWeight="700">D</text>

                    {/* Attack cluster J K L */}
                    <rect x="144" y="34" width="26" height="26" rx="5" fill="#1e1b2e" stroke="#ef4444" strokeWidth="1.6" />
                    <text x="157" y="51" textAnchor="middle" fill="#fca5a5" fontSize="11" fontWeight="700">J</text>
                    <rect x="175" y="34" width="26" height="26" rx="5" fill="#1e1b2e" stroke="#ef4444" strokeWidth="1.6" />
                    <text x="188" y="51" textAnchor="middle" fill="#fca5a5" fontSize="11" fontWeight="700">K</text>
                    <rect x="206" y="34" width="26" height="26" rx="5" fill="#1f1b16" stroke="#f59e0b" strokeWidth="1.6" />
                    <text x="219" y="51" textAnchor="middle" fill="#fcd34d" fontSize="11" fontWeight="700">L</text>

                    {/* Spacebar Block */}
                    <rect x="64" y="70" width="132" height="22" rx="5" fill="#0f172a" stroke="#fbbf24" strokeWidth="1.5" />
                    <text x="130" y="85" textAnchor="middle" fill="#fde68a" fontSize="9.5" fontWeight="700" letterSpacing="1.6">SPACE · BLOCK</text>
                  </svg>
                </div>

                <ul className="mt-4 space-y-1.5 text-xs text-slate-300">
                  <li>· Instant response with zero camera setup needed</li>
                  <li>· A / D or Arrow keys for sharp arena spacing</li>
                  <li>· J left slash, K heavy katana, L crescent kick</li>
                  <li>· Hold Space to block and press S or Shift to dodge</li>
                </ul>
              </div>

              <div className="mt-4 flex items-center justify-between border-t border-white/10 pt-3 text-xs">
                <span className="text-slate-400">Works on every desktop browser</span>
                <span className="font-semibold text-emerald-300">Always Ready</span>
              </div>
            </button>
          </div>

          {/* Dedicated Camera Permission & Live Readiness Panel (Only shown when Camera Mode selected) */}
          {selectedMode === 'webcam' && (
            <div className="rounded-xl border border-white/12 bg-[#070b17] p-5">
              <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
                {/* Left: Permission explanation, button, or live status */}
                <div className="flex flex-col justify-between gap-4 lg:col-span-7">
                  <div>
                    <div className="flex items-center gap-2 text-xs font-semibold tracking-[0.16em] text-amber-300">
                      <ShieldCheck className="h-4 w-4" />
                      <span>WEBCAM PERMISSION &amp; CALIBRATION</span>
                    </div>
                    <p className="mt-2 text-xs leading-relaxed text-slate-300">
                      Shadow Strike uses your webcam solely for real-time local body tracking inside your browser. Video is never recorded or uploaded. Stand 1.5–2 meters back with upper body clearly visible.
                    </p>
                  </div>

                  {/* Status / Error Feedback */}
                  {cameraFailed && (
                    <div
                      role="alert"
                      className="rounded-lg border border-red-500/40 bg-red-950/35 p-3.5 text-xs text-red-200"
                    >
                      <div className="flex items-start gap-2.5">
                        <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-red-400" />
                        <div className="space-y-1">
                          <div className="font-semibold text-red-100">
                            {cameraUi.webcamError || cameraUi.modelError}
                          </div>
                          <p className="text-red-200/85">
                            Allow camera permission in your browser address bar and retry, or switch seamlessly to Classic Keyboard Combat.
                          </p>
                        </div>
                      </div>
                    </div>
                  )}

                  {cameraReady && (
                    <div className="flex flex-wrap items-center gap-x-4 gap-y-2 rounded-lg border border-emerald-500/35 bg-emerald-950/30 px-4 py-3 text-xs text-emerald-200">
                      <span className="flex items-center gap-2 font-semibold text-emerald-100">
                        <CheckCircle2 className="h-4 w-4 text-emerald-400" />
                        Camera &amp; Motion Tracking Ready
                      </span>
                      <span className="text-emerald-200/80">
                        Gesture: <strong className="text-white">{cameraUi.liveGesture}</strong>
                      </span>
                      <span className="font-mono-tabular text-emerald-200/80">
                        Confidence: {Math.round(diagnostics.trackingConfidence * 100)}%
                      </span>
                    </div>
                  )}

                  <div className="flex flex-wrap items-center gap-2.5">
                    {!cameraReady && (
                      <button
                        type="button"
                        disabled={cameraBusy}
                        onClick={onEnableCamera}
                        className="flex h-10 items-center gap-2 rounded-lg bg-red-600 px-5 text-xs font-semibold text-white transition-colors hover:bg-red-500 disabled:cursor-wait disabled:opacity-65 whitespace-nowrap cursor-pointer"
                      >
                        {cameraBusy ? (
                          <>
                            <Loader2 className="h-4 w-4 animate-spin" />
                            {cameraUi.modelLoading ? 'Loading AI Tracking Models...' : 'Requesting Camera...'}
                          </>
                        ) : (
                          <>
                            <Camera className="h-4 w-4" />
                            {cameraFailed ? 'Retry Camera Access' : 'Enable Camera & Tracking'}
                          </>
                        )}
                      </button>
                    )}

                    {cameraReady && (
                      <>
                        <button
                          type="button"
                          onClick={onRecalibrate}
                          className="flex h-9 items-center gap-1.5 rounded-lg border border-white/15 bg-[#121a30] px-3.5 text-xs font-medium text-slate-200 transition-colors hover:border-amber-400/50 hover:text-white cursor-pointer"
                        >
                          <RefreshCw className="h-3.5 w-3.5 text-amber-400" />
                          Recalibrate Stance
                        </button>
                        <button
                          type="button"
                          onClick={onToggleMirror}
                          className="flex h-9 items-center gap-1.5 rounded-lg border border-white/15 bg-[#121a30] px-3.5 text-xs font-medium text-slate-200 transition-colors hover:border-white/30 hover:text-white cursor-pointer"
                        >
                          <FlipHorizontal2 className="h-3.5 w-3.5 text-amber-400" />
                          Mirror: {mirrorPreview ? 'On' : 'Off'}
                        </button>
                      </>
                    )}

                    {cameraFailed && (
                      <button
                        type="button"
                        onClick={() => onSelectMode('keyboard')}
                        className="flex h-10 items-center gap-2 rounded-lg border border-amber-400/45 bg-amber-500/15 px-4 text-xs font-semibold text-amber-200 transition-colors hover:bg-amber-500/25 whitespace-nowrap cursor-pointer"
                      >
                        <Keyboard className="h-4 w-4" />
                        Switch to Keyboard Controls
                      </button>
                    )}
                  </div>
                </div>

                {/* Right: Live Skeleton Preview Box */}
                <div className="flex flex-col overflow-hidden rounded-lg border border-white/12 bg-[#040710] lg:col-span-5">
                  <div className="relative aspect-[4/3] w-full bg-[#040710]">
                    <canvas
                      ref={previewCanvasRef}
                      width={320}
                      height={240}
                      className={`h-full w-full object-cover ${cameraStreamActive ? 'block' : 'hidden'}`}
                    />
                    {!cameraStreamActive && (
                      <div className="absolute inset-0 flex flex-col items-center justify-center p-4 text-center">
                        <Camera className="h-8 w-8 text-slate-600" />
                        <p className="mt-2 text-xs font-medium text-slate-300">
                          {cameraBusy
                            ? 'Connecting webcam...'
                            : 'Camera permission has not been requested yet'}
                        </p>
                        <p className="mt-1 text-[11px] text-slate-500">
                          Click &ldquo;Enable Camera &amp; Tracking&rdquo; to preview your skeleton
                        </p>
                      </div>
                    )}
                  </div>
                  <div className="flex items-center justify-between border-t border-white/10 px-3 py-1.5 text-[11px] text-slate-400">
                    <span>
                      Status:{' '}
                      <strong className="text-slate-200">
                        {cameraReady
                          ? 'Active'
                          : cameraBusy
                            ? 'Initializing'
                            : cameraFailed
                              ? 'Unavailable'
                              : 'Not Connected'}
                      </strong>
                    </span>
                    <span className="font-mono-tabular text-amber-300">
                      {cameraReady ? cameraUi.liveGesture : 'Standby'}
                    </span>
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-white/10 bg-[#080d1b] px-6 py-4">
          <div className="text-xs text-slate-400">
            {selectedMode === 'keyboard' ? (
              <span>
                Selected: <strong className="text-slate-100">Classic Keyboard Combat</strong>
              </span>
            ) : cameraReady ? (
              <span>
                Selected: <strong className="text-emerald-300">Webcam Motion Control (Ready)</strong>
              </span>
            ) : (
              <span>
                Selected: <strong className="text-amber-300">Webcam Motion Control</strong> · You can enable camera now or in Training
              </span>
            )}
          </div>

          <button
            type="button"
            onClick={onContinue}
            className="flex h-11 items-center gap-2 rounded-lg bg-red-600 px-7 text-sm font-semibold tracking-wide text-white shadow-lg transition-colors hover:bg-red-500 whitespace-nowrap cursor-pointer"
          >
            <span>CHOOSE WARRIOR</span>
            <ArrowRight className="h-4 w-4" />
          </button>
        </div>
      </div>
    </div>
  );
}
