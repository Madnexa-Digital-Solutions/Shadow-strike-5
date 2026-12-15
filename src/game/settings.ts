export type GraphicsPreset = 'auto' | 'low' | 'medium' | 'high';
export type ShadowQuality = 'off' | 'low' | 'medium' | 'high';
export type ParticleDensity = 'low' | 'medium' | 'high';
export type FramePacingMode = 'vsync' | 'cap30';

export interface GraphicsSettings {
  preset: GraphicsPreset;
  resolutionScale: number; // 0.65 .. 1.0 (multiplied against capped DPR)
  shadowQuality: ShadowQuality;
  ambientEffects: boolean; // drifting petals, fireflies, lantern flicker, mist
  bloom: boolean; // UnrealBloomPass (GPU only)
  particleDensity: ParticleDensity;
  antialiasing: boolean; // FXAA post-pass when composer active / MSAA hint
  cameraShakeIntensity: number; // 0 .. 1.5
  framePacing: FramePacingMode; // 'vsync' (native rAF 60Hz+) or 'cap30' (30 FPS fallback)
}

export interface GameplaySettings {
  webcamSensitivity: number; // 0.7 .. 1.35 (overall response multiplier)
  punchSensitivity: number; // 0.75 .. 1.30 (clamped safely to prevent false triggers)
  movementSensitivity: number; // 0.7 .. 1.4
  gestureCooldownMs: number; // 300 .. 600 ms safe floor
  mirrorPreview: boolean;
  showDiagnostics: boolean; // false by default during normal gameplay
}

export interface AudioSettings {
  masterVolume: number; // 0 .. 1
  musicVolume: number; // 0 .. 1
  sfxVolume: number; // 0 .. 1
  muted: boolean;
}

export interface AllSettings {
  graphics: GraphicsSettings;
  gameplay: GameplaySettings;
  audio: AudioSettings;
}

const STORAGE_KEY = 'shadow_strike_settings_v2';

export interface DetectedGpuProfile {
  isSoftwareGl: boolean;
  gpuName: string;
  recommendedTier: 'low' | 'medium' | 'high';
}

export function detectGpuProfile(): DetectedGpuProfile {
  try {
    const canvas = document.createElement('canvas');
    const gl = canvas.getContext('webgl2') || canvas.getContext('webgl');
    if (!gl) {
      return { isSoftwareGl: true, gpuName: 'Software WebGL', recommendedTier: 'low' };
    }
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpuName = String(gl.getParameter(param) || 'WebGL GPU');
    gl.getExtension('WEBGL_lose_context')?.loseContext();

    const isSoftwareGl = /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpuName);
    if (isSoftwareGl) {
      return { isSoftwareGl: true, gpuName, recommendedTier: 'low' };
    }

    // RTX 3050 4GB laptops, integrated GPUs, Apple Silicon -> balanced Medium default;
    // high-tier desktop GPUs (3070/3080/4070/4080/4090/RX 6800+/M2 Pro+) -> High
    const isHighTier = /(RTX\s*(3070|3080|3090|4070|4080|4090|50\d0)|RX\s*(6800|6900|7800|7900)|Apple\s*M[2-4]\s*(Pro|Max|Ultra))/i.test(
      gpuName
    );
    const isLowTier = /(Intel.*UHD|Intel.*HD|Mali-|Adreno\s*[3-5]|Vega\s*[3-8])/i.test(gpuName);

    const recommendedTier = isHighTier ? 'high' : isLowTier ? 'low' : 'medium';
    return { isSoftwareGl: false, gpuName, recommendedTier };
  } catch {
    return { isSoftwareGl: true, gpuName: 'Unknown WebGL', recommendedTier: 'low' };
  }
}

export function getGraphicsPresetValues(
  tier: 'low' | 'medium' | 'high',
  isSoftwareGl: boolean
): Omit<GraphicsSettings, 'preset'> {
  if (isSoftwareGl || tier === 'low') {
    return {
      resolutionScale: isSoftwareGl ? 0.85 : 0.8,
      shadowQuality: isSoftwareGl ? 'off' : 'low',
      ambientEffects: true,
      bloom: false,
      particleDensity: 'low',
      antialiasing: false,
      cameraShakeIntensity: 0.9,
      framePacing: 'vsync',
    };
  }
  if (tier === 'high') {
    return {
      resolutionScale: 1.0,
      shadowQuality: 'high',
      ambientEffects: true,
      bloom: true,
      particleDensity: 'high',
      antialiasing: true,
      cameraShakeIntensity: 1.0,
      framePacing: 'vsync',
    };
  }
  // Balanced Medium default (optimal for NVIDIA RTX 3050 4GB laptop at locked 60 FPS)
  return {
    resolutionScale: 0.95,
    shadowQuality: 'medium',
    ambientEffects: true,
    bloom: true,
    particleDensity: 'medium',
    antialiasing: true,
    cameraShakeIntensity: 1.0,
    framePacing: 'vsync',
  };
}

