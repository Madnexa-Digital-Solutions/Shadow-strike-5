import {
  Dumbbell,
  Home,
  Keyboard,
  Play,
  RotateCcw,
  Settings,
  ShieldAlert,
  Trophy,
  Users,
} from 'lucide-react';
import { WARRIORS_BY_ID } from '../game/characters';
import { VICTORY_HEADLINES, VICTORY_SUBTITLES } from '../game/profile';
import { HudSnapshot, SettingsTab } from '../game/types';

interface PauseModalProps {
  onResume: () => void;
  onRestart: () => void;
  onOpenSettings: (tab: SettingsTab) => void;
  onMainMenu: () => void;
}

export function PauseModal({
  onResume,
  onRestart,
  onOpenSettings,
  onMainMenu,
}: PauseModalProps) {
  return (
    <div className="fixed inset-0 z-30 flex items-center justify-center bg-[#060914]/78 p-4">
      <div className="w-full max-w-sm rounded-xl border border-white/15 bg-[#0b1020] p-6 shadow-2xl">
        <div className="text-center">
          <div className="flex items-center justify-center gap-2 text-[10px] font-semibold tracking-[0.26em] text-amber-400/85">
            <span className="h-px w-5 bg-amber-400/45" aria-hidden="true" />
            <span>SHADOW STRIKE</span>
            <span className="h-px w-5 bg-amber-400/45" aria-hidden="true" />
          </div>
          <h2 className="font-display mt-1.5 text-2xl font-bold tracking-[0.16em] text-slate-50">
            MATCH PAUSED
          </h2>
          <p className="mt-1 text-xs text-slate-400">
            Press Esc or P at any time to resume combat
          </p>
        </div>

        <div className="mt-6 flex flex-col gap-2.5">
          <button
            type="button"
            onClick={onResume}
            className="flex h-11 w-full items-center justify-center gap-2 rounded-lg bg-red-600 px-5 text-sm font-semibold text-white transition-colors hover:bg-red-500 cursor-pointer"
          >
            <Play className="h-4 w-4 fill-current" />
            Resume Duel
          </button>
          <button
            type="button"
            onClick={() => onOpenSettings('graphics')}
            className="flex h-10 w-full items-center justify-center gap-2 rounded-lg border border-white/15 bg-[#121a30] px-4 text-sm font-medium text-slate-200 transition-colors hover:border-white/30 hover:text-white cursor-pointer"
          >
            <Settings className="h-4 w-4 text-amber-400" />
            Settings
          </button>
          <button
            type="button"
            onClick={() => onOpenSettings('controls')}
            className="flex h-10 w-full items-center justify-center gap-2 rounded-lg border border-white/15 bg-[#121a30] px-4 text-sm font-medium text-slate-200 transition-colors hover:border-white/30 hover:text-white cursor-pointer"
          >
            <Keyboard className="h-4 w-4 text-amber-400" />
            Controls Guide
          </button>
          <button
            type="button"
            onClick={onRestart}
            className="flex h-10 w-full items-center justify-center gap-2 rounded-lg border border-white/15 bg-[#121a30] px-4 text-sm font-medium text-slate-200 transition-colors hover:border-white/30 hover:text-white cursor-pointer"
          >
            <RotateCcw className="h-4 w-4" />
            Restart Match
          </button>
          <button
            type="button"
            onClick={onMainMenu}
            className="flex h-10 w-full items-center justify-center gap-2 rounded-lg border border-white/10 bg-transparent px-4 text-sm font-medium text-slate-400 transition-colors hover:border-white/25 hover:text-slate-100 cursor-pointer"
          >
            <Home className="h-4 w-4" />
            Main Menu
          </button>
        </div>
      </div>
    </div>
  );
}

interface MatchResultModalProps {
  hud: HudSnapshot;
  onRematch: () => void;
  onChangeWarrior: () => void;
  onReturnToTraining: () => void;
  onMainMenu: () => void;
}

function formatDuration(totalSeconds: number): string {
  const sec = Math.max(1, Math.round(totalSeconds));
  const m = Math.floor(sec / 60);
  const s = sec % 60;
  return `${m}:${String(s).padStart(2, '0')}`;
}

