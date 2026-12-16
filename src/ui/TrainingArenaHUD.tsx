import { useEffect, useRef } from 'react';
import {
  AlertTriangle,
  Camera,
  Check,
  FlipHorizontal2,
  Home,
  Keyboard,
  Loader2,
  RefreshCw,
  RotateCcw,
  SlidersHorizontal,
  Swords,
  Users,
} from 'lucide-react';
import { WARRIORS_BY_ID } from '../game/characters';
import { CameraUiState } from '../game/GameEngine';
import { HudSnapshot, TrainingControlKey } from '../game/types';

interface TrainingArenaHUDProps {
  hud: HudSnapshot;
  cameraUi: CameraUiState;
  mirrorPreview: boolean;
  onAttachCanvas: (canvas: HTMLCanvasElement | null) => void;
  onEnableCamera: () => void;
  onSwitchToKeyboard: () => void;
  onRecalibrate: () => void;
  onToggleMirror: () => void;
  onResetPosition: () => void;
  onChangeCharacter: () => void;
  onChangeControl: () => void;
  onStartFight: () => void;
  onReturnToMenu: () => void;
}

interface TrainingChecklistItem {
  keys: TrainingControlKey[];
  label: string;
  webcamCue: string;
  keyboardCue: string;
}

const CHECKLIST_ITEMS: TrainingChecklistItem[] = [
  {
    keys: ['left_strike'],
    label: 'Left Punch',
    webcamCue: 'Snappy left strike',
    keyboardCue: 'J',
  },
  {
    keys: ['right_strike'],
    label: 'Right Katana',
    webcamCue: 'Snappy right strike',
    keyboardCue: 'K',
  },
  {
    keys: ['kick'],
    label: 'Crescent Kick',
    webcamCue: 'Rapid knee lift',
    keyboardCue: 'L',
  },
  {
    keys: ['block'],
    label: 'Defensive Block',
    webcamCue: 'Both hands raised',
    keyboardCue: 'Space',
  },
  {
    keys: ['dodge'],
    label: 'Crouch Dodge',
    webcamCue: 'Quick shoulder drop',
    keyboardCue: 'S / Shift',
  },
  {
    keys: ['move_left', 'move_right'],
    label: 'Side Footwork',
    webcamCue: 'Step left or right',
    keyboardCue: 'A / D',
  },
];

interface KeycapDescriptor {
  id: TrainingControlKey;
  cap: string;
  action: string;
}

const KEYCAP_STRIP: KeycapDescriptor[] = [
  { id: 'move_left', cap: 'A', action: 'Left' },
  { id: 'move_right', cap: 'D', action: 'Right' },
  { id: 'left_strike', cap: 'J', action: 'Left Slash' },
  { id: 'right_strike', cap: 'K', action: 'Katana' },
  { id: 'kick', cap: 'L', action: 'Kick' },
  { id: 'block', cap: 'SPACE', action: 'Block' },
  { id: 'dodge', cap: 'S', action: 'Dodge' },
];

