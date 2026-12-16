export type GamePhase =
  | 'menu'
  | 'identity'
  | 'control_select'
  | 'character_select'
  | 'training'
  | 'round_intro'
  | 'fighting'
  | 'paused'
  | 'round_end'
  | 'match_end';

export type WarriorId = 'shadow_ninja' | 'ronin' | 'storm_ninja' | 'iron_samurai';

export type Difficulty = 'initiate' | 'shinobi' | 'master';

export type ControlMode = 'webcam' | 'keyboard';

export type FighterId = 'player' | 'ai';

export type FighterAction =
  | 'idle'
  | 'move'
  | 'left_strike'
  | 'right_strike'
  | 'kick'
  | 'finisher'
  | 'block'
  | 'dodge'
  | 'hitstun'
  | 'knockdown'
  | 'victory';

export type GestureLabel =
  | 'Neutral'
  | 'Left Strike'
  | 'Right Strike'
  | 'Kick'
  | 'Block'
  | 'Dodge'
  | 'Step Left'
  | 'Step Right'
  | 'Combo Finisher';

export type TrainingControlKey =
  | 'move_left'
  | 'move_right'
  | 'left_strike'
  | 'right_strike'
  | 'kick'
  | 'block'
  | 'dodge';

export interface AttackSpec {
  id: 'left_strike' | 'right_strike' | 'kick' | 'finisher';
  label: string;
  damage: number;
  range: number;
  windup: number;
  active: number;
  recovery: number;
  cooldown: number;
  knockback: number;
  hitstun: number;
  hitstop: number;
  shake: number;
  slashColor: number;
}

export const ATTACK_SPECS: Record<AttackSpec['id'], AttackSpec> = {
  left_strike: {
    id: 'left_strike',
    label: 'Left Slash',
    damage: 11,
    range: 2.35,
    windup: 0.1,
    active: 0.14,
    recovery: 0.18,
    cooldown: 0.34,
    knockback: 0.65,
    hitstun: 0.24,
    hitstop: 0.04,
    shake: 0.14,
    slashColor: 0x93c5fd,
  },
  right_strike: {
    id: 'right_strike',
    label: 'Right Katana',
    damage: 14,
    range: 2.55,
    windup: 0.13,
    active: 0.16,
    recovery: 0.22,
    cooldown: 0.42,
    knockback: 0.9,
    hitstun: 0.28,
    hitstop: 0.055,
    shake: 0.22,
    slashColor: 0xf87171,
  },
  kick: {
    id: 'kick',
    label: 'Crescent Kick',
    damage: 13,
    range: 2.4,
    windup: 0.14,
    active: 0.15,
    recovery: 0.24,
    cooldown: 0.52,
    knockback: 1.45,
    hitstun: 0.34,
    hitstop: 0.05,
    shake: 0.2,
    slashColor: 0xfbbf24,
  },
  finisher: {
    id: 'finisher',
    label: 'Shadow Finisher',
    damage: 24,
    range: 2.95,
    windup: 0.16,
    active: 0.22,
    recovery: 0.3,
    cooldown: 0.72,
    knockback: 2.1,
    hitstun: 0.48,
    hitstop: 0.095,
    shake: 0.42,
    slashColor: 0xf59e0b,
  },
};

export interface DifficultyProfile {
  label: string;
  subtitle: string;
  reactionTime: number;
  aggression: number;
  blockChance: number;
  dodgeChance: number;
  comboChance: number;
  moveSpeed: number;
  attackCooldownMult: number;
}

