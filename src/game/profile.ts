import { ControlMode, WarriorId } from './types';

export interface PlayerProfile {
  gamingName: string;
  selectedCharacter: WarriorId;
  preferredControlMode: ControlMode | null;
}

export interface NameValidationResult {
  valid: boolean;
  sanitized: string;
  error: string;
}

const PROFILE_STORAGE_KEY = 'shadow_strike_player_profile_v1';

export const SUGGESTED_GAMING_NAMES: readonly string[] = [
  'ShadowWolf',
  'NightBlade',
  'StormRider',
  'SilentRonin',
  'DarkPhoenix',
  'KazeBlade',
  'CrimsonFang',
  'IronShogun',
  'FrostKage',
  'MoonViper',
];

export const VICTORY_HEADLINES: readonly ((name: string) => string)[] = [
  (name) => `CONGRATULATIONS, ${name}!`,
  (name) => `LEGENDARY VICTORY, ${name}!`,
  (name) => `THE ARENA BOWS TO YOU, ${name}!`,
];

export const VICTORY_SUBTITLES: readonly string[] = [
  'You have conquered the arena.',
  'Your name will be remembered beneath the moonlit sakura.',
  'Precision, discipline, and steel carried the courtyard.',
];

export function createDefaultProfile(): PlayerProfile {
  return {
    gamingName: '',
    selectedCharacter: 'shadow_ninja',
    preferredControlMode: null,
  };
}

/**
 * Strips unsafe HTML syntax, control characters, and collapses excess whitespace
 * while preserving letters (including Unicode), digits, spaces, hyphens, and underscores.
 */
export function sanitizeGamingName(raw: string): string {
  // Remove ASCII/Unicode control characters (Cc) and HTML-dangerous chars
  const withoutControls = raw
    .replace(/[\u0000-\u001F\u007F-\u009F]/g, '')
    .replace(/[<>&"'`\\]/g, '')
    .replace(/\s+/g, ' ')
    .trim();
  return withoutControls;
}

export function validateGamingName(raw: string): NameValidationResult {
  const sanitized = sanitizeGamingName(raw);

  if (sanitized.length === 0) {
    return {
      valid: false,
      sanitized,
      error: 'Please enter a warrior name (3 to 16 characters).',
    };
  }

  // Check for HTML or disallowed control chars in original input before stripping
  if (/[<>&"'`\\]/.test(raw)) {
    return {
      valid: false,
      sanitized,
      error: 'Special HTML characters (< > & " \' ` \\) are not allowed.',
    };
  }

  // Allow Unicode letters, numbers, spaces, hyphens, and underscores
  if (!/^[\p{L}\p{N} _-]+$/u.test(sanitized)) {
    return {
      valid: false,
      sanitized,
      error: 'Use letters, numbers, spaces, hyphens (-), or underscores (_).',
    };
  }

  const charCount = Array.from(sanitized).length;
  if (charCount < 3) {
    return {
      valid: false,
      sanitized,
      error: 'Warrior name must be at least 3 characters long.',
    };
  }
  if (charCount > 16) {
    return {
      valid: false,
      sanitized: Array.from(sanitized).slice(0, 16).join(''),
      error: 'Warrior name cannot exceed 16 characters.',
    };
  }

  return {
    valid: true,
    sanitized,
    error: '',
  };
}

export function pickRandomGamingName(exclude?: string): string {
  const pool = SUGGESTED_GAMING_NAMES.filter(
    (n) => n.toLowerCase() !== (exclude ?? '').trim().toLowerCase()
  );
  const idx = Math.floor(Math.random() * pool.length);
  return pool[idx] ?? 'ShadowWolf';
}

function isValidWarriorId(val: unknown): val is WarriorId {
  return (
    val === 'shadow_ninja' ||
    val === 'ronin' ||
    val === 'storm_ninja' ||
    val === 'iron_samurai'
  );
}

export function loadPlayerProfile(): PlayerProfile {
  const defaults = createDefaultProfile();
  try {
    const raw = localStorage.getItem(PROFILE_STORAGE_KEY);
    if (!raw) return defaults;
    const parsed = JSON.parse(raw) as Partial<PlayerProfile>;
    const nameCheck =
      typeof parsed.gamingName === 'string'
        ? validateGamingName(parsed.gamingName)
        : { valid: false, sanitized: '' };

    return {
      gamingName: nameCheck.valid ? nameCheck.sanitized : '',
      selectedCharacter: isValidWarriorId(parsed.selectedCharacter)
        ? parsed.selectedCharacter
        : defaults.selectedCharacter,
      preferredControlMode:
        parsed.preferredControlMode === 'webcam' || parsed.preferredControlMode === 'keyboard'
          ? parsed.preferredControlMode
          : null,
    };
  } catch {
    return defaults;
  }
}

export function savePlayerProfile(profile: PlayerProfile): void {
  try {
    const safeName = profile.gamingName ? validateGamingName(profile.gamingName) : null;
    const payload: PlayerProfile = {
      gamingName: safeName && safeName.valid ? safeName.sanitized : '',
      selectedCharacter: profile.selectedCharacter,
      preferredControlMode: profile.preferredControlMode,
    };
    localStorage.setItem(PROFILE_STORAGE_KEY, JSON.stringify(payload));
  } catch {
    // Ignore private-browsing / storage quota errors gracefully
  }
}

export function clearPlayerProfile(): PlayerProfile {
  try {
    localStorage.removeItem(PROFILE_STORAGE_KEY);
    localStorage.removeItem('shadow_strike_wins');
    localStorage.removeItem('shadow_strike_streak');
  } catch {
    // ignore
  }
  return createDefaultProfile();
}