export function TrainingArenaHUD({
  hud,
  cameraUi,
  mirrorPreview,
  onAttachCanvas,
  onEnableCamera,
  onSwitchToKeyboard,
  onRecalibrate,
  onToggleMirror,
  onResetPosition,
  onChangeCharacter,
  onChangeControl,
  onStartFight,
  onReturnToMenu,
}: TrainingArenaHUDProps) {
  const previewCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const warrior = WARRIORS_BY_ID[hud.playerWarriorId];

  const isWebcamMode = hud.controlMode === 'webcam';
  const cameraStreamActive = cameraUi.webcamStatus === 'active';
  const cameraReady = cameraStreamActive && cameraUi.modelReady;
  const cameraBusy = cameraUi.webcamStatus === 'requesting' || cameraUi.modelLoading;
  const canStartFight = !isWebcamMode || cameraReady;

  useEffect(() => {
    if (isWebcamMode && cameraStreamActive) {
      onAttachCanvas(previewCanvasRef.current);
    } else {
      onAttachCanvas(null);
    }
    return () => onAttachCanvas(null);
  }, [isWebcamMode, cameraStreamActive, onAttachCanvas]);

  const testedSet = new Set(hud.trainingTestedMoves);
  const activeKeysSet = new Set(hud.activeTrainingKeys);
  const completedCount = CHECKLIST_ITEMS.filter((item) =>
    item.keys.some((k) => testedSet.has(k))
  ).length;

  return (
    <div className="pointer-events-none fixed inset-0 z-20 flex flex-col justify-between p-4 md:p-6">
      {/* Top Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="pointer-events-auto rounded-lg border border-white/12 bg-[#0b1020]/90 px-4 py-2.5 shadow-lg">
          <div className="flex flex-wrap items-center gap-2 text-xs text-slate-400">
            <span className="font-semibold text-amber-300">{hud.playerName || 'Warrior'}</span>
            <span aria-hidden="true" className="text-slate-600">
              ·
            </span>
            <span className="font-medium text-slate-100">{warrior.name}</span>
            <span aria-hidden="true" className="text-slate-600">
              ·
            </span>
            <span>{isWebcamMode ? 'Webcam Control' : 'Keyboard Control'}</span>
          </div>
          <div className="mt-0.5 flex items-center gap-2.5">
            <h2 className="font-display text-lg font-bold tracking-[0.14em] text-slate-50 md:text-xl">
              TRAINING ARENA
            </h2>
            <span className="text-xs text-slate-400">
              Practice freely against the wooden dummy · Zero health loss
            </span>
          </div>
        </div>

        <div className="pointer-events-auto flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={onResetPosition}
            className="flex h-9 items-center gap-1.5 rounded-lg border border-white/15 bg-[#0b1020]/90 px-3 text-xs font-medium text-slate-200 transition-colors hover:border-white/35 hover:text-white whitespace-nowrap cursor-pointer"
          >
            <RotateCcw className="h-3.5 w-3.5 text-amber-400" />
            Reset Position
          </button>
          <button
            type="button"
            onClick={onChangeCharacter}
            className="flex h-9 items-center gap-1.5 rounded-lg border border-white/15 bg-[#0b1020]/90 px-3 text-xs font-medium text-slate-200 transition-colors hover:border-white/35 hover:text-white whitespace-nowrap cursor-pointer"
          >
            <Users className="h-3.5 w-3.5 text-amber-400" />
            Change Warrior
          </button>
          <button
            type="button"
            onClick={onChangeControl}
            className="flex h-9 items-center gap-1.5 rounded-lg border border-white/15 bg-[#0b1020]/90 px-3 text-xs font-medium text-slate-200 transition-colors hover:border-white/35 hover:text-white whitespace-nowrap cursor-pointer"
          >
            <SlidersHorizontal className="h-3.5 w-3.5 text-amber-400" />
            Change Control
          </button>
          <button
            type="button"
            onClick={onReturnToMenu}
            className="flex h-9 items-center gap-1.5 rounded-lg border border-white/15 bg-[#0b1020]/90 px-3 text-xs font-medium text-slate-300 transition-colors hover:border-white/35 hover:text-white whitespace-nowrap cursor-pointer"
          >
            <Home className="h-3.5 w-3.5" />
            Menu
          </button>
        </div>
      </div>

      {/* Middle Row: Left-edge Compact Move Checklist + Center-Top Action Feedback Banner */}
      <div className="relative flex flex-1 items-start justify-between pt-3">
        {/* Compact Move Checklist (left edge, never blocks central fighters) */}
        <div className="pointer-events-auto hidden w-60 rounded-xl border border-white/12 bg-[#0b1020]/88 p-3.5 shadow-xl lg:block">
          <div className="flex items-center justify-between text-xs">
            <span className="font-semibold tracking-[0.14em] text-amber-300">TECHNIQUE CHECK</span>
            <span className="font-mono-tabular text-slate-300">
              {completedCount}/{CHECKLIST_ITEMS.length}
            </span>
          </div>
          <ul className="mt-2.5 space-y-1.5">
            {CHECKLIST_ITEMS.map((item) => {
              const done = item.keys.some((k) => testedSet.has(k));
              return (
                <li
                  key={item.label}
                  className={`flex items-center justify-between gap-2 rounded-md border px-2.5 py-1.5 text-xs transition-colors ${
                    done
                      ? 'border-emerald-500/40 bg-emerald-950/35 text-emerald-100'
                      : 'border-white/8 bg-[#070b17]/80 text-slate-300'
                  }`}
                >
                  <span className="flex items-center gap-2 font-medium">
                    <span
                      className={`flex h-4 w-4 shrink-0 items-center justify-center rounded-full border ${
                        done
                          ? 'border-emerald-400 bg-emerald-500 text-slate-950'
                          : 'border-white/25'
                      }`}
                    >
                      {done && <Check className="h-2.5 w-2.5 stroke-[3]" />}
                    </span>
                    {item.label}
                  </span>
                  <span className="font-mono-tabular text-[10px] text-slate-400">
                    {isWebcamMode ? item.webcamCue : item.keyboardCue}
                  </span>
                </li>
              );
            })}
          </ul>
        </div>

        {/* Center-Top Live Action / Gesture Feedback Callout */}
        <div className="pointer-events-none mx-auto flex flex-col items-center text-center">
          {hud.trainingFeedback && (
            <div
              key={hud.trainingFeedback.id}
              className="animate-callout rounded-xl border border-white/15 bg-[#0b1020]/90 px-6 py-2.5 shadow-2xl"
            >
              <div
                className={`font-display text-xl font-extrabold tracking-[0.16em] md:text-2xl ${
                  hud.trainingFeedback.tone === 'crimson'
                    ? 'text-red-400'
                    : hud.trainingFeedback.tone === 'amber'
                      ? 'text-amber-300'
                      : hud.trainingFeedback.tone === 'emerald'
                        ? 'text-emerald-300'
                        : 'text-sky-300'
                }`}
              >
                {hud.trainingFeedback.text}
              </div>
              <div className="mt-0.5 text-xs text-slate-300">{hud.trainingFeedback.subtext}</div>
            </div>
          )}
        </div>

        {/* Spacer to balance flex center */}
        <div className="hidden w-60 lg:block" aria-hidden="true" />
      </div>

      {/* Bottom Dock: Control Feedback Panel + START FIGHT CTA */}
      <div className="flex flex-col gap-3 lg:flex-row lg:items-end lg:justify-between">
        {/* Control-specific Practice Dock */}
        {isWebcamMode ? (
          <div className="pointer-events-auto flex flex-col gap-3 rounded-xl border border-white/15 bg-[#0b1020]/94 p-3.5 shadow-2xl sm:flex-row sm:items-center">
            {/* Live Webcam Skeleton Preview */}
            <div className="relative h-[132px] w-[176px] shrink-0 overflow-hidden rounded-lg border border-white/12 bg-[#050812]">
              <canvas
                ref={previewCanvasRef}
                width={240}
                height={180}
                className={`h-full w-full object-cover ${cameraStreamActive ? 'block' : 'hidden'}`}
              />
              {!cameraStreamActive && (
                <div className="absolute inset-0 flex flex-col items-center justify-center p-2 text-center">
                  <Camera className="h-6 w-6 text-slate-600" />
                  <span className="mt-1 text-[11px] text-slate-400">
                    {cameraBusy ? 'Initializing...' : 'Camera Offline'}
                  </span>
                </div>
              )}
            </div>

            {/* Live Webcam Status & Actions */}
            <div className="flex flex-col gap-2 text-xs">
              <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                <span className="font-semibold text-slate-100">
                  Tracking:{' '}
                  <strong
                    className={
                      cameraReady
                        ? hud.diagnostics.trackingStatus === 'Low Visibility'
                          ? 'text-amber-300'
                          : 'text-emerald-300'
                        : 'text-red-400'
                    }
                  >
                    {cameraReady ? hud.diagnostics.trackingStatus : 'Not Ready'}
                  </strong>
                </span>
                <span className="text-slate-500">·</span>
                <span className="text-slate-300">
                  Gesture: <strong className="text-amber-300">{hud.activeGesture}</strong>
                </span>
                {cameraReady && (
                  <>
                    <span className="text-slate-500">·</span>
                    <span className="font-mono-tabular text-slate-300">
                      {Math.round(hud.diagnostics.trackingConfidence * 100)}% conf
                    </span>
                  </>
                )}
              </div>

              {!cameraReady ? (
                <div className="space-y-2">
                  <div className="flex items-center gap-1.5 text-amber-300">
                    <AlertTriangle className="h-3.5 w-3.5 shrink-0" />
                    <span>
                      {cameraUi.webcamError ||
                        cameraUi.modelError ||
                        'Enable webcam tracking to test gestures and unlock Start Fight.'}
                    </span>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      disabled={cameraBusy}
                      onClick={onEnableCamera}
                      className="flex h-8 items-center gap-1.5 rounded-md bg-red-600 px-3 text-xs font-semibold text-white transition-colors hover:bg-red-500 disabled:opacity-60 whitespace-nowrap cursor-pointer"
                    >
                      {cameraBusy ? (
                        <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      ) : (
                        <Camera className="h-3.5 w-3.5" />
                      )}
                      {cameraBusy ? 'Loading...' : 'Enable Camera'}
                    </button>
                    <button
                      type="button"
                      onClick={onSwitchToKeyboard}
                      className="flex h-8 items-center gap-1.5 rounded-md border border-white/15 bg-[#121a30] px-3 text-xs font-medium text-slate-200 transition-colors hover:border-amber-400/50 hover:text-white whitespace-nowrap cursor-pointer"
                    >
                      <Keyboard className="h-3.5 w-3.5 text-amber-400" />
                      Switch to Keyboard
                    </button>
                  </div>
                </div>
              ) : (
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={onRecalibrate}
                    className="flex h-8 items-center gap-1.5 rounded-md border border-white/15 bg-[#121a30] px-3 text-xs font-medium text-slate-200 transition-colors hover:border-amber-400/50 hover:text-white whitespace-nowrap cursor-pointer"
                  >
                    <RefreshCw className="h-3.5 w-3.5 text-amber-400" />
                    Recalibrate Stance
                  </button>
                  <button
                    type="button"
                    onClick={onToggleMirror}
                    className="flex h-8 items-center gap-1.5 rounded-md border border-white/15 bg-[#121a30] px-3 text-xs font-medium text-slate-200 transition-colors hover:border-white/30 hover:text-white whitespace-nowrap cursor-pointer"
                  >
                    <FlipHorizontal2 className="h-3.5 w-3.5 text-amber-400" />
                    Mirror: {mirrorPreview ? 'On' : 'Off'}
                  </button>
                </div>
              )}
            </div>
          </div>
        ) : (
          /* Live-Highlighted Keyboard Reference Strip */
          <div className="pointer-events-auto rounded-xl border border-white/15 bg-[#0b1020]/92 px-4 py-3 shadow-2xl">
            <div className="mb-2 flex items-center gap-2 text-[11px] font-semibold tracking-[0.16em] text-amber-300">
              <Keyboard className="h-3.5 w-3.5" />
              <span>LIVE KEYBOARD CONTROLS — PRESS KEYS TO TEST</span>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              {KEYCAP_STRIP.map((keyItem) => {
                const pressed = activeKeysSet.has(keyItem.id);
                const tested = testedSet.has(keyItem.id);
                return (
                  <div
                    key={keyItem.id}
                    className={`flex items-center gap-2 rounded-lg border px-2.5 py-1.5 text-xs transition-all ${
                      pressed
                        ? 'border-amber-300 bg-red-600/85 text-white shadow-[0_0_16px_rgba(239,68,68,0.5)]'
                        : tested
                          ? 'border-emerald-500/40 bg-emerald-950/35 text-emerald-100'
                          : 'border-white/15 bg-[#070b17] text-slate-200'
                    }`}
                  >
                    <kbd className="font-mono-tabular rounded border border-white/25 bg-black/40 px-1.5 py-0.5 text-[11px] font-bold">
                      {keyItem.cap}
                    </kbd>
                    <span className="text-[11px] font-medium">{keyItem.action}</span>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* Prominent START FIGHT CTA */}
        <div className="pointer-events-auto flex flex-col items-stretch gap-1.5 lg:items-end">
          <button
            type="button"
            disabled={!canStartFight}
            onClick={onStartFight}
            className="flex h-14 items-center justify-center gap-2.5 rounded-xl bg-red-600 px-8 text-sm font-bold tracking-[0.14em] text-white shadow-2xl transition-transform hover:bg-red-500 active:scale-[0.98] disabled:cursor-not-allowed disabled:bg-slate-700 disabled:text-slate-400 whitespace-nowrap cursor-pointer"
          >
            <Swords className="h-5 w-5" />
            <span>START FIGHT</span>
          </button>
          {!canStartFight && (
            <span className="text-right text-[11px] text-amber-300">
              Enable webcam tracking or switch to Keyboard Controls to fight
            </span>
          )}
        </div>
      </div>
    </div>
  );
}