export const DIFFICULTY_PROFILES: Record<Difficulty, DifficultyProfile> = {
  initiate: {
    label: 'Initiate',
    subtitle: 'Measured pace · forgiving openings',
    reactionTime: 0.42,
    aggression: 0.45,
    blockChance: 0.28,
    dodgeChance: 0.14,
    comboChance: 0.25,
    moveSpeed: 3.1,
    attackCooldownMult: 1.45,
  },
  shinobi: {
    label: 'Shinobi',
    subtitle: 'Balanced duel · reactive defense',
    reactionTime: 0.25,
    aggression: 0.68,
    blockChance: 0.48,
    dodgeChance: 0.26,
    comboChance: 0.52,
    moveSpeed: 3.85,
    attackCooldownMult: 1.05,
  },
  master: {
    label: 'Master',
    subtitle: 'Relentless feints · tight counters',
    reactionTime: 0.15,
    aggression: 0.86,
    blockChance: 0.66,
    dodgeChance: 0.38,
    comboChance: 0.78,
    moveSpeed: 4.5,
    attackCooldownMult: 0.82,
  },
};

export interface FighterRuntimeState {
  id: FighterId;
  x: number;
  vx: number;
  facing: 1 | -1;
  hp: number;
  maxHp: number;
  action: FighterAction;
  actionTime: number;
  actionDuration: number;
  hasHitThisSwing: boolean;
  comboCount: number;
  comboTimer: number;
  blockActive: boolean;
  dodgeCooldown: number;
  attackCooldowns: Record<AttackSpec['id'], number>;
  flashTimer: number;
}

export interface CombatCallout {
  id: number;
  text: string;
  tone: 'amber' | 'crimson' | 'sky' | 'emerald';
  side: 'player' | 'ai' | 'center';
}

export interface TrainingFeedback {
  id: number;
  text: string;
  subtext: string;
  tone: 'amber' | 'crimson' | 'sky' | 'emerald';
}

export interface MatchStats {
  strikesLanded: number;
  finishersLanded: number;
  blocksPerformed: number;
  dodgesPerformed: number;
  maxCombo: number;
  damageDealt: number;
  matchDurationSec: number;
}

export interface TrackingDiagnostics {
  webcamFps: number;
  poseFps: number;
  handFps: number;
  avgInferenceMs: number;
  lastInferenceMs: number;
  responsivenessMs: number;
  trackingConfidence: number; // 0..1
  trackingStatus: 'Inactive' | 'Tracking' | 'Low Visibility' | 'Reconnecting' | 'Loading';
  activeGesture: GestureLabel;
  renderFps: number;
  delegateMode: 'GPU' | 'CPU' | 'None';
  adaptivePoseIntervalMs: number;
}

export type SettingsTab = 'profile' | 'graphics' | 'gameplay' | 'audio' | 'controls';

export interface HudSnapshot {
  phase: GamePhase;
  difficulty: Difficulty;
  controlMode: ControlMode;
  playerName: string;
  playerWarriorId: WarriorId;
  aiWarriorId: WarriorId;
  roundNumber: number;
  roundTimer: number;
  playerHp: number;
  aiHp: number;
  playerRoundsWon: number;
  aiRoundsWon: number;
  playerCombo: number;
  aiCombo: number;
  playerAction: FighterAction;
  aiAction: FighterAction;
  activeGesture: GestureLabel;
  bannerText: string;
  bannerSubtext: string;
  matchWinner: FighterId | null;
  victoryMessageIndex: number;
  lastCallout: CombatCallout | null;
  trainingFeedback: TrainingFeedback | null;
  trainingTestedMoves: TrainingControlKey[];
  activeTrainingKeys: TrainingControlKey[];
  playerHitFlash: number;
  stats: MatchStats;
  cameraActive: boolean;
  cameraCalibrated: boolean;
  muted: boolean;
  webglLost: boolean;
  totalWins: number;
  winStreak: number;
  diagnostics: TrackingDiagnostics;
}

export interface PlayerInputIntent {
  moveAxis: number; // -1 left, 0 neutral, +1 right
  blockHeld: boolean;
  leftStrike: boolean;
  rightStrike: boolean;
  kick: boolean;
  dodge: boolean;
  activeGesture: GestureLabel;
}

export const ARENA_MIN_X = -5.4;
export const ARENA_MAX_X = 5.4;
export const MIN_FIGHTER_SEPARATION = 1.25;
export const ROUND_DURATION_SECONDS = 90;
export const ROUNDS_TO_WIN = 2;
