import { Keyboard, Play, Settings, Shield, Volume2, VolumeX } from 'lucide-react';
import { Difficulty, DIFFICULTY_PROFILES, SettingsTab } from '../game/types';

interface MainMenuProps {
  difficulty: Difficulty;
  muted: boolean;
  totalWins: number;
  winStreak: number;
  onSelectDifficulty: (d: Difficulty) => void;
  onStartGame: () => void;
  onOpenSettings: (tab: SettingsTab) => void;
  onToggleMute: () => void;
}

const DIFFICULTIES: Difficulty[] = ['initiate', 'shinobi', 'master'];

export function MainMenu({
  difficulty,
  muted,
  totalWins,
  winStreak,
  onSelectDifficulty,
  onStartGame,
  onOpenSettings,
  onToggleMute,
}: MainMenuProps) {
  return (
    <div className="pointer-events-none fixed inset-0 z-20 flex flex-col justify-between p-6 md:p-10">
      {/* Top Bar: Clean 3-zone utility bar */}
      <div className="flex items-center justify-between gap-4">
        <div className="pointer-events-auto flex items-center gap-3 text-xs tracking-wide text-slate-300/90">
          <span className="font-medium text-slate-100">Moonlit Temple Courtyard</span>
          <span aria-hidden="true" className="text-slate-500">
            ·
          </span>
          <span>Best of 3 Rounds</span>
          {totalWins > 0 && (
            <>
              <span aria-hidden="true" className="text-slate-500">
                ·
              </span>
              <span className="font-mono-tabular text-amber-300/95">
                {totalWins} {totalWins === 1 ? 'Victory' : 'Victories'}
                {winStreak > 1 ? ` · ${winStreak} Streak` : ''}
              </span>
            </>
          )}
        </div>

        <div className="pointer-events-auto flex items-center gap-2.5">
          <button
            type="button"
            onClick={() => onOpenSettings('graphics')}
            className="flex h-10 items-center gap-2 rounded-lg border border-white/15 bg-[#0b1020]/88 px-4 text-sm font-medium text-slate-200 transition-colors hover:border-white/30 hover:bg-[#131c36] whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Settings className="h-4 w-4 text-amber-400" />
            Settings
          </button>
          <button
            type="button"
            onClick={() => onOpenSettings('controls')}
            className="flex h-10 items-center gap-2 rounded-lg border border-white/15 bg-[#0b1020]/88 px-4 text-sm font-medium text-slate-200 transition-colors hover:border-white/30 hover:bg-[#131c36] whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Keyboard className="h-4 w-4 text-amber-400" />
            Controls
          </button>
          <button
            type="button"
            onClick={onToggleMute}
            aria-label={muted ? 'Unmute audio' : 'Mute audio'}
            className="flex h-10 w-10 items-center justify-center rounded-lg border border-white/15 bg-[#0b1020]/88 text-slate-200 transition-colors hover:border-white/30 hover:bg-[#131c36] shrink-0 cursor-pointer"
          >
            {muted ? (
              <VolumeX className="h-4 w-4 text-slate-400" />
            ) : (
              <Volume2 className="h-4 w-4 text-amber-400" />
            )}
          </button>
        </div>
      </div>

      {/* Bottom-Anchored Title & Action Dock (keeps center 3D duel arena unobstructed) */}
      <div className="mx-auto flex w-full max-w-4xl flex-col items-center gap-6 pb-2">
        <div className="text-center">
          <div className="flex items-center justify-center gap-3 text-xs font-medium tracking-[0.28em] text-amber-400/95">
            <span className="h-px w-8 bg-amber-400/50" aria-hidden="true" />
            <span>MOONLIT SHINOBI DUEL</span>
            <span className="h-px w-8 bg-amber-400/50" aria-hidden="true" />
          </div>
          <h1
            className="font-display mt-2 text-5xl font-bold tracking-[0.14em] text-slate-50 drop-shadow-[0_6px_28px_rgba(0,0,0,0.88)] md:text-6xl"
            style={{ textWrap: 'balance' }}
          >
            SHADOW STRIKE
          </h1>
          <p className="mx-auto mt-2 max-w-xl text-sm leading-relaxed text-slate-300/95 drop-shadow-[0_2px_10px_rgba(0,0,0,0.85)]">
            Command your shinobi through real-time webcam motion tracking or precision keyboard controls beneath the moonlit temple sakura.
          </p>
        </div>

        {/* Single-Elevation Command Panel */}
        <div className="pointer-events-auto flex w-full max-w-2xl flex-col gap-5 rounded-xl border border-white/15 bg-[#0b1020]/90 p-5 shadow-2xl md:flex-row md:items-center md:justify-between">
          <div className="flex flex-col gap-2">
            <div className="flex items-center gap-2 text-xs font-medium text-slate-400">
              <Shield className="h-3.5 w-3.5 text-amber-400" />
              <span>AI Opponent Difficulty</span>
            </div>
            <div className="flex items-center gap-1 rounded-lg border border-white/10 bg-[#060914] p-1">
              {DIFFICULTIES.map((d) => {
                const active = difficulty === d;
                return (
                  <button
                    key={d}
                    type="button"
                    onClick={() => onSelectDifficulty(d)}
                    className={`rounded-md px-3.5 py-2 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                      active
                        ? 'bg-red-600 text-white shadow-sm'
                        : 'text-slate-300 hover:bg-white/5 hover:text-white'
                    }`}
                  >
                    {DIFFICULTY_PROFILES[d].label}
                  </button>
                );
              })}
            </div>
            <p className="text-xs text-slate-400">{DIFFICULTY_PROFILES[difficulty].subtitle}</p>
          </div>

          <button
            type="button"
            onClick={onStartGame}
            className="flex h-12 items-center justify-center gap-2.5 rounded-lg bg-red-600 px-8 text-sm font-semibold tracking-wide text-white shadow-lg transition-transform hover:bg-red-500 active:scale-[0.98] whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Play className="h-4 w-4 fill-current" />
            Play Match
          </button>
        </div>
      </div>
    </div>
  );
}