export function createDefaultSettings(gpuProfile?: DetectedGpuProfile): AllSettings {
  const profile = gpuProfile ?? detectGpuProfile();
  const autoVals = getGraphicsPresetValues(profile.recommendedTier, profile.isSoftwareGl);

  return {
    graphics: {
      preset: 'auto',
      ...autoVals,
    },
    gameplay: {
      webcamSensitivity: 1.0,
      punchSensitivity: 1.0,
      movementSensitivity: 1.0,
      gestureCooldownMs: 360,
      mirrorPreview: true,
      showDiagnostics: false,
    },
    audio: {
      masterVolume: 0.78,
      musicVolume: 0.36,
      sfxVolume: 0.88,
      muted: false,
    },
  };
}

function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

export function sanitizeSettings(raw: Partial<AllSettings> | null, defaults: AllSettings): AllSettings {
  if (!raw || typeof raw !== 'object') return defaults;
  const g = raw.graphics ?? ({} as Partial<GraphicsSettings>);
  const gp = raw.gameplay ?? ({} as Partial<GameplaySettings>);
  const a = raw.audio ?? ({} as Partial<AudioSettings>);

  const validPreset =
    g.preset === 'auto' || g.preset === 'low' || g.preset === 'medium' || g.preset === 'high'
      ? g.preset
      : defaults.graphics.preset;
  const validShadow =
    g.shadowQuality === 'off' ||
    g.shadowQuality === 'low' ||
    g.shadowQuality === 'medium' ||
    g.shadowQuality === 'high'
      ? g.shadowQuality
      : defaults.graphics.shadowQuality;
  const validParticles =
    g.particleDensity === 'low' || g.particleDensity === 'medium' || g.particleDensity === 'high'
      ? g.particleDensity
      : defaults.graphics.particleDensity;
  const validPacing =
    g.framePacing === 'vsync' || g.framePacing === 'cap30'
      ? g.framePacing
      : defaults.graphics.framePacing;

  return {
    graphics: {
      preset: validPreset,
      resolutionScale:
        typeof g.resolutionScale === 'number'
          ? clamp(g.resolutionScale, 0.65, 1.0)
          : defaults.graphics.resolutionScale,
      shadowQuality: validShadow,
      ambientEffects:
        typeof g.ambientEffects === 'boolean' ? g.ambientEffects : defaults.graphics.ambientEffects,
      bloom: typeof g.bloom === 'boolean' ? g.bloom : defaults.graphics.bloom,
      particleDensity: validParticles,
      antialiasing:
        typeof g.antialiasing === 'boolean' ? g.antialiasing : defaults.graphics.antialiasing,
      cameraShakeIntensity:
        typeof g.cameraShakeIntensity === 'number'
          ? clamp(g.cameraShakeIntensity, 0, 1.5)
          : defaults.graphics.cameraShakeIntensity,
      framePacing: validPacing,
    },
    gameplay: {
      // Strictly clamped within safe bounds so normal posture shifts never misfire punches
      webcamSensitivity:
        typeof gp.webcamSensitivity === 'number'
          ? clamp(gp.webcamSensitivity, 0.7, 1.35)
          : defaults.gameplay.webcamSensitivity,
      punchSensitivity:
        typeof gp.punchSensitivity === 'number'
          ? clamp(gp.punchSensitivity, 0.75, 1.3)
          : defaults.gameplay.punchSensitivity,
      movementSensitivity:
        typeof gp.movementSensitivity === 'number'
          ? clamp(gp.movementSensitivity, 0.7, 1.4)
          : defaults.gameplay.movementSensitivity,
      gestureCooldownMs:
        typeof gp.gestureCooldownMs === 'number'
          ? Math.round(clamp(gp.gestureCooldownMs, 300, 600))
          : defaults.gameplay.gestureCooldownMs,
      mirrorPreview:
        typeof gp.mirrorPreview === 'boolean' ? gp.mirrorPreview : defaults.gameplay.mirrorPreview,
      showDiagnostics:
        typeof gp.showDiagnostics === 'boolean'
          ? gp.showDiagnostics
          : defaults.gameplay.showDiagnostics,
    },
    audio: {
      masterVolume:
        typeof a.masterVolume === 'number'
          ? clamp(a.masterVolume, 0, 1)
          : defaults.audio.masterVolume,
      musicVolume:
        typeof a.musicVolume === 'number'
          ? clamp(a.musicVolume, 0, 1)
          : defaults.audio.musicVolume,
      sfxVolume:
        typeof a.sfxVolume === 'number' ? clamp(a.sfxVolume, 0, 1) : defaults.audio.sfxVolume,
      muted: typeof a.muted === 'boolean' ? a.muted : defaults.audio.muted,
    },
  };
}

export function loadPersistedSettings(gpuProfile?: DetectedGpuProfile): AllSettings {
  const defaults = createDefaultSettings(gpuProfile);
  try {
    const str = localStorage.getItem(STORAGE_KEY);
    if (!str) {
      // Respect legacy mute preference if present
      const legacyMute = localStorage.getItem('shadow_strike_muted');
      if (legacyMute === '1') {
        defaults.audio.muted = true;
      }
      return defaults;
    }
    const parsed = JSON.parse(str) as Partial<AllSettings>;
    return sanitizeSettings(parsed, defaults);
  } catch {
    return defaults;
  }
}

export function savePersistedSettings(settings: AllSettings): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(settings));
    localStorage.setItem('shadow_strike_muted', settings.audio.muted ? '1' : '0');
  } catch {
    // ignore storage quota/privacy errors
  }
}
