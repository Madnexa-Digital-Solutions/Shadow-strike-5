import { Home, Keyboard, Play, RotateCcw, Settings, Trophy } from 'lucide-react';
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
  onMainMenu: () => void;
}

export function MatchResultModal({ hud, onRematch, onMainMenu }: MatchResultModalProps) {
  const isVictory = hud.matchWinner === 'player';

  return (
    <div className="fixed inset-0 z-30 flex items-center justify-center bg-[#060914]/76 p-4">
      <div className="w-full max-w-lg rounded-xl border border-white/15 bg-[#0b1020]/96 p-7 shadow-2xl">
        <div className="text-center">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full border border-white/15 bg-[#121a30]">
            <Trophy className={`h-6 w-6 ${isVictory ? 'text-amber-400' : 'text-red-400'}`} />
          </div>
          <p className="mt-3 text-xs font-medium tracking-[0.24em] text-slate-400">
            MATCH COMPLETE · {hud.playerRoundsWon} — {hud.aiRoundsWon}
          </p>
          <h2
            className={`font-display mt-1 text-4xl font-extrabold tracking-[0.14em] ${
              isVictory ? 'text-amber-300' : 'text-red-400'
            }`}
          >
            {isVictory ? 'VICTORY' : 'DEFEAT'}
          </h2>
          <p className="mt-2 text-sm text-slate-300">
            {isVictory
              ? 'You outmatched the Crimson Ronin beneath the moonlit sakura.'
              : 'The Crimson Ronin claimed the courtyard. Rise and strike again.'}
          </p>
        </div>

        {/* Clean tabular statistics grid */}
        <div className="mt-6 grid grid-cols-3 gap-3 border-y border-white/10 py-4 text-center">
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

        <div className="mt-6 flex flex-col gap-2.5 sm:flex-row">
          <button
            type="button"
            onClick={onRematch}
            className="flex h-11 flex-1 items-center justify-center gap-2 rounded-lg bg-red-600 px-5 text-sm font-semibold text-white transition-colors hover:bg-red-500 whitespace-nowrap cursor-pointer"
          >
            <RotateCcw className="h-4 w-4" />
            Rematch
          </button>
          <button
            type="button"
            onClick={onMainMenu}
            className="flex h-11 flex-1 items-center justify-center gap-2 rounded-lg border border-white/15 bg-[#121a30] px-5 text-sm font-semibold text-slate-200 transition-colors hover:border-white/30 hover:text-white whitespace-nowrap cursor-pointer"
          >
            <Home className="h-4 w-4" />
            Main Menu
          </button>
        </div>
      </div>
    </div>
  );
}
