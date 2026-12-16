import { AudioManager } from './AudioManager';
import { CombatVFX } from './CombatVFX';
import {
  ARENA_MAX_X,
  ARENA_MIN_X,
  ATTACK_SPECS,
  AttackSpec,
  CombatCallout,
  Difficulty,
  DIFFICULTY_PROFILES,
  FighterId,
  FighterRuntimeState,
  MatchStats,
  MIN_FIGHTER_SEPARATION,
  PlayerInputIntent,
} from './types';

import { ConsumedActionType } from './CharacterController';
import { WarriorCombatTuning } from './characters';

const DEFAULT_TUNING: WarriorCombatTuning = {
  damageMult: 1.0,
  speedMult: 1.0,
  defenseMult: 1.0,
};

export interface CombatFrameResult {
  hitstopTriggered: number;
  shakeTriggered: number;
  callout: CombatCallout | null;
  playerTookHit: boolean;
  playerConsumedAction: ConsumedActionType;
  slashColors: { player?: number; ai?: number };
}

export function createInitialFighterState(id: FighterId): FighterRuntimeState {
  return {
    id,
    x: id === 'player' ? -2.4 : 2.4,
    vx: 0,
    facing: id === 'player' ? 1 : -1,
    hp: 100,
    maxHp: 100,
    action: 'idle',
    actionTime: 0,
    actionDuration: 0,
    hasHitThisSwing: false,
    comboCount: 0,
    comboTimer: 0,
    blockActive: false,
    dodgeCooldown: 0,
    attackCooldowns: {
      left_strike: 0,
      right_strike: 0,
      kick: 0,
      finisher: 0,
    },
    flashTimer: 0,
  };
}

export function createInitialStats(): MatchStats {
  return {
    strikesLanded: 0,
    finishersLanded: 0,
    blocksPerformed: 0,
    dodgesPerformed: 0,
    maxCombo: 0,
    damageDealt: 0,
    matchDurationSec: 0,
  };
}

export class CombatSystem {
  private calloutId = 1;

  public step(
    player: FighterRuntimeState,
    ai: FighterRuntimeState,
    playerIntent: PlayerInputIntent,
    aiIntent: PlayerInputIntent,
    difficulty: Difficulty,
    stats: MatchStats,
    audio: AudioManager,
    vfx: CombatVFX,
    dt: number,
    playerTuning: WarriorCombatTuning = DEFAULT_TUNING,
    aiTuning: WarriorCombatTuning = DEFAULT_TUNING
  ): CombatFrameResult {
    const result: CombatFrameResult = {
      hitstopTriggered: 0,
      shakeTriggered: 0,
      callout: null,
      playerTookHit: false,
      playerConsumedAction: null,
      slashColors: {},
    };

    const aiSpeed = DIFFICULTY_PROFILES[difficulty].moveSpeed * aiTuning.speedMult;
    const playerSpeed = 4.35 * playerTuning.speedMult;

    this.updateFighter(player, ai, playerIntent, playerSpeed, dt, audio, vfx, result);
    this.updateFighter(ai, player, aiIntent, aiSpeed, dt, audio, vfx, result);

    // Resolve attack hit detection
    this.resolveAttackHit(player, ai, stats, audio, vfx, result, playerTuning, aiTuning);
    this.resolveAttackHit(ai, player, stats, audio, vfx, result, aiTuning, playerTuning);

    // Keep fighters cleanly separated & within stone arena bounds
    const dist = ai.x - player.x;
    if (Math.abs(dist) < MIN_FIGHTER_SEPARATION) {
      const push = (MIN_FIGHTER_SEPARATION - Math.abs(dist)) * 0.5;
      const sign = dist >= 0 ? 1 : -1;
      player.x -= sign * push;
      ai.x += sign * push;
    }

    player.x = Math.max(ARENA_MIN_X, Math.min(ARENA_MAX_X, player.x));
    ai.x = Math.max(ARENA_MIN_X, Math.min(ARENA_MAX_X, ai.x));

    // Auto-face opponent when not locked in an attack or knockdown
    if (player.action === 'idle' || player.action === 'move' || player.action === 'block') {
      player.facing = ai.x >= player.x ? 1 : -1;
    }
    if (ai.action === 'idle' || ai.action === 'move' || ai.action === 'block') {
      ai.facing = player.x >= ai.x ? 1 : -1;
    }

    return result;
  }

