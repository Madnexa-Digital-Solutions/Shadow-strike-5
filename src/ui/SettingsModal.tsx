import { useState } from 'react';
import {
  Camera,
  Check,
  Keyboard,
  Monitor,
  RefreshCw,
  RotateCcw,
  Shuffle,
  Trash2,
  User,
  Volume2,
  X,
} from 'lucide-react';
import { WARRIORS_BY_ID } from '../game/characters';
import { pickRandomGamingName, PlayerProfile, validateGamingName } from '../game/profile';
import {
  AllSettings,
  DetectedGpuProfile,
  FramePacingMode,
  GraphicsPreset,
  ParticleDensity,
  ShadowQuality,
} from '../game/settings';
import { SettingsTab } from '../game/types';

interface SettingsModalProps {
  activeTab: SettingsTab;
  profile: PlayerProfile;
  settings: AllSettings;
  gpuProfile: DetectedGpuProfile;
  cameraActive: boolean;
  onChangeTab: (tab: SettingsTab) => void;
  onUpdatePlayerName: (name: string) => boolean;
  onResetProfile: () => void;
  onUpdateSettings: (next: AllSettings) => void;
  onApplyPreset: (preset: GraphicsPreset) => void;
  onResetDefaults: () => void;
  onRecalibrate: () => void;
  onClose: () => void;
}

const TABS: { id: SettingsTab; label: string; icon: typeof Monitor }[] = [
  { id: 'profile', label: 'Profile', icon: User },
  { id: 'graphics', label: 'Graphics', icon: Monitor },
  { id: 'gameplay', label: 'Gameplay & Camera', icon: Camera },
  { id: 'audio', label: 'Audio', icon: Volume2 },
  { id: 'controls', label: 'Controls', icon: Keyboard },
];

const PRESETS: { id: GraphicsPreset; label: string }[] = [
  { id: 'auto', label: 'Auto' },
  { id: 'low', label: 'Low' },
  { id: 'medium', label: 'Medium' },
  { id: 'high', label: 'High' },
];

const SHADOW_LEVELS: { id: ShadowQuality; label: string }[] = [
  { id: 'off', label: 'Off' },
  { id: 'low', label: 'Low' },
  { id: 'medium', label: 'Medium' },
  { id: 'high', label: 'High' },
];

const PARTICLE_LEVELS: { id: ParticleDensity; label: string }[] = [
  { id: 'low', label: 'Low' },
  { id: 'medium', label: 'Medium' },
  { id: 'high', label: 'High' },
];

const PACING_MODES: { id: FramePacingMode; label: string }[] = [
  { id: 'vsync', label: 'V-Sync (60+ FPS)' },
  { id: 'cap30', label: '30 FPS Saver' },
];

