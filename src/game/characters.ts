import { WarriorId } from './types';

export interface WarriorAttributes {
  attack: number; // 0..100
  speed: number;
  defence: number;
  agility: number;
}

export interface WarriorPalette {
  cloth: number;
  armor: number;
  armorEmissive: number;
  accent: number;
  trim: number;
  darkWrap: number;
  eyeGlow: number;
  slashDefault: number;
  dodgeAura: number;
  bladeTint: number;
  uiAccentHex: string;
  uiSecondaryHex: string;
}

export interface WarriorCombatTuning {
  damageMult: number;
  speedMult: number;
  defenseMult: number; // Higher = less incoming damage taken
}

export interface WarriorDefinition {
  id: WarriorId;
  name: string;
  title: string;
  role: string;
  styleSummary: string;
  personality: string;
  description: string;
  attributes: WarriorAttributes;
  combatTuning: WarriorCombatTuning;
  palette: WarriorPalette;
  headgear: 'shinobi_cowl' | 'ronin_kabuto' | 'storm_visor' | 'iron_kabuto';
  shoulderScale: number;
  torsoScaleX: number;
  bladeLength: number;
  doublePauldrons: boolean;
  idleStyle: 'balanced' | 'heavy' | 'agile' | 'fortress';
}

export const WARRIOR_LIST: readonly WarriorDefinition[] = [
  {
    id: 'shadow_ninja',
    name: 'SHADOW NINJA',
    title: 'Silent Blade of the Courtyard',
    role: 'Balanced Warrior',
    styleSummary: 'Black & Crimson Armor',
    personality: 'Silent, disciplined, precise',
    description:
      'A master of nocturnal shinobi arts. Balances rapid strikes, clean guard timing, and lethal shadow finishers.',
    attributes: {
      attack: 82,
      speed: 86,
      defence: 76,
      agility: 88,
    },
    combatTuning: {
      damageMult: 1.0,
      speedMult: 1.0,
      defenseMult: 1.0,
    },
    palette: {
      cloth: 0x131927,
      armor: 0x25324c,
      armorEmissive: 0x071226,
      accent: 0xdc2626,
      trim: 0x9db0cc,
      darkWrap: 0x0f131f,
      eyeGlow: 0x7dd3fc,
      slashDefault: 0x93c5fd,
      dodgeAura: 0x38bdf8,
      bladeTint: 0xecf4ff,
      uiAccentHex: '#ef4444',
      uiSecondaryHex: '#93c5fd',
    },
    headgear: 'shinobi_cowl',
    shoulderScale: 1.0,
    torsoScaleX: 1.0,
    bladeLength: 1.1,
    doublePauldrons: false,
    idleStyle: 'balanced',
  },
  {
    id: 'ronin',
    name: 'CRIMSON RONIN',
    title: 'Wandering Demon of Steel',
    role: 'Heavy Attacker',
    styleSummary: 'Dark Samurai Armor',
    personality: 'Powerful, aggressive, fearless',
    description:
      'Clad in lacquered dark crimson samurai plates and horned Kabuto. Delivers crushing katana cleaves that overwhelm guards.',
    attributes: {
      attack: 95,
      speed: 74,
      defence: 82,
      agility: 72,
    },
    combatTuning: {
      damageMult: 1.12,
      speedMult: 0.94,
      defenseMult: 1.04,
    },
    palette: {
      cloth: 0x241319,
      armor: 0x991b22,
      armorEmissive: 0x26070a,
      accent: 0xdcb358,
      trim: 0xede2cc,
      darkWrap: 0x180e12,
      eyeGlow: 0xfbbf24,
      slashDefault: 0xf87171,
      dodgeAura: 0xf59e0b,
      bladeTint: 0xf8ece4,
      uiAccentHex: '#f59e0b',
      uiSecondaryHex: '#dc2626',
    },
    headgear: 'ronin_kabuto',
    shoulderScale: 1.08,
    torsoScaleX: 1.06,
    bladeLength: 1.2,
    doublePauldrons: true,
    idleStyle: 'heavy',
  },
  {
    id: 'storm_ninja',
    name: 'STORM NINJA',
    title: 'Tempest of the Silver Gale',
    role: 'Speed Specialist',
    styleSummary: 'Blue & Silver Armor',
    personality: 'Fast, agile, unpredictable',
    description:
      'Wears lightweight cobalt-indigo plates and silver gale bindings. Excels at rapid footwork, fluid evades, and swift combos.',
    attributes: {
      attack: 78,
      speed: 96,
      defence: 70,
      agility: 95,
    },
    combatTuning: {
      damageMult: 0.95,
      speedMult: 1.14,
      defenseMult: 0.94,
    },
    palette: {
      cloth: 0x101c33,
      armor: 0x1d4ed8,
      armorEmissive: 0x071a42,
      accent: 0x38bdf8,
      trim: 0xe2e8f0,
      darkWrap: 0x0b1326,
      eyeGlow: 0x67e8f9,
      slashDefault: 0x38bdf8,
      dodgeAura: 0x67e8f9,
      bladeTint: 0xdbeafe,
      uiAccentHex: '#38bdf8',
      uiSecondaryHex: '#e2e8f0',
    },
    headgear: 'storm_visor',
    shoulderScale: 0.92,
    torsoScaleX: 0.94,
    bladeLength: 1.04,
    doublePauldrons: false,
    idleStyle: 'agile',
  },
  {
    id: 'iron_samurai',
    name: 'IRON SAMURAI',
    title: 'Unbroken Ivory Bulwark',
    role: 'Defensive Specialist',
    styleSummary: 'White & Gold Armor',
    personality: 'Calm, strong, resilient',
    description:
      'Armored in ceremonial ivory O-Yoroi trimmed with burnished gold. Absorbs heavy assaults with steadfast posture and counterstrikes.',
    attributes: {
      attack: 84,
      speed: 70,
      defence: 96,
      agility: 68,
    },
    combatTuning: {
      damageMult: 1.04,
      speedMult: 0.91,
      defenseMult: 1.16,
    },
    palette: {
      cloth: 0x262933,
      armor: 0xe7e5df,
      armorEmissive: 0x1b1a14,
      accent: 0xd4a138,
      trim: 0xf4d378,
      darkWrap: 0x1e2028,
      eyeGlow: 0xfef08a,
      slashDefault: 0xfbbf24,
      dodgeAura: 0xfde68a,
      bladeTint: 0xfffbeb,
      uiAccentHex: '#eab308',
      uiSecondaryHex: '#f1f5f9',
    },
    headgear: 'iron_kabuto',
    shoulderScale: 1.18,
    torsoScaleX: 1.12,
    bladeLength: 1.24,
    doublePauldrons: true,
    idleStyle: 'fortress',
  },
];

export const WARRIORS_BY_ID: Record<WarriorId, WarriorDefinition> = {
  shadow_ninja: WARRIOR_LIST[0],
  ronin: WARRIOR_LIST[1],
  storm_ninja: WARRIOR_LIST[2],
  iron_samurai: WARRIOR_LIST[3],
};

/**
 * Selects a visually contrasting AI rival warrior so the player never faces a clone.
 */
export function pickAiOpponentWarrior(playerWarrior: WarriorId): WarriorId {
  switch (playerWarrior) {
    case 'shadow_ninja':
      return 'ronin';
    case 'ronin':
      return 'iron_samurai';
    case 'storm_ninja':
      return 'ronin';
    case 'iron_samurai':
      return 'shadow_ninja';
  }
}