  private updateFighter(
    f: FighterRuntimeState,
    other: FighterRuntimeState,
    intent: PlayerInputIntent,
    moveSpeed: number,
    dt: number,
    audio: AudioManager,
    vfx: CombatVFX,
    result: CombatFrameResult
  ): void {
    // Decrement timers
    f.flashTimer = Math.max(0, f.flashTimer - dt);
    f.dodgeCooldown = Math.max(0, f.dodgeCooldown - dt);
    f.attackCooldowns.left_strike = Math.max(0, f.attackCooldowns.left_strike - dt);
    f.attackCooldowns.right_strike = Math.max(0, f.attackCooldowns.right_strike - dt);
    f.attackCooldowns.kick = Math.max(0, f.attackCooldowns.kick - dt);
    f.attackCooldowns.finisher = Math.max(0, f.attackCooldowns.finisher - dt);

    if (f.comboTimer > 0) {
      f.comboTimer -= dt;
      if (f.comboTimer <= 0) {
        f.comboCount = 0;
      }
    }

    if (f.action === 'knockdown' || f.action === 'victory') {
      f.actionTime += dt;
      f.vx = 0;
      return;
    }

    const isBusy =
      f.action === 'left_strike' ||
      f.action === 'right_strike' ||
      f.action === 'kick' ||
      f.action === 'finisher' ||
      f.action === 'dodge' ||
      f.action === 'hitstun';

    if (isBusy) {
      f.actionTime += dt;

      // Forward lunge on strikes, evasive glide on dodge, knockback slide on hitstun
      if (f.action === 'dodge') {
        f.x += f.vx * dt;
        f.vx *= Math.exp(-5.5 * dt);
      } else if (f.action === 'hitstun') {
        f.x += f.vx * dt;
        f.vx *= Math.exp(-7.5 * dt);
      } else {
        // Subtle forward step during strike windup/active
        if (f.actionTime < f.actionDuration * 0.45) {
          const lunge = f.action === 'finisher' ? 3.2 : 1.75;
          f.x += f.facing * lunge * dt;
        }
      }

      if (f.actionTime >= f.actionDuration) {
        f.action = 'idle';
        f.actionTime = 0;
        f.actionDuration = 0;
        f.vx = 0;
      }
      return;
    }

    // Free to accept new combat commands
    // 1. Dodge priority
    if (intent.dodge && f.dodgeCooldown <= 0) {
      f.action = 'dodge';
      f.actionTime = 0;
      f.actionDuration = 0.44;
      f.dodgeCooldown = 0.78;
      f.blockActive = false;
      const evadeDir = intent.moveAxis !== 0 ? Math.sign(intent.moveAxis) : -f.facing;
      f.vx = evadeDir * 4.4;
      if (f.id === 'player') result.playerConsumedAction = 'dodge';
      audio.playDodge();
      vfx.spawnBurst(f.x, 0.55, 0, 0x93c5fd, 10, 2.4, false);
      return;
    }

    // 2. Attack commands (automatically escalate to Shadow Finisher on 3rd consecutive combo hit)
    let requestedSource: ConsumedActionType = null;
    let requestedAttack: AttackSpec['id'] | null = null;
    if (intent.leftStrike) {
      requestedAttack = 'left_strike';
      requestedSource = 'left_strike';
    } else if (intent.rightStrike) {
      requestedAttack = 'right_strike';
      requestedSource = 'right_strike';
    } else if (intent.kick) {
      requestedAttack = 'kick';
      requestedSource = 'kick';
    }

    if (requestedAttack) {
      if (f.comboCount >= 2 && f.attackCooldowns.finisher <= 0) {
        requestedAttack = 'finisher';
      }
      if (f.attackCooldowns[requestedAttack] <= 0) {
        const spec = ATTACK_SPECS[requestedAttack];
        f.action = requestedAttack;
        f.actionTime = 0;
        f.actionDuration = spec.windup + spec.active + spec.recovery;
        f.attackCooldowns[requestedAttack] = spec.cooldown;
        f.hasHitThisSwing = false;
        f.blockActive = false;
        f.vx = 0;
        f.facing = other.x >= f.x ? 1 : -1;
        if (f.id === 'player') result.playerConsumedAction = requestedSource;

        audio.playSlash(requestedAttack === 'finisher' || requestedAttack === 'right_strike');
        result.slashColors[f.id] = spec.slashColor;
        if (requestedAttack === 'finisher') {
          result.callout = {
            id: this.calloutId++,
            text: 'SHADOW FINISHER',
            tone: 'amber',
            side: f.id,
          };
        }
        return;
      }
    }

    // 3. Defensive Block
    if (intent.blockHeld) {
      f.action = 'block';
      f.blockActive = true;
      f.vx = 0;
      return;
    }
    f.blockActive = false;

    // 4. Sideways movement
    if (Math.abs(intent.moveAxis) > 0.12) {
      f.action = 'move';
      f.vx = intent.moveAxis * moveSpeed;
      f.x += f.vx * dt;
    } else {
      f.action = 'idle';
      f.vx = 0;
    }
  }