export function MatchResultModal({
  hud,
  onRematch,
  onChangeWarrior,
  onReturnToTraining,
  onMainMenu,
}: MatchResultModalProps) {
  const isVictory = hud.matchWinner === 'player';
  const playerWarrior = WARRIORS_BY_ID[hud.playerWarriorId];
  const aiWarrior = WARRIORS_BY_ID[hud.aiWarriorId];
  const displayName = hud.playerName || 'Warrior';

  const victoryHeadline = VICTORY_HEADLINES[hud.victoryMessageIndex % VICTORY_HEADLINES.length](
    displayName
  );
  const victorySubtitle = VICTORY_SUBTITLES[hud.victoryMessageIndex % VICTORY_SUBTITLES.length];

  return (
    <div className="fixed inset-0 z-30 flex items-center justify-center bg-[#060914]/78 p-4">
      <div
        className={`w-full max-w-xl rounded-2xl border bg-[#0b1020]/96 p-7 shadow-2xl ${
          isVictory ? 'border-amber-400/35' : 'border-red-500/30'
        }`}
      >
        {/* Top Outcome Hero */}
        <div className="text-center">
          <div
            className={`mx-auto flex h-14 w-14 items-center justify-center rounded-full border ${
              isVictory
                ? 'border-amber-400/50 bg-amber-500/15 text-amber-300'
                : 'border-red-500/40 bg-red-950/40 text-red-400'
            }`}
          >
            {isVictory ? <Trophy className="h-7 w-7" /> : <ShieldAlert className="h-7 w-7" />}
          </div>

          <p className="mt-3 text-xs font-semibold tracking-[0.24em] text-slate-400">
            FINAL SCORE · {hud.playerRoundsWon} — {hud.aiRoundsWon} · DURATION{' '}
            {formatDuration(hud.stats.matchDurationSec)}
          </p>

          <h2
            className={`font-display mt-1.5 text-4xl font-extrabold tracking-[0.16em] md:text-5xl ${
              isVictory ? 'text-amber-300' : 'text-red-400'
            }`}
          >
            {isVictory ? 'VICTORY!' : 'DEFEAT'}
          </h2>

          <p className="font-display mt-2 text-base font-bold tracking-[0.1em] text-slate-50 md:text-lg">
            {isVictory
              ? victoryHeadline
              : `YOUR JOURNEY IS NOT OVER, ${displayName.toUpperCase()}.`}
          </p>

          <p className="mt-1.5 text-sm text-slate-300">
            {isVictory ? victorySubtitle : 'Rise again. Every warrior learns from defeat.'}
          </p>
        </div>

        {/* Personalized Matchup Summary Row */}
        <div className="mt-5 flex flex-wrap items-center justify-center gap-x-3 gap-y-1 rounded-lg border border-white/10 bg-[#070b17] px-4 py-2.5 text-xs text-slate-300">
          <span>
            Player: <strong className="text-slate-50">{displayName}</strong>
          </span>
          <span aria-hidden="true" className="text-slate-600">
            ·
          </span>
          <span>
            Warrior: <strong className="text-amber-300">{playerWarrior.name}</strong>
          </span>
          <span aria-hidden="true" className="text-slate-600">
            ·
          </span>
          <span>
            {isVictory ? 'Defeated:' : 'Opponent:'}{' '}
            <strong className="text-slate-100">{aiWarrior.name}</strong>
          </span>
        </div>

        {/* Clean Tabular Match Statistics Grid */}
        <div className="mt-5 grid grid-cols-3 gap-3 border-y border-white/10 py-4 text-center">
          <div>
            <div className="font-mono-tabular text-2xl font-bold text-slate-50">
              {hud.stats.strikesLanded}
            </div>
            <div className="mt-0.5 text-xs text-slate-400">Strikes Landed</div>
          </div>
          <div>
            <div className="font-mono-tabular text-2xl font-bold text-amber-300">
              {hud.stats.maxCombo}
            </div>
            <div className="mt-0.5 text-xs text-slate-400">Best Combo</div>
          </div>
          <div>
            <div className="font-mono-tabular text-2xl font-bold text-slate-50">
              {hud.stats.finishersLanded}
            </div>
            <div className="mt-0.5 text-xs text-slate-400">Finishers</div>
          </div>
          <div>
            <div className="font-mono-tabular text-xl font-bold text-slate-100">
              {hud.stats.blocksPerformed}
            </div>
            <div className="mt-0.5 text-xs text-slate-400">Blocks</div>
          </div>
          <div>
            <div className="font-mono-tabular text-xl font-bold text-sky-300">
              {hud.stats.dodgesPerformed}
            </div>
            <div className="mt-0.5 text-xs text-slate-400">Dodges</div>
          </div>
          <div>
            <div className="font-mono-tabular text-xl font-bold text-slate-100">
              {hud.stats.damageDealt}
            </div>
            <div className="mt-0.5 text-xs text-slate-400">Damage Dealt</div>
          </div>
        </div>

        {/* Outcome Action Buttons */}
        <div className="mt-6 flex flex-col gap-2.5">
          <div className="flex flex-col gap-2.5 sm:flex-row">
            <button
              type="button"
              onClick={onRematch}
              className="flex h-11 flex-1 items-center justify-center gap-2 rounded-lg bg-red-600 px-5 text-sm font-semibold tracking-wide text-white transition-colors hover:bg-red-500 whitespace-nowrap cursor-pointer"
            >
              <RotateCcw className="h-4 w-4" />
              {isVictory ? 'REMATCH' : 'TRY AGAIN'}
            </button>
            <button
              type="button"
              onClick={onChangeWarrior}
              className="flex h-11 flex-1 items-center justify-center gap-2 rounded-lg border border-white/15 bg-[#121a30] px-5 text-sm font-semibold text-slate-100 transition-colors hover:border-amber-400/50 hover:text-white whitespace-nowrap cursor-pointer"
            >
              <Users className="h-4 w-4 text-amber-400" />
              CHANGE WARRIOR
            </button>
          </div>

          <div className="flex flex-col gap-2.5 sm:flex-row">
            {!isVictory && (
              <button
                type="button"
                onClick={onReturnToTraining}
                className="flex h-10 flex-1 items-center justify-center gap-2 rounded-lg border border-amber-400/35 bg-amber-500/12 px-4 text-xs font-semibold tracking-wide text-amber-200 transition-colors hover:bg-amber-500/20 whitespace-nowrap cursor-pointer"
              >
                <Dumbbell className="h-3.5 w-3.5" />
                RETURN TO TRAINING
              </button>
            )}
            <button
              type="button"
              onClick={onMainMenu}
              className="flex h-10 flex-1 items-center justify-center gap-2 rounded-lg border border-white/12 bg-transparent px-4 text-xs font-semibold tracking-wide text-slate-300 transition-colors hover:border-white/30 hover:text-white whitespace-nowrap cursor-pointer"
            >
              <Home className="h-3.5 w-3.5" />
              MAIN MENU
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
