import { useEffect, useRef, useState } from 'react';
import {
  Camera,
  ChevronDown,
  ChevronUp,
  Pause,
  RefreshCw,
  Settings,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { WARRIORS_BY_ID } from '../game/characters';
import { DIFFICULTY_PROFILES, HudSnapshot, ROUNDS_TO_WIN } from '../game/types';
import { WebcamStatus } from '../game/WebcamManager';
import { DiagnosticsPanel } from './DiagnosticsPanel';

interface CombatHUDProps {
  hud: HudSnapshot;
  showDiagnostics: boolean;
  webcamStatus: WebcamStatus;
  onAttachPipCanvas: (canvas: HTMLCanvasElement | null) => void;
  onPause: () => void;
  onOpenSettings: () => void;
  onToggleMute: () => void;
  onRecalibrate: () => void;
  onReconnectCamera: () => void;
}

export function CombatHUD({
  hud,
  showDiagnostics,
  webcamStatus,
  onAttachPipCanvas,
  onPause,
  onOpenSettings,
  onToggleMute,
  onRecalibrate,
  onReconnectCamera,
}: CombatHUDProps) {
  const [showBottomBar, setShowBottomBar] = useState(true);
  const pipCanvasRef = useRef<HTMLCanvasElement | null>(null);

  const playerWarrior = WARRIORS_BY_ID[hud.playerWarriorId];
  const aiWarrior = WARRIORS_BY_ID[hud.aiWarriorId];
  const playerDisplayName = hud.playerName || playerWarrior.name;

  useEffect(() => {
    if (hud.controlMode === 'webcam' && showBottomBar) {
      onAttachPipCanvas(pipCanvasRef.current);
    } else {
      onAttachPipCanvas(null);
    }
    return () => onAttachPipCanvas(null);
  }, [hud.controlMode, showBottomBar, onAttachPipCanvas]);

  const timerInt = Math.ceil(hud.roundTimer);
  const timerLow = timerInt <= 15 && hud.phase === 'fighting';
  const showCamDisconnectNotice =
    hud.controlMode === 'webcam' &&
    (webcamStatus === 'disconnected' || webcamStatus === 'reconnecting');
  const showMatchupCard =
    hud.phase === 'round_intro' && hud.roundNumber === 1 && hud.bannerText !== 'FIGHT!';

  return (
    <div className="pointer-events-none fixed inset-0 z-20 flex flex-col justify-between">
      {/* Subtle Crimson Damage Vignette on Player Hit */}
      {hud.playerHitFlash > 0.05 && (
        <div
          key={`hit-${Math.round(hud.playerHp)}`}
          className="animate-hit-vignette pointer-events-none fixed inset-0"
          style={{
            boxShadow: 'inset 0 0 110px 28px rgba(220, 38, 38, 0.78)',
          }}
        />
      )}

      {/* Optional Live Tracking & Performance Diagnostics (Off by Default) */}
      {showDiagnostics && <DiagnosticsPanel diagnostics={hud.diagnostics} />}

      {/* Top Edge Combat Status Bar */}
      <div className="mx-auto flex w-full max-w-6xl flex-col gap-2 px-5 pt-4 md:px-8">
        <div className="flex w-full items-start justify-between gap-4">
          {/* Player Health Block (Left) */}
          <div className="flex flex-1 flex-col gap-1.5">
            <div className="flex items-baseline justify-between gap-2">
              <div className="flex flex-wrap items-baseline gap-x-2.5 gap-y-0.5 min-w-0">
                <span className="font-display truncate text-sm font-bold tracking-[0.12em] text-slate-50 md:text-base">
                  {playerDisplayName}
                </span>
                <span className="text-xs font-medium text-amber-300/90">
                  {playerWarrior.name}
                </span>
              </div>
              <span className="font-mono-tabular shrink-0 text-xs font-semibold text-slate-200">
                {Math.ceil(hud.playerHp)} / 100
              </span>
            </div>

            <div className="relative h-4 w-full overflow-hidden rounded-xs border border-amber-200/30 bg-[#070b17]/92 shadow-[0_2px_12px_rgba(0,0,0,0.65)]">
              {/* Trailing damage bar */}
              <div
                className="absolute inset-y-0 left-0 bg-amber-300/85 transition-[width] duration-500 ease-out"
                style={{ width: `${Math.max(0, hud.playerHp)}%` }}
              />
              {/* Live HP */}
              <div
                className="absolute inset-y-0 left-0 bg-gradient-to-r from-red-800 via-red-600 to-rose-500 transition-[width] duration-100"
                style={{ width: `${Math.max(0, hud.playerHp)}%` }}
              />
              <div className="pointer-events-none absolute inset-x-0 top-0 h-px bg-white/25" />
            </div>

            <div className="flex items-center justify-between text-xs">
              <div
                className="flex items-center gap-1.5"
                aria-label={`Player rounds won: ${hud.playerRoundsWon}`}
              >
                {Array.from({ length: ROUNDS_TO_WIN }).map((_, idx) => (
                  <span
                    key={idx}
                    className={`h-2.5 w-6 rounded-xs border transition-colors ${
                      idx < hud.playerRoundsWon
                        ? 'border-amber-300 bg-amber-400 shadow-[0_0_8px_rgba(251,191,36,0.5)]'
                        : 'border-white/20 bg-[#0b1020]/80'
                    }`}
                  />
                ))}
                <span className="ml-1.5 text-slate-400">
                  {hud.controlMode === 'webcam' ? 'Webcam' : 'Keyboard'}
                </span>
              </div>

              {hud.playerCombo >= 2 && (
                <span className="font-mono-tabular font-semibold text-amber-300 drop-shadow-[0_2px_6px_rgba(0,0,0,0.8)]">
                  {hud.playerCombo} Hit Chain · Next Strike Finisher
                </span>
              )}
            </div>
          </div>

          {/* Center Round Timer + Controls */}
          <div className="flex flex-col items-center gap-1.5 px-2 shrink-0">
            <div className="flex min-w-[88px] flex-col items-center rounded-lg border border-amber-300/25 bg-[#0b1020]/92 px-4 py-1.5 shadow-lg">
              <span className="text-[10px] font-semibold tracking-[0.22em] text-amber-300/85">
                ROUND {hud.roundNumber}
              </span>
              <span
                className={`font-mono-tabular text-2xl font-bold leading-tight ${
                  timerLow ? 'text-red-400' : 'text-slate-50'
                }`}
              >
                {String(timerInt).padStart(2, '0')}
              </span>
            </div>

            <div className="pointer-events-auto flex items-center gap-1.5">
              <button
                type="button"
                onClick={onPause}
                aria-label="Pause match"
                className="flex h-8 w-8 items-center justify-center rounded-md border border-white/15 bg-[#0b1020]/90 text-slate-200 transition-colors hover:border-white/35 hover:text-white cursor-pointer"
              >
                <Pause className="h-3.5 w-3.5" />
              </button>
              <button
                type="button"
                onClick={onOpenSettings}
                aria-label="Open settings"
                className="flex h-8 w-8 items-center justify-center rounded-md border border-white/15 bg-[#0b1020]/90 text-slate-200 transition-colors hover:border-white/35 hover:text-white cursor-pointer"
              >
                <Settings className="h-3.5 w-3.5" />
              </button>
              <button
                type="button"
                onClick={onToggleMute}
                aria-label={hud.muted ? 'Unmute audio' : 'Mute audio'}
                className="flex h-8 w-8 items-center justify-center rounded-md border border-white/15 bg-[#0b1020]/90 text-slate-200 transition-colors hover:border-white/35 hover:text-white cursor-pointer"
              >
                {hud.muted ? (
                  <VolumeX className="h-3.5 w-3.5 text-slate-400" />
                ) : (
                  <Volume2 className="h-3.5 w-3.5 text-amber-400" />
                )}
              </button>
            </div>
          </div>

          {/* AI Opponent Health Block (Right) */}
          <div className="flex flex-1 flex-col gap-1.5">
            <div className="flex items-baseline justify-between gap-2">
              <span className="font-mono-tabular shrink-0 text-xs font-semibold text-slate-200">
                {Math.ceil(hud.aiHp)} / 100
              </span>
              <div className="flex flex-wrap items-baseline justify-end gap-x-2.5 gap-y-0.5 min-w-0">
                <span className="text-xs text-slate-400">
                  {DIFFICULTY_PROFILES[hud.difficulty].label} AI
                </span>
                <span className="font-display truncate text-sm font-bold tracking-[0.12em] text-slate-50 md:text-base">
                  {aiWarrior.name}
                </span>
              </div>
            </div>

            <div className="relative h-4 w-full overflow-hidden rounded-xs border border-amber-200/30 bg-[#070b17]/92 shadow-[0_2px_12px_rgba(0,0,0,0.65)]">
              <div
                className="absolute inset-y-0 right-0 bg-amber-300/85 transition-[width] duration-500 ease-out"
                style={{ width: `${Math.max(0, hud.aiHp)}%` }}
              />
              <div
                className="absolute inset-y-0 right-0 bg-gradient-to-l from-amber-600 via-red-600 to-rose-500 transition-[width] duration-100"
                style={{ width: `${Math.max(0, hud.aiHp)}%` }}
              />
              <div className="pointer-events-none absolute inset-x-0 top-0 h-px bg-white/25" />
            </div>

            <div className="flex items-center justify-between text-xs">
              {hud.aiCombo >= 2 ? (
                <span className="font-mono-tabular font-semibold text-red-400 drop-shadow-[0_2px_6px_rgba(0,0,0,0.8)]">
                  {hud.aiCombo} Hit Chain
                </span>
              ) : (
                <span />
              )}

              <div
                className="flex items-center gap-1.5"
                aria-label={`AI rounds won: ${hud.aiRoundsWon}`}
              >
                {Array.from({ length: ROUNDS_TO_WIN }).map((_, idx) => (
                  <span
                    key={idx}
                    className={`h-2.5 w-6 rounded-xs border transition-colors ${
                      idx < hud.aiRoundsWon
                        ? 'border-red-400 bg-red-500 shadow-[0_0_8px_rgba(239,68,68,0.5)]'
                        : 'border-white/20 bg-[#0b1020]/80'
                    }`}
                  />
                ))}
              </div>
            </div>
          </div>
        </div>

        {/* Non-intrusive Webcam Disconnect Notice (Keyboard fallback stays active) */}
        {showCamDisconnectNotice && (
          <div className="pointer-events-auto mx-auto flex items-center gap-3 rounded-lg border border-amber-400/35 bg-[#0b1020]/94 px-4 py-1.5 text-xs text-amber-200 shadow-lg">
            <span>
              {webcamStatus === 'reconnecting'
                ? 'Reconnecting webcam stream... Keyboard controls remain active.'
                : 'Webcam disconnected. Keyboard controls remain active.'}
            </span>
            {webcamStatus === 'disconnected' && (
              <button
                type="button"
                onClick={onReconnectCamera}
                className="flex items-center gap-1.5 rounded-md bg-amber-500/20 px-2.5 py-1 font-semibold text-amber-200 transition-colors hover:bg-amber-500/35 cursor-pointer"
              >
                <RefreshCw className="h-3 w-3" />
                Reconnect
              </button>
            )}
          </div>
        )}
      </div>

      {/* Center Callouts, Pre-Fight Matchup Intro & Round / KO Banners */}
      <div className="pointer-events-none flex flex-col items-center justify-center px-4">
        {showMatchupCard ? (
          <div className="rounded-2xl border border-amber-300/25 bg-[#0b1020]/92 px-8 py-6 text-center shadow-2xl">
            <div className="flex items-center justify-center gap-3 text-[11px] font-semibold tracking-[0.28em] text-amber-400">
              <span className="h-px w-8 bg-amber-400/45" aria-hidden="true" />
              <span>SHADOW STRIKE · ROUND 1</span>
              <span className="h-px w-8 bg-amber-400/45" aria-hidden="true" />
            </div>

            <div className="mt-4 flex flex-col items-center justify-center gap-3 sm:flex-row sm:gap-7">
              <div className="text-center sm:text-right">
                <div className="font-display text-2xl font-extrabold tracking-[0.12em] text-slate-50 md:text-3xl">
                  {playerDisplayName}
                </div>
                <div className="text-xs font-medium tracking-[0.16em] text-amber-300">
                  {playerWarrior.name}
                </div>
              </div>

              <div className="font-display text-xl font-black tracking-[0.2em] text-red-500 md:text-2xl">
                VS
              </div>

              <div className="text-center sm:text-left">
                <div className="font-display text-2xl font-extrabold tracking-[0.12em] text-slate-50 md:text-3xl">
                  {aiWarrior.name}
                </div>
                <div className="text-xs font-medium tracking-[0.16em] text-slate-400">
                  {DIFFICULTY_PROFILES[hud.difficulty].label.toUpperCase()} AI
                </div>
              </div>
            </div>

            <div className="mt-3 text-xs tracking-[0.22em] text-slate-300">
              PREPARE YOUR STANCE
            </div>
          </div>
        ) : (
          hud.bannerText && (
            <div className="text-center">
              <div className="font-display text-5xl font-extrabold tracking-[0.18em] text-slate-50 drop-shadow-[0_6px_28px_rgba(0,0,0,0.92)] md:text-6xl">
                {hud.bannerText}
              </div>
              {hud.bannerSubtext && (
                <div className="mt-2 text-sm font-medium tracking-[0.2em] text-amber-300 drop-shadow-[0_2px_10px_rgba(0,0,0,0.9)]">
                  {hud.bannerSubtext}
                </div>
              )}
            </div>
          )
        )}

        {!hud.bannerText && hud.lastCallout && (
          <div
            key={hud.lastCallout.id}
            className={`animate-callout font-display text-xl font-bold tracking-[0.16em] drop-shadow-[0_3px_14px_rgba(0,0,0,0.92)] md:text-2xl ${
              hud.lastCallout.tone === 'amber'
                ? 'text-amber-300'
                : hud.lastCallout.tone === 'crimson'
                  ? 'text-red-400'
                  : hud.lastCallout.tone === 'sky'
                    ? 'text-sky-300'
                    : 'text-emerald-300'
            }`}
          >
            {hud.lastCallout.text}
          </div>
        )}
      </div>

      {/* Collapsible Bottom Control / PIP Webcam Dock (Zero Center Occlusion) */}
      <div className="flex w-full items-end justify-between px-5 pb-4 md:px-8">
        {/* Left: Compact collapsible keyboard/action strip */}
        <div className="pointer-events-auto flex flex-col items-start gap-1.5">
          <button
            type="button"
            onClick={() => setShowBottomBar((v) => !v)}
            className="flex items-center gap-1.5 rounded-md border border-white/15 bg-[#0b1020]/88 px-2.5 py-1 text-[11px] font-medium text-slate-300 transition-colors hover:border-white/30 hover:text-white whitespace-nowrap cursor-pointer"
          >
            {showBottomBar ? (
              <>
                <ChevronDown className="h-3.5 w-3.5" />
                Hide HUD Dock
              </>
            ) : (
              <>
                <ChevronUp className="h-3.5 w-3.5" />
                Show HUD Dock
              </>
            )}
          </button>

          {showBottomBar && (
            <div className="flex flex-wrap items-center gap-x-4 gap-y-1 rounded-lg border border-white/12 bg-[#0b1020]/88 px-3.5 py-2 text-xs text-slate-300">
              <span>
                <strong className="font-mono-tabular text-slate-100">A / D</strong> Move
              </span>
              <span aria-hidden="true" className="text-slate-600">
                ·
              </span>
              <span>
                <strong className="font-mono-tabular text-slate-100">J</strong> Left Slash
              </span>
              <span aria-hidden="true" className="text-slate-600">
                ·
              </span>
              <span>
                <strong className="font-mono-tabular text-slate-100">K</strong> Katana
              </span>
              <span aria-hidden="true" className="text-slate-600">
                ·
              </span>
              <span>
                <strong className="font-mono-tabular text-slate-100">L</strong> Kick
              </span>
              <span aria-hidden="true" className="text-slate-600">
                ·
              </span>
              <span>
                <strong className="font-mono-tabular text-slate-100">Space</strong> Block
              </span>
              <span aria-hidden="true" className="text-slate-600">
                ·
              </span>
              <span>
                <strong className="font-mono-tabular text-slate-100">S / Shift</strong> Dodge
              </span>
            </div>
          )}
        </div>

        {/* Right: Compact Webcam Skeleton PIP Monitor (Only when Webcam mode & dock expanded) */}
        {hud.controlMode === 'webcam' && showBottomBar && (
          <div className="pointer-events-auto flex flex-col overflow-hidden rounded-lg border border-white/15 bg-[#0b1020]/92 shadow-xl">
            <div className="relative h-[132px] w-[176px] bg-[#060914]">
              <canvas
                ref={pipCanvasRef}
                width={240}
                height={180}
                className="h-full w-full object-cover"
              />
            </div>
            <div className="flex items-center justify-between gap-2 border-t border-white/10 px-2.5 py-1.5 text-[11px]">
              <span className="flex items-center gap-1.5 font-medium text-amber-300 truncate">
                <Camera className="h-3 w-3 shrink-0" />
                {hud.activeGesture}
              </span>
              <button
                type="button"
                onClick={onRecalibrate}
                className="text-slate-400 transition-colors hover:text-white whitespace-nowrap cursor-pointer"
              >
                Center
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