  private resolveAttackHit(
    attacker: FighterRuntimeState,
    defender: FighterRuntimeState,
    stats: MatchStats,
    audio: AudioManager,
    vfx: CombatVFX,
    result: CombatFrameResult,
    attackerTuning: WarriorCombatTuning,
    defenderTuning: WarriorCombatTuning
  ): void {
    if (
      attacker.action !== 'left_strike' &&
      attacker.action !== 'right_strike' &&
      attacker.action !== 'kick' &&
      attacker.action !== 'finisher'
    ) {
      return;
    }
    if (attacker.hasHitThisSwing || defender.hp <= 0) return;

    const spec = ATTACK_SPECS[attacker.action];
    if (attacker.actionTime < spec.windup || attacker.actionTime > spec.windup + spec.active) {
      return;
    }

    const dx = defender.x - attacker.x;
    const facingCorrect = Math.sign(dx || attacker.facing) === attacker.facing;
    if (!facingCorrect || Math.abs(dx) > spec.range) return;

    // Mark swing resolved so a single swing never double-hits
    attacker.hasHitThisSwing = true;

    // Dodge invulnerability window (first 78% of dodge animation)
    if (defender.action === 'dodge' && defender.actionTime < defender.actionDuration * 0.78) {
      audio.playDodge();
      vfx.spawnBurst(defender.x, 1.05, 0.15, 0x7dd3fc, 12, 3.0, false);
      if (defender.id === 'player') stats.dodgesPerformed++;
      result.callout = {
        id: this.calloutId++,
        text: 'EVADED',
        tone: 'sky',
        side: defender.id,
      };
      return;
    }

    const impactX = (attacker.x + defender.x) * 0.5 + attacker.facing * 0.18;
    const impactY = attacker.action === 'kick' ? 1.05 : 1.32;

    const tuningScale = attackerTuning.damageMult / Math.max(0.75, defenderTuning.defenseMult);

    // Defensive block reduces damage by 80% and negates hitstun
    const defenderBlocking = defender.action === 'block' && defender.facing !== attacker.facing;
    if (defenderBlocking) {
      const chipDamage = Math.max(2, Math.round(spec.damage * 0.2 * tuningScale));
      defender.hp = Math.max(0, defender.hp - chipDamage);
      defender.x += attacker.facing * spec.knockback * 0.45;
      audio.playBlockClang();
      vfx.spawnBurst(impactX, impactY, 0.2, 0xfbbf24, 18, 4.8, true);
      result.hitstopTriggered = Math.max(result.hitstopTriggered, 0.032);
      result.shakeTriggered = Math.max(result.shakeTriggered, spec.shake * 0.55);

      if (defender.id === 'player') {
        stats.blocksPerformed++;
      }
      result.callout = {
        id: this.calloutId++,
        text: 'BLOCKED',
        tone: 'amber',
        side: defender.id,
      };
      return;
    }

    // Clean hit!
    const isFinisher = attacker.action === 'finisher';
    const comboBonus = attacker.comboCount > 0 && !isFinisher ? Math.min(4, attacker.comboCount * 2) : 0;
    const finalDamage = Math.max(4, Math.round((spec.damage + comboBonus) * tuningScale));

    defender.hp = Math.max(0, defender.hp - finalDamage);
    defender.flashTimer = 0.22;
    defender.comboCount = 0;
    defender.comboTimer = 0;

    attacker.comboCount = isFinisher ? 0 : attacker.comboCount + 1;
    attacker.comboTimer = isFinisher ? 0 : 1.7;

    if (attacker.id === 'player') {
      stats.strikesLanded++;
      stats.damageDealt += finalDamage;
      if (isFinisher) stats.finishersLanded++;
      const effectiveCombo = isFinisher ? 3 : attacker.comboCount;
      if (effectiveCombo > stats.maxCombo) stats.maxCombo = effectiveCombo;
    } else {
      result.playerTookHit = true;
    }

    if (defender.hp <= 0) {
      defender.action = 'knockdown';
      defender.actionTime = 0;
      defender.actionDuration = 1.6;
      defender.vx = attacker.facing * 2.4;
      audio.playHit(true);
      audio.playTaikoGong(true);
      vfx.spawnBurst(impactX, impactY, 0.2, 0xf87171, 30, 6.2, true);
      result.hitstopTriggered = Math.max(result.hitstopTriggered, 0.14);
      result.shakeTriggered = Math.max(result.shakeTriggered, 0.52);
    } else {
      defender.action = 'hitstun';
      defender.actionTime = 0;
      defender.actionDuration = spec.hitstun;
      defender.vx = attacker.facing * spec.knockback * 3.1;
      if (isFinisher) {
        audio.playFinisherImpact();
      } else {
        audio.playHit(attacker.action === 'right_strike');
        if (attacker.comboCount >= 2) {
          audio.playComboChime(attacker.comboCount);
        }
      }
      vfx.spawnBurst(
        impactX,
        impactY,
        0.2,
        isFinisher ? 0xf59e0b : 0xf87171,
        isFinisher ? 28 : 16,
        isFinisher ? 5.8 : 4.2,
        isFinisher || attacker.action === 'right_strike'
      );
      result.hitstopTriggered = Math.max(result.hitstopTriggered, spec.hitstop);
      result.shakeTriggered = Math.max(result.shakeTriggered, spec.shake);

      if (isFinisher) {
        result.callout = {
          id: this.calloutId++,
          text: 'CRITICAL FINISHER',
          tone: 'amber',
          side: attacker.id,
        };
      } else if (attacker.comboCount >= 2) {
        result.callout = {
          id: this.calloutId++,
          text: `${attacker.comboCount} HIT COMBO`,
          tone: 'crimson',
          side: attacker.id,
        };
      }
    }
  }
}