export function SettingsModal({
  activeTab,
  profile,
  settings,
  gpuProfile,
  cameraActive,
  onChangeTab,
  onUpdatePlayerName,
  onResetProfile,
  onUpdateSettings,
  onApplyPreset,
  onResetDefaults,
  onRecalibrate,
  onClose,
}: SettingsModalProps) {
  const [nameDraft, setNameDraft] = useState(profile.gamingName);
  const [nameSaved, setNameSaved] = useState(false);
  const [confirmResetProfile, setConfirmResetProfile] = useState(false);

  const g = settings.graphics;
  const gp = settings.gameplay;
  const a = settings.audio;
  const nameValidation = validateGamingName(nameDraft);
  const selectedWarrior = WARRIORS_BY_ID[profile.selectedCharacter];

  const setGraphics = (patch: Partial<AllSettings['graphics']>) => {
    onUpdateSettings({
      ...settings,
      graphics: { ...g, ...patch },
    });
  };

  const setGameplay = (patch: Partial<AllSettings['gameplay']>) => {
    onUpdateSettings({
      ...settings,
      gameplay: { ...gp, ...patch },
    });
  };

  const setAudio = (patch: Partial<AllSettings['audio']>) => {
    onUpdateSettings({
      ...settings,
      audio: { ...a, ...patch },
    });
  };

  const handleSaveName = () => {
    if (!nameValidation.valid) return;
    const ok = onUpdatePlayerName(nameValidation.sanitized);
    if (ok) {
      setNameDraft(nameValidation.sanitized);
      setNameSaved(true);
    }
  };

  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center bg-[#050812]/82 p-4 md:p-6">
      <div className="flex max-h-[90vh] w-full max-w-3xl flex-col overflow-hidden rounded-xl border border-white/15 bg-[#0b1020] shadow-2xl">
        {/* Header */}
        <div className="flex items-center justify-between gap-4 border-b border-white/10 px-6 py-4">
          <div>
            <h2 className="font-display text-xl font-bold tracking-[0.14em] text-slate-50">
              SETTINGS
            </h2>
            <p className="mt-0.5 text-xs text-slate-400">
              Changes apply immediately and save automatically to this browser.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close settings"
            className="flex h-9 w-9 items-center justify-center rounded-lg border border-white/15 bg-[#121a30] text-slate-300 transition-colors hover:border-white/30 hover:text-white cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Navigation Tabs */}
        <div className="flex items-center gap-1.5 overflow-x-auto border-b border-white/10 bg-[#080c19] px-6 py-2.5">
          {TABS.map(({ id, label, icon: Icon }) => {
            const active = activeTab === id;
            return (
              <button
                key={id}
                type="button"
                onClick={() => onChangeTab(id)}
                className={`flex h-9 items-center gap-2 rounded-md px-3.5 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  active
                    ? 'bg-red-600 text-white'
                    : 'text-slate-300 hover:bg-white/5 hover:text-white'
                }`}
              >
                <Icon className="h-3.5 w-3.5" />
                {label}
              </button>
            );
          })}
        </div>

        {/* Tab Body */}
        <div className="flex-1 overflow-y-auto px-6 py-5">
          {activeTab === 'profile' && (
            <div className="space-y-5">
              {/* Edit Player Name */}
              <div className="rounded-lg border border-white/10 bg-[#070b17] p-4">
                <div className="flex items-center justify-between text-sm">
                  <label htmlFor="settings-player-name" className="font-semibold text-slate-100">
                    Edit Player Name
                  </label>
                  <span className="font-mono-tabular text-xs text-slate-400">
                    {Array.from(nameDraft.trim()).length} / 16
                  </span>
                </div>
                <p className="mt-1 text-xs text-slate-400">
                  Displayed on your profile, pre-fight matchup intro, combat HUD, and victory screen.
                </p>

                <div className="mt-3 flex flex-wrap gap-2">
                  <input
                    id="settings-player-name"
                    type="text"
                    value={nameDraft}
                    maxLength={24}
                    autoComplete="off"
                    spellCheck={false}
                    placeholder="Enter warrior name"
                    onChange={(e) => {
                      setNameDraft(e.target.value);
                      setNameSaved(false);
                    }}
                    className="h-10 min-w-[200px] flex-1 rounded-lg border border-white/15 bg-[#060914] px-3.5 text-sm text-slate-50 placeholder-slate-500 outline-none focus:border-amber-400/60"
                  />
                  <button
                    type="button"
                    onClick={() => {
                      setNameDraft(pickRandomGamingName(nameDraft));
                      setNameSaved(false);
                    }}
                    className="flex h-10 items-center gap-1.5 rounded-lg border border-white/15 bg-[#121a30] px-3 text-xs font-medium text-slate-200 transition-colors hover:border-amber-400/45 hover:text-white whitespace-nowrap cursor-pointer"
                  >
                    <Shuffle className="h-3.5 w-3.5 text-amber-400" />
                    Random
                  </button>
                  <button
                    type="button"
                    disabled={!nameValidation.valid}
                    onClick={handleSaveName}
                    className="flex h-10 items-center gap-1.5 rounded-lg bg-red-600 px-4 text-xs font-semibold text-white transition-colors hover:bg-red-500 disabled:cursor-not-allowed disabled:bg-slate-700 disabled:text-slate-400 whitespace-nowrap cursor-pointer"
                  >
                    <Check className="h-3.5 w-3.5" />
                    Save Name
                  </button>
                </div>

                {!nameValidation.valid && nameDraft.length > 0 && (
                  <p className="mt-2 text-xs text-red-400">{nameValidation.error}</p>
                )}
                {nameSaved && (
                  <p className="mt-2 text-xs text-emerald-300">
                    Warrior name saved as {profile.gamingName}.
                  </p>
                )}
              </div>

              {/* Saved Warrior & Control Preferences */}
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div className="rounded-lg border border-white/10 bg-[#070b17] p-4">
                  <div className="text-[11px] font-medium tracking-wider text-slate-400">
                    SELECTED WARRIOR
                  </div>
                  <div className="font-display mt-1 text-base font-bold tracking-[0.08em] text-slate-100">
                    {selectedWarrior.name}
                  </div>
                  <div className="mt-0.5 text-xs text-amber-300/90">
                    {selectedWarrior.role} · {selectedWarrior.styleSummary}
                  </div>
                </div>
                <div className="rounded-lg border border-white/10 bg-[#070b17] p-4">
                  <div className="text-[11px] font-medium tracking-wider text-slate-400">
                    PREFERRED CONTROL METHOD
                  </div>
                  <div className="mt-1 text-base font-semibold text-slate-100">
                    {profile.preferredControlMode === 'webcam'
                      ? 'Webcam Motion Tracking'
                      : profile.preferredControlMode === 'keyboard'
                        ? 'Classic Keyboard Combat'
                        : 'Not Selected Yet'}
                  </div>
                  <div className="mt-0.5 text-xs text-slate-400">
                    You can switch control modes anytime before a match.
                  </div>
                </div>
              </div>

              {/* Reset Profile with Inline Confirmation */}
              <div className="flex flex-wrap items-center justify-between gap-3 border-t border-white/8 pt-4">
                <div>
                  <div className="text-sm font-medium text-slate-100">Reset Player Profile</div>
                  <div className="text-xs text-slate-400">
                    Clears your saved gaming name, selected warrior, control preference, and win record.
                  </div>
                </div>
                {!confirmResetProfile ? (
                  <button
                    type="button"
                    onClick={() => setConfirmResetProfile(true)}
                    className="flex h-9 items-center gap-1.5 rounded-lg border border-red-500/35 bg-red-950/30 px-3.5 text-xs font-semibold text-red-200 transition-colors hover:bg-red-950/55 whitespace-nowrap cursor-pointer"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                    Reset Profile
                  </button>
                ) : (
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setConfirmResetProfile(false)}
                      className="h-9 rounded-lg border border-white/15 bg-[#121a30] px-3 text-xs font-medium text-slate-300 hover:text-white cursor-pointer"
                    >
                      Cancel
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setConfirmResetProfile(false);
                        onResetProfile();
                        onClose();
                      }}
                      className="h-9 rounded-lg bg-red-600 px-3.5 text-xs font-semibold text-white hover:bg-red-500 cursor-pointer"
                    >
                      Confirm Reset
                    </button>
                  </div>
                )}
              </div>
            </div>
          )}

          {activeTab === 'graphics' && (
            <div className="space-y-5">
              {/* Detected hardware summary */}
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-white/10 bg-[#070b17] px-4 py-2.5 text-xs">
                <span className="text-slate-400">
                  Detected Renderer:{' '}
                  <strong className="font-medium text-slate-200">{gpuProfile.gpuName}</strong>
                </span>
                <span className="font-mono-tabular text-amber-300">
                  Auto Tier: {gpuProfile.recommendedTier.toUpperCase()}
                </span>
              </div>

              {/* Quality Preset */}
              <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                <div>
                  <div className="text-sm font-semibold text-slate-100">Graphics Quality</div>
                  <div className="text-xs text-slate-400">
                    Balanced preset recommended for RTX 3050 4GB laptops.
                  </div>
                </div>
                <div className="flex items-center gap-1 rounded-lg border border-white/10 bg-[#060914] p-1">
                  {PRESETS.map((p) => (
                    <button
                      key={p.id}
                      type="button"
                      onClick={() => onApplyPreset(p.id)}
                      className={`rounded-md px-3 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                        g.preset === p.id
                          ? 'bg-red-600 text-white'
                          : 'text-slate-300 hover:bg-white/5 hover:text-white'
                      }`}
                    >
                      {p.label}
                    </button>
                  ))}
                </div>
              </div>

              {/* Resolution Scale */}
              <div className="space-y-2 border-t border-white/8 pt-4">
                <div className="flex items-center justify-between text-sm">
                  <label htmlFor="res-scale" className="font-medium text-slate-100">
                    Resolution Scale
                  </label>
                  <span className="font-mono-tabular text-xs font-semibold text-amber-300">
                    {Math.round(g.resolutionScale * 100)}%
                  </span>
                </div>
                <input
                  id="res-scale"
                  type="range"
                  min={0.65}
                  max={1.0}
                  step={0.05}
                  value={g.resolutionScale}
                  onChange={(e) => setGraphics({ resolutionScale: Number(e.target.value) })}
                  className="h-1.5 w-full cursor-pointer accent-red-500"
                />
              </div>

              {/* Shadow Quality */}
              <div className="flex flex-col gap-2 border-t border-white/8 pt-4 sm:flex-row sm:items-center sm:justify-between">
                <div>
                  <div className="text-sm font-medium text-slate-100">Shadow Quality</div>
                  <div className="text-xs text-slate-400">
                    {gpuProfile.isSoftwareGl
                      ? 'Disabled automatically on Software WebGL.'
                      : 'Controls moonlight shadow map resolution (512 / 1024 / 2048).'}
                  </div>
                </div>
                <div className="flex items-center gap-1 rounded-lg border border-white/10 bg-[#060914] p-1">
                  {SHADOW_LEVELS.map((lvl) => (
                    <button
                      key={lvl.id}
                      type="button"
                      disabled={gpuProfile.isSoftwareGl && lvl.id !== 'off'}
                      onClick={() => setGraphics({ shadowQuality: lvl.id })}
                      className={`rounded-md px-3 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer disabled:cursor-not-allowed disabled:opacity-40 ${
                        g.shadowQuality === lvl.id
                          ? 'bg-red-600 text-white'
                          : 'text-slate-300 hover:bg-white/5 hover:text-white'
                      }`}
                    >
                      {lvl.label}
                    </button>
                  ))}
                </div>
              </div>

              {/* Particle Density */}
              <div className="flex flex-col gap-2 border-t border-white/8 pt-4 sm:flex-row sm:items-center sm:justify-between">
                <div>
                  <div className="text-sm font-medium text-slate-100">Particle Density</div>
                  <div className="text-xs text-slate-400">
                    Scales sakura petals, temple fireflies, and combat spark bursts.
                  </div>
                </div>
                <div className="flex items-center gap-1 rounded-lg border border-white/10 bg-[#060914] p-1">
                  {PARTICLE_LEVELS.map((lvl) => (
                    <button
                      key={lvl.id}
                      type="button"
                      onClick={() => setGraphics({ particleDensity: lvl.id })}
                      className={`rounded-md px-3 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                        g.particleDensity === lvl.id
                          ? 'bg-red-600 text-white'
                          : 'text-slate-300 hover:bg-white/5 hover:text-white'
                      }`}
                    >
                      {lvl.label}
                    </button>
                  ))}
                </div>
              </div>

              {/* Toggles Row */}
              <div className="grid grid-cols-1 gap-3 border-t border-white/8 pt-4 sm:grid-cols-3">
                <ToggleRow
                  label="Ambient Effects"
                  hint="Petals, fireflies & mist"
                  checked={g.ambientEffects}
                  onToggle={() => setGraphics({ ambientEffects: !g.ambientEffects })}
                />
                <ToggleRow
                  label="Bloom Glow"
                  hint={gpuProfile.isSoftwareGl ? 'GPU only' : 'Lanterns & slash trails'}
                  checked={!gpuProfile.isSoftwareGl && g.bloom}
                  disabled={gpuProfile.isSoftwareGl}
                  onToggle={() => setGraphics({ bloom: !g.bloom })}
                />
                <ToggleRow
                  label="Anti-Aliasing"
                  hint={gpuProfile.isSoftwareGl ? 'GPU only' : 'FXAA edge smoothing'}
                  checked={!gpuProfile.isSoftwareGl && g.antialiasing}
                  disabled={gpuProfile.isSoftwareGl}
                  onToggle={() => setGraphics({ antialiasing: !g.antialiasing })}
                />
              </div>

              {/* Camera Shake Intensity */}
              <div className="space-y-2 border-t border-white/8 pt-4">
                <div className="flex items-center justify-between text-sm">
                  <label htmlFor="shake-scale" className="font-medium text-slate-100">
                    Camera Shake Intensity
                  </label>
                  <span className="font-mono-tabular text-xs font-semibold text-amber-300">
                    {Math.round(g.cameraShakeIntensity * 100)}%
                  </span>
                </div>
                <input
                  id="shake-scale"
                  type="range"
                  min={0}
                  max={1.5}
                  step={0.1}
                  value={g.cameraShakeIntensity}
                  onChange={(e) => setGraphics({ cameraShakeIntensity: Number(e.target.value) })}
                  className="h-1.5 w-full cursor-pointer accent-red-500"
                />
              </div>

              {/* V-Sync / Frame Pacing */}
              <div className="flex flex-col gap-2 border-t border-white/8 pt-4 sm:flex-row sm:items-center sm:justify-between">
                <div>
                  <div className="text-sm font-medium text-slate-100">V-Sync &amp; Frame Pacing</div>
                  <div className="text-xs text-slate-400">
                    Browsers sync animation frames to display V-Sync; 30 FPS Saver lowers laptop GPU load.
                  </div>
                </div>
                <div className="flex items-center gap-1 rounded-lg border border-white/10 bg-[#060914] p-1">
                  {PACING_MODES.map((m) => (
                    <button
                      key={m.id}
                      type="button"
                      onClick={() => setGraphics({ framePacing: m.id })}
                      className={`rounded-md px-3 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                        g.framePacing === m.id
                          ? 'bg-red-600 text-white'
                          : 'text-slate-300 hover:bg-white/5 hover:text-white'
                      }`}
                    >
                      {m.label}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          )}

          {activeTab === 'gameplay' && (
            <div className="space-y-5">
              <div className="space-y-2">
                <div className="flex items-center justify-between text-sm">
                  <label htmlFor="cam-sens" className="font-medium text-slate-100">
                    Overall Webcam Sensitivity
                  </label>
                  <span className="font-mono-tabular text-xs font-semibold text-amber-300">
                    {Math.round(gp.webcamSensitivity * 100)}%
                  </span>
                </div>
                <input
                  id="cam-sens"
                  type="range"
                  min={0.7}
                  max={1.35}
                  step={0.05}
                  value={gp.webcamSensitivity}
                  onChange={(e) => setGameplay({ webcamSensitivity: Number(e.target.value) })}
                  className="h-1.5 w-full cursor-pointer accent-red-500"
                />
                <p className="text-xs text-slate-400">
                  Balances responsiveness across punches, dodges, and kicks.
                </p>
              </div>

              <div className="space-y-2 border-t border-white/8 pt-4">
                <div className="flex items-center justify-between text-sm">
                  <label htmlFor="punch-sens" className="font-medium text-slate-100">
                    Punch Detection Sensitivity
                  </label>
                  <span className="font-mono-tabular text-xs font-semibold text-amber-300">
                    {Math.round(gp.punchSensitivity * 100)}%
                  </span>
                </div>
                <input
                  id="punch-sens"
                  type="range"
                  min={0.75}
                  max={1.3}
                  step={0.05}
                  value={gp.punchSensitivity}
                  onChange={(e) => setGameplay({ punchSensitivity: Number(e.target.value) })}
                  className="h-1.5 w-full cursor-pointer accent-red-500"
                />
                <p className="text-xs text-slate-400">
                  Safely bounded with retraction checks so holding an arm out never spams attacks.
                </p>
              </div>

              <div className="space-y-2 border-t border-white/8 pt-4">
                <div className="flex items-center justify-between text-sm">
                  <label htmlFor="move-sens" className="font-medium text-slate-100">
                    Sideways Movement Sensitivity
                  </label>
                  <span className="font-mono-tabular text-xs font-semibold text-amber-300">
                    {Math.round(gp.movementSensitivity * 100)}%
                  </span>
                </div>
                <input
                  id="move-sens"
                  type="range"
                  min={0.7}
                  max={1.4}
                  step={0.05}
                  value={gp.movementSensitivity}
                  onChange={(e) => setGameplay({ movementSensitivity: Number(e.target.value) })}
                  className="h-1.5 w-full cursor-pointer accent-red-500"
                />
              </div>

              <div className="space-y-2 border-t border-white/8 pt-4">
                <div className="flex items-center justify-between text-sm">
                  <label htmlFor="gesture-cd" className="font-medium text-slate-100">
                    Gesture Cooldown Protection
                  </label>
                  <span className="font-mono-tabular text-xs font-semibold text-amber-300">
                    {gp.gestureCooldownMs} ms
                  </span>
                </div>
                <input
                  id="gesture-cd"
                  type="range"
                  min={300}
                  max={600}
                  step={20}
                  value={gp.gestureCooldownMs}
                  onChange={(e) => setGameplay({ gestureCooldownMs: Number(e.target.value) })}
                  className="h-1.5 w-full cursor-pointer accent-red-500"
                />
                <p className="text-xs text-slate-400">
                  Minimum safe delay between consecutive strikes from the same arm (300–600 ms).
                </p>
              </div>

              <div className="grid grid-cols-1 gap-3 border-t border-white/8 pt-4 sm:grid-cols-2">
                <ToggleRow
                  label="Mirror Camera Preview"
                  hint="Flip preview horizontally"
                  checked={gp.mirrorPreview}
                  onToggle={() => setGameplay({ mirrorPreview: !gp.mirrorPreview })}
                />
                <ToggleRow
                  label="Tracking Diagnostics"
                  hint="Show live FPS & latency HUD"
                  checked={gp.showDiagnostics}
                  onToggle={() => setGameplay({ showDiagnostics: !gp.showDiagnostics })}
                />
              </div>

              <div className="flex flex-wrap items-center justify-between gap-3 border-t border-white/8 pt-4">
                <div>
                  <div className="text-sm font-medium text-slate-100">Neutral Stance Calibration</div>
                  <div className="text-xs text-slate-400">
                    Re-centers your torso baseline for sideways movement and crouch dodges.
                  </div>
                </div>
                <button
                  type="button"
                  disabled={!cameraActive}
                  onClick={onRecalibrate}
                  className="flex h-10 items-center gap-2 rounded-lg border border-white/15 bg-[#121a30] px-4 text-xs font-semibold text-slate-100 transition-colors hover:border-amber-400/50 hover:text-white disabled:cursor-not-allowed disabled:opacity-45 cursor-pointer"
                >
                  <RefreshCw className="h-3.5 w-3.5 text-amber-400" />
                  Recalibrate Stance
                </button>
              </div>
            </div>
          )}

          {activeTab === 'audio' && (
            <div className="space-y-5">
              <ToggleRow
                label="Mute All Audio"
                hint="Silence master output cleanly"
                checked={a.muted}
                onToggle={() => setAudio({ muted: !a.muted })}
              />

              <div className="space-y-2 border-t border-white/8 pt-4">
                <div className="flex items-center justify-between text-sm">
                  <label htmlFor="master-vol" className="font-medium text-slate-100">
                    Master Volume
                  </label>
                  <span className="font-mono-tabular text-xs font-semibold text-amber-300">
                    {Math.round(a.masterVolume * 100)}%
                  </span>
                </div>
                <input
                  id="master-vol"
                  type="range"
                  min={0}
                  max={1}
                  step={0.02}
                  value={a.masterVolume}
                  onChange={(e) => setAudio({ masterVolume: Number(e.target.value), muted: false })}
                  className="h-1.5 w-full cursor-pointer accent-red-500"
                />
              </div>

              <div className="space-y-2 border-t border-white/8 pt-4">
                <div className="flex items-center justify-between text-sm">
                  <label htmlFor="music-vol" className="font-medium text-slate-100">
                    Music &amp; Temple Ambience
                  </label>
                  <span className="font-mono-tabular text-xs font-semibold text-amber-300">
                    {Math.round(a.musicVolume * 100)}%
                  </span>
                </div>
                <input
                  id="music-vol"
                  type="range"
                  min={0}
                  max={1}
                  step={0.02}
                  value={a.musicVolume}
                  onChange={(e) => setAudio({ musicVolume: Number(e.target.value) })}
                  className="h-1.5 w-full cursor-pointer accent-red-500"
                />
              </div>

              <div className="space-y-2 border-t border-white/8 pt-4">
                <div className="flex items-center justify-between text-sm">
                  <label htmlFor="sfx-vol" className="font-medium text-slate-100">
                    Combat Sound Effects
                  </label>
                  <span className="font-mono-tabular text-xs font-semibold text-amber-300">
                    {Math.round(a.sfxVolume * 100)}%
                  </span>
                </div>
                <input
                  id="sfx-vol"
                  type="range"
                  min={0}
                  max={1}
                  step={0.02}
                  value={a.sfxVolume}
                  onChange={(e) => setAudio({ sfxVolume: Number(e.target.value) })}
                  className="h-1.5 w-full cursor-pointer accent-red-500"
                />
                <p className="text-xs text-slate-400">
                  Katana swings, impacts, steel guard clangs, dodges, combo chimes, finishers, and taiko gongs.
                </p>
              </div>
            </div>
          )}

          {activeTab === 'controls' && (
            <div className="space-y-5">
              <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
                <div>
                  <h3 className="text-xs font-semibold tracking-[0.16em] text-amber-400">
                    WEBCAM MOTION TRACKING
                  </h3>
                  <dl className="mt-3 space-y-2.5 text-xs text-slate-300">
                    <div className="flex justify-between gap-2 border-b border-white/5 pb-2">
                      <dt className="font-medium text-slate-100">Left Punch</dt>
                      <dd className="text-right text-slate-400">Snappy left strike &amp; retract</dd>
                    </div>
                    <div className="flex justify-between gap-2 border-b border-white/5 pb-2">
                      <dt className="font-medium text-slate-100">Right Punch</dt>
                      <dd className="text-right text-slate-400">Snappy right katana strike</dd>
                    </div>
                    <div className="flex justify-between gap-2 border-b border-white/5 pb-2">
                      <dt className="font-medium text-slate-100">Defensive Block</dt>
                      <dd className="text-right text-slate-400">Hold both hands near chest/head</dd>
                    </div>
                    <div className="flex justify-between gap-2 border-b border-white/5 pb-2">
                      <dt className="font-medium text-slate-100">Crouch Dodge</dt>
                      <dd className="text-right text-slate-400">Drop shoulders quickly</dd>
                    </div>
                    <div className="flex justify-between gap-2 border-b border-white/5 pb-2">
                      <dt className="font-medium text-slate-100">Sideways Footwork</dt>
                      <dd className="text-right text-slate-400">Step or lean left / right</dd>
                    </div>
                    <div className="flex justify-between gap-2">
                      <dt className="font-medium text-slate-100">Crescent Kick</dt>
                      <dd className="text-right text-slate-400">Rapid knee lift when visible</dd>
                    </div>
                  </dl>
                </div>

                <div>
                  <h3 className="text-xs font-semibold tracking-[0.16em] text-amber-400">
                    KEYBOARD FALLBACK
                  </h3>
                  <dl className="mt-3 space-y-2.5 text-xs text-slate-300">
                    <div className="flex justify-between gap-2 border-b border-white/5 pb-2">
                      <dt className="font-medium text-slate-100">Move Left / Right</dt>
                      <dd className="font-mono-tabular text-slate-200">A / D or ← / →</dd>
                    </div>
                    <div className="flex justify-between gap-2 border-b border-white/5 pb-2">
                      <dt className="font-medium text-slate-100">Left Slash</dt>
                      <dd className="font-mono-tabular text-slate-200">J</dd>
                    </div>
                    <div className="flex justify-between gap-2 border-b border-white/5 pb-2">
                      <dt className="font-medium text-slate-100">Right Katana</dt>
                      <dd className="font-mono-tabular text-slate-200">K</dd>
                    </div>
                    <div className="flex justify-between gap-2 border-b border-white/5 pb-2">
                      <dt className="font-medium text-slate-100">Crescent Kick</dt>
                      <dd className="font-mono-tabular text-slate-200">L</dd>
                    </div>
                    <div className="flex justify-between gap-2 border-b border-white/5 pb-2">
                      <dt className="font-medium text-slate-100">Hold Block</dt>
                      <dd className="font-mono-tabular text-slate-200">Space or W</dd>
                    </div>
                    <div className="flex justify-between gap-2">
                      <dt className="font-medium text-slate-100">Dodge / Pause</dt>
                      <dd className="font-mono-tabular text-slate-200">S or Shift / Esc</dd>
                    </div>
                  </dl>
                </div>
              </div>

              <p className="rounded-lg border border-white/10 bg-[#070b17] px-4 py-3 text-xs leading-relaxed text-slate-300">
                <strong className="text-amber-300">Shadow Finisher:</strong> Land two consecutive hits within 1.7 seconds — your third strike automatically unleashes an airborne 360-degree spinning katana cleave.
              </p>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="flex items-center justify-between gap-3 border-t border-white/10 bg-[#080c19] px-6 py-3.5">
          <button
            type="button"
            onClick={onResetDefaults}
            className="flex h-9 items-center gap-2 rounded-lg border border-white/15 bg-[#121a30] px-3.5 text-xs font-medium text-slate-300 transition-colors hover:border-white/30 hover:text-white cursor-pointer"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            Reset Settings
          </button>
          <button
            type="button"
            onClick={onClose}
            className="h-9 rounded-lg bg-red-600 px-6 text-xs font-semibold text-white transition-colors hover:bg-red-500 cursor-pointer"
          >
            Done
          </button>
        </div>
      </div>
    </div>
  );
}

interface ToggleRowProps {
  label: string;
  hint: string;
  checked: boolean;
  disabled?: boolean;
  onToggle: () => void;
}

function ToggleRow({ label, hint, checked, disabled, onToggle }: ToggleRowProps) {
  return (
    <button
      type="button"
      disabled={disabled}
      onClick={onToggle}
      className="flex items-center justify-between gap-3 rounded-lg border border-white/10 bg-[#070b17] px-3.5 py-2.5 text-left transition-colors hover:border-white/25 disabled:cursor-not-allowed disabled:opacity-45 cursor-pointer"
    >
      <div className="min-w-0">
        <div className="text-xs font-semibold text-slate-100">{label}</div>
        <div className="text-[11px] text-slate-400 truncate">{hint}</div>
      </div>
      <span
        className={`flex h-5 w-9 shrink-0 items-center rounded-full p-0.5 transition-colors ${
          checked ? 'bg-red-600 justify-end' : 'bg-slate-700 justify-start'
        }`}
      >
        <span className="h-4 w-4 rounded-full bg-white shadow-xs" />
      </span>
    </button>
  );
}
