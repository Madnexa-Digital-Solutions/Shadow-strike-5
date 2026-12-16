import { PointerEvent, useRef } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  RotateCcw,
  RotateCw,
  Shield,
  Sparkles,
  Swords,
  Wind,
  Zap,
} from 'lucide-react';
import { WARRIOR_LIST, WARRIORS_BY_ID } from '../game/characters';
import { ControlMode, WarriorId } from '../game/types';

interface CharacterSelectScreenProps {
  playerName: string;
  controlMode: ControlMode;
  selectedWarriorId: WarriorId;
  onSelectWarrior: (id: WarriorId) => void;
  onRotatePreview: (deltaYaw: number) => void;
  onResetPreview: () => void;
  onContinueToTraining: () => void;
  onBack: () => void;
}

export function CharacterSelectScreen({
  playerName,
  controlMode,
  selectedWarriorId,
  onSelectWarrior,
  onRotatePreview,
  onResetPreview,
  onContinueToTraining,
  onBack,
}: CharacterSelectScreenProps) {
  const dragActiveRef = useRef(false);
  const lastXRef = useRef(0);
  const warrior = WARRIORS_BY_ID[selectedWarriorId];

  const handlePointerDown = (e: PointerEvent<HTMLDivElement>) => {
    dragActiveRef.current = true;
    lastXRef.current = e.clientX;
    e.currentTarget.setPointerCapture(e.pointerId);
  };

  const handlePointerMove = (e: PointerEvent<HTMLDivElement>) => {
    if (!dragActiveRef.current) return;
    const dx = e.clientX - lastXRef.current;
    lastXRef.current = e.clientX;
    onRotatePreview(dx * 0.012);
  };

  const handlePointerUp = (e: PointerEvent<HTMLDivElement>) => {
    dragActiveRef.current = false;
    if (e.currentTarget.hasPointerCapture(e.pointerId)) {
      e.currentTarget.releasePointerCapture(e.pointerId);
    }
  };

  return (
    <div className="pointer-events-none fixed inset-0 z-20 flex flex-col justify-between p-4 md:p-6">
      {/* Interactive Drag-to-Rotate Stage Layer behind UI docks */}
      <div
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerCancel={handlePointerUp}
        title="Drag horizontally to rotate 3D warrior"
        className="pointer-events-auto fixed inset-0 z-0 cursor-grab active:cursor-grabbing"
      />

      {/* Top Navigation Bar */}
      <div className="relative z-10 flex flex-wrap items-center justify-between gap-3">
        <div className="pointer-events-auto rounded-lg border border-white/12 bg-[#0b1020]/90 px-4 py-2.5 shadow-lg">
          <div className="flex items-center gap-2 text-xs text-slate-400">
            <span className="font-semibold text-amber-300">{playerName || 'Warrior'}</span>
            <span aria-hidden="true" className="text-slate-600">
              ·
            </span>
            <span>{controlMode === 'webcam' ? 'Webcam Control' : 'Keyboard Control'}</span>
            <span aria-hidden="true" className="text-slate-600">
              ·
            </span>
            <span className="text-slate-200">Step 2: Choose Warrior</span>
          </div>
          <h2 className="font-display mt-0.5 text-xl font-bold tracking-[0.14em] text-slate-50 md:text-2xl">
            SELECT YOUR WARRIOR
          </h2>
        </div>

        <div className="pointer-events-auto flex items-center gap-2">
          {/* 3D Showcase Rotation Controls */}
          <div className="flex items-center gap-1 rounded-lg border border-white/12 bg-[#0b1020]/90 p-1">
            <button
              type="button"
              onClick={() => onRotatePreview(-0.55)}
              aria-label="Rotate warrior left"
              className="flex h-8 w-8 items-center justify-center rounded-md text-slate-300 transition-colors hover:bg-white/10 hover:text-white cursor-pointer"
            >
              <RotateCcw className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={onResetPreview}
              className="px-2 text-[11px] font-medium text-slate-300 transition-colors hover:text-white whitespace-nowrap cursor-pointer"
            >
              Drag to Spin
            </button>
            <button
              type="button"
              onClick={() => onRotatePreview(0.55)}
              aria-label="Rotate warrior right"
              className="flex h-8 w-8 items-center justify-center rounded-md text-slate-300 transition-colors hover:bg-white/10 hover:text-white cursor-pointer"
            >
              <RotateCw className="h-4 w-4" />
            </button>
          </div>

          <button
            type="button"
            onClick={onBack}
            className="flex h-10 items-center gap-2 rounded-lg border border-white/15 bg-[#0b1020]/90 px-4 text-xs font-semibold text-slate-200 transition-colors hover:border-white/35 hover:text-white whitespace-nowrap cursor-pointer"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Controls
          </button>
        </div>
      </div>

      {/* Middle Row: Open 3D Center Stage + Right-Docked Warrior Dossier */}
      <div className="relative z-10 my-auto flex w-full items-center justify-end py-3">
        <div className="pointer-events-auto w-full max-w-[330px] rounded-xl border border-white/15 bg-[#0b1020]/92 p-5 shadow-2xl">
          <div className="flex items-start justify-between gap-2">
            <div>
              <div className="flex items-center gap-2 text-[11px] font-semibold tracking-[0.18em] text-amber-300">
                <span
                  className="inline-block h-2.5 w-2.5 rounded-xs"
                  style={{ backgroundColor: warrior.palette.uiAccentHex }}
                />
                <span>{warrior.role.toUpperCase()}</span>
              </div>
              <h3 className="font-display mt-1 text-2xl font-bold tracking-[0.1em] text-slate-50">
                {warrior.name}
              </h3>
              <div className="text-xs text-slate-400">{warrior.styleSummary}</div>
            </div>
            <CheckCircle2
              className="mt-1 h-5 w-5 shrink-0 text-emerald-400"
              aria-label="Selection confirmed"
            />
          </div>

          <p className="mt-3 text-xs leading-relaxed text-slate-300">{warrior.description}</p>

          <div className="mt-2.5 flex items-center gap-1.5 text-[11px] text-amber-200/90">
            <Sparkles className="h-3.5 w-3.5 shrink-0 text-amber-400" />
            <span>{warrior.personality}</span>
          </div>

          {/* Attribute Bars */}
          <div className="mt-4 space-y-2.5 border-t border-white/10 pt-3.5">
            <AttributeBar
              icon={Swords}
              label="Attack"
              value={warrior.attributes.attack}
              barColor="#ef4444"
            />
            <AttributeBar
              icon={Zap}
              label="Speed"
              value={warrior.attributes.speed}
              barColor="#38bdf8"
            />
            <AttributeBar
              icon={Shield}
              label="Defence"
              value={warrior.attributes.defence}
              barColor="#eab308"
            />
            <AttributeBar
              icon={Wind}
              label="Agility"
              value={warrior.attributes.agility}
              barColor="#34d399"
            />
          </div>

          <div className="mt-3.5 flex items-center justify-between border-t border-white/10 pt-2.5 text-[11px]">
            <span className="font-medium text-emerald-300">Selection Confirmed</span>
            <span className="text-slate-400">{playerName || 'Warrior'}</span>
          </div>
        </div>
      </div>

      {/* Bottom Dock: 4-Warrior Roster Strip + Continue CTA */}
      <div className="relative z-10 mx-auto flex w-full max-w-6xl flex-col gap-3 lg:flex-row lg:items-end lg:justify-between">
        <div className="pointer-events-auto grid flex-1 grid-cols-2 gap-2.5 sm:grid-cols-4">
          {WARRIOR_LIST.map((item) => {
            const active = item.id === selectedWarriorId;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onSelectWarrior(item.id)}
                aria-pressed={active}
                className={`group relative overflow-hidden rounded-xl border p-3.5 text-left transition-all cursor-pointer ${
                  active
                    ? 'border-amber-400 bg-[#141c34]/95 shadow-[0_0_24px_rgba(251,191,36,0.2)]'
                    : 'border-white/14 bg-[#0b1020]/90 hover:border-white/35 hover:bg-[#111930]/95'
                }`}
              >
                {/* Top Accent Strip */}
                <div
                  className="mb-2.5 h-1 w-full rounded-full"
                  style={{
                    background: `linear-gradient(90deg, ${item.palette.uiAccentHex}, ${item.palette.uiSecondaryHex})`,
                    opacity: active ? 1 : 0.55,
                  }}
                />
                <div className="flex items-center justify-between gap-2">
                  <span className="font-display text-sm font-bold tracking-[0.08em] text-slate-50 truncate">
                    {item.name}
                  </span>
                  {active && <CheckCircle2 className="h-4 w-4 shrink-0 text-amber-400" />}
                </div>
                <div className="mt-0.5 text-[11px] font-medium text-slate-300">{item.role}</div>
                <div className="mt-1 text-[10px] text-slate-400 truncate">{item.styleSummary}</div>
              </button>
            );
          })}
        </div>

        <button
          type="button"
          onClick={onContinueToTraining}
          className="pointer-events-auto flex h-14 items-center justify-center gap-2.5 rounded-xl bg-red-600 px-7 text-sm font-semibold tracking-wider text-white shadow-xl transition-transform hover:bg-red-500 active:scale-[0.98] whitespace-nowrap shrink-0 cursor-pointer"
        >
          <span>ENTER TRAINING ARENA</span>
          <ArrowRight className="h-4 w-4" />
        </button>
      </div>
    </div>
  );
}

interface AttributeBarProps {
  icon: typeof Swords;
  label: string;
  value: number;
  barColor: string;
}

function AttributeBar({ icon: Icon, label, value, barColor }: AttributeBarProps) {
  return (
    <div className="space-y-1">
      <div className="flex items-center justify-between text-xs">
        <span className="flex items-center gap-1.5 font-medium text-slate-200">
          <Icon className="h-3.5 w-3.5 text-slate-400" />
          {label}
        </span>
        <span className="font-mono-tabular font-semibold text-slate-100">{value}</span>
      </div>
      <div className="h-1.5 w-full overflow-hidden rounded-full bg-white/10">
        <div
          className="h-full rounded-full transition-[width] duration-300 ease-out"
          style={{ width: `${value}%`, backgroundColor: barColor }}
        />
      </div>
    </div>
  );
}
