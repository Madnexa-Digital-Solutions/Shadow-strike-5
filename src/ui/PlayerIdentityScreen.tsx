import { FormEvent, useEffect, useRef, useState } from 'react';
import { ArrowLeft, ArrowRight, Check, Shuffle, Sparkles } from 'lucide-react';
import {
  pickRandomGamingName,
  SUGGESTED_GAMING_NAMES,
  validateGamingName,
} from '../game/profile';

interface PlayerIdentityScreenProps {
  initialName: string;
  isReturningEdit: boolean;
  onSubmit: (name: string, advanceToControlSelect: boolean) => void;
  onBack: () => void;
}

const FEATURED_SUGGESTIONS = SUGGESTED_GAMING_NAMES.slice(0, 5);

export function PlayerIdentityScreen({
  initialName,
  isReturningEdit,
  onSubmit,
  onBack,
}: PlayerIdentityScreenProps) {
  const [nameInput, setNameInput] = useState(initialName);
  const [touched, setTouched] = useState(false);
  const inputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    inputRef.current?.focus();
    inputRef.current?.select();
  }, []);

  const validation = validateGamingName(nameInput);
  const charCount = Array.from(nameInput.trim()).length;
  const previewName = validation.sanitized || 'YOUR NAME';

  const handleRandomName = () => {
    const next = pickRandomGamingName(nameInput);
    setNameInput(next);
    setTouched(true);
    inputRef.current?.focus();
  };

  const handleFormSubmit = (e: FormEvent) => {
    e.preventDefault();
    setTouched(true);
    if (!validation.valid) return;
    onSubmit(validation.sanitized, !isReturningEdit);
  };

  return (
    <div className="fixed inset-0 z-30 flex items-center justify-center bg-[#060914]/76 p-4 md:p-6">
      <div className="w-full max-w-xl overflow-hidden rounded-xl border border-white/15 bg-[#0b1020]/96 shadow-2xl">
        {/* Top Ornamental Header */}
        <div className="border-b border-white/10 bg-[#080d1b] px-6 py-5 text-center">
          <div className="flex items-center justify-center gap-3 text-[11px] font-semibold tracking-[0.26em] text-amber-400/90">
            <span className="h-px w-8 bg-amber-400/45" aria-hidden="true" />
            <span>WARRIOR IDENTITY</span>
            <span className="h-px w-8 bg-amber-400/45" aria-hidden="true" />
          </div>
          <h2 className="font-display mt-2 text-3xl font-extrabold tracking-[0.16em] text-slate-50 md:text-4xl">
            ENTER THE ARENA
          </h2>
          <p className="mt-1.5 text-sm text-slate-300">
            Every warrior has a name. What shall yours be?
          </p>
        </div>

        <form onSubmit={handleFormSubmit} className="space-y-5 p-6">
          {/* Stylized Warrior Nameplate Preview */}
          <div className="relative overflow-hidden rounded-lg border border-amber-300/25 bg-[#070b17] px-5 py-4">
            <div className="flex items-center justify-between text-[11px] tracking-[0.18em] text-slate-400">
              <span>ARENA CALLSIGN PREVIEW</span>
              <span className="font-mono-tabular text-amber-300/90">
                {validation.valid ? 'READY' : '3–16 CHARS'}
              </span>
            </div>
            <div className="mt-2 flex items-center justify-between gap-3">
              <div className="min-w-0">
                <div
                  className={`font-display truncate text-2xl font-bold tracking-[0.12em] ${
                    validation.sanitized ? 'text-slate-50' : 'text-slate-600'
                  }`}
                >
                  {previewName}
                </div>
                <div className="mt-0.5 text-xs text-slate-400">
                  Challenger of the Moonlit Courtyard
                </div>
              </div>
              <div
                className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border ${
                  validation.valid
                    ? 'border-emerald-400/40 bg-emerald-500/15 text-emerald-300'
                    : 'border-white/10 bg-[#0d1428] text-slate-500'
                }`}
              >
                {validation.valid ? (
                  <Check className="h-4 w-4" />
                ) : (
                  <Sparkles className="h-4 w-4" />
                )}
              </div>
            </div>
            {/* Decorative crimson-gold underline */}
            <div
              className="mt-3 h-0.5 w-full bg-gradient-to-r from-red-600 via-amber-400 to-transparent opacity-80"
              aria-hidden="true"
            />
          </div>

          {/* Gaming Name Input */}
          <div>
            <div className="flex items-center justify-between text-xs">
              <label htmlFor="warrior-gaming-name" className="font-semibold text-slate-200">
                Gaming Name
              </label>
              <span
                className={`font-mono-tabular ${
                  charCount > 16
                    ? 'text-red-400'
                    : charCount >= 3
                      ? 'text-emerald-300'
                      : 'text-slate-400'
                }`}
              >
                {charCount} / 16
              </span>
            </div>

            <div className="mt-2 flex gap-2">
              <input
                ref={inputRef}
                id="warrior-gaming-name"
                type="text"
                value={nameInput}
                maxLength={24}
                autoComplete="off"
                spellCheck={false}
                placeholder="e.g. ShadowWolf"
                onChange={(e) => {
                  setNameInput(e.target.value);
                  setTouched(true);
                }}
                className={`h-12 flex-1 rounded-lg border bg-[#060914] px-4 text-base font-medium text-slate-50 placeholder-slate-500 outline-none transition-colors ${
                  touched && !validation.valid
                    ? 'border-red-500/70 focus:border-red-400'
                    : validation.valid
                      ? 'border-amber-400/45 focus:border-amber-300'
                      : 'border-white/15 focus:border-amber-400/60'
                }`}
              />
              <button
                type="button"
                onClick={handleRandomName}
                title="Suggest a random warrior name"
                className="flex h-12 items-center gap-2 rounded-lg border border-white/15 bg-[#121a30] px-4 text-xs font-semibold text-slate-200 transition-colors hover:border-amber-400/45 hover:text-white whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Shuffle className="h-4 w-4 text-amber-400" />
                Random
              </button>
            </div>

            {touched && !validation.valid ? (
              <p className="mt-2 text-xs text-red-400" role="alert">
                {validation.error}
              </p>
            ) : (
              <p className="mt-2 text-xs text-slate-400">
                3 to 16 characters. Letters, numbers, spaces, hyphens, and underscores supported.
              </p>
            )}
          </div>

          {/* Quick Warrior Name Suggestions */}
          <div>
            <div className="text-[11px] font-medium tracking-wider text-slate-400">
              SUGGESTED NAMES
            </div>
            <div className="mt-2 flex flex-wrap gap-2">
              {FEATURED_SUGGESTIONS.map((suggestion) => {
                const selected = nameInput.trim().toLowerCase() === suggestion.toLowerCase();
                return (
                  <button
                    key={suggestion}
                    type="button"
                    onClick={() => {
                      setNameInput(suggestion);
                      setTouched(true);
                    }}
                    className={`rounded-md border px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap cursor-pointer ${
                      selected
                        ? 'border-amber-400/60 bg-amber-500/15 text-amber-200'
                        : 'border-white/12 bg-[#0d1428] text-slate-300 hover:border-white/30 hover:text-white'
                    }`}
                  >
                    {suggestion}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Action Footer */}
          <div className="flex flex-col-reverse gap-2.5 border-t border-white/10 pt-4 sm:flex-row sm:items-center sm:justify-between">
            <button
              type="button"
              onClick={onBack}
              className="flex h-11 items-center justify-center gap-2 rounded-lg border border-white/15 bg-[#121a30] px-4 text-sm font-medium text-slate-300 transition-colors hover:border-white/30 hover:text-white whitespace-nowrap cursor-pointer"
            >
              <ArrowLeft className="h-4 w-4" />
              Back
            </button>

            <button
              type="submit"
              disabled={!validation.valid}
              className="flex h-11 items-center justify-center gap-2 rounded-lg bg-red-600 px-7 text-sm font-semibold tracking-wide text-white shadow-lg transition-colors hover:bg-red-500 disabled:cursor-not-allowed disabled:bg-slate-700 disabled:text-slate-400 whitespace-nowrap cursor-pointer"
            >
              <span>{isReturningEdit ? 'SAVE NAME' : 'CONTINUE'}</span>
              <ArrowRight className="h-4 w-4" />
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
