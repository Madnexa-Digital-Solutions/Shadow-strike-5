import {
  AttackSpec,
  Difficulty,
  DIFFICULTY_PROFILES,
  FighterRuntimeState,
  PlayerInputIntent,
} from './types';

type AITactic = 'approach' | 'pressure' | 'space' | 'retreat' | 'defend';

export class AIOpponent {
  private tactic: AITactic = 'approach';
  private tacticTimer = 0.6;
  private attackThinkTimer = 0.55;
  private reactionDelay = 0;
  private reactedToPlayerSwing = false;
  private holdBlockTimer = 0;
  private pendingComboCount = 0;

  public reset(): void {
    this.tactic = 'approach';
    this.tacticTimer = 0.5;
    this.attackThinkTimer = 0.7;
    this.reactionDelay = 0;
    this.reactedToPlayerSwing = false;
    this.holdBlockTimer = 0;
    this.pendingComboCount = 0;
  }

  public update(
    ai: FighterRuntimeState,
    player: FighterRuntimeState,
    difficulty: Difficulty,
    dt: number
  ): PlayerInputIntent {
    const profile = DIFFICULTY_PROFILES[difficulty];
    const dist = Math.abs(player.x - ai.x);
    const dirToPlayer = player.x >= ai.x ? 1 : -1;

    const intent: PlayerInputIntent = {
      moveAxis: 0,
      blockHeld: false,
      leftStrike: false,
      rightStrike: false,
      kick: false,
      dodge: false,
      activeGesture: 'Neutral',
    };

    // Count down timers
    this.tacticTimer -= dt;
    this.attackThinkTimer -= dt;
    if (this.holdBlockTimer > 0) {
      this.holdBlockTimer -= dt;
    }

    const playerIsAttacking =
      player.action === 'left_strike' ||
      player.action === 'right_strike' ||
      player.action === 'kick' ||
      player.action === 'finisher';

    // Reactive defense when player swings within threat range
    if (playerIsAttacking && dist < 3.1) {
      if (!this.reactedToPlayerSwing) {
        this.reactionDelay += dt;
        if (this.reactionDelay >= profile.reactionTime) {
          this.reactedToPlayerSwing = true;
          const roll = Math.random();
          if (roll < profile.dodgeChance && ai.dodgeCooldown <= 0) {
            intent.dodge = true;
            this.tactic = 'pressure';
            this.tacticTimer = 0.55;
            return intent;
          } else if (roll < profile.dodgeChance + profile.blockChance) {
            this.holdBlockTimer = 0.36 + Math.random() * 0.2;
          }
        }
      }
    } else {
      this.reactedToPlayerSwing = false;
      this.reactionDelay = 0;
    }

    if (this.holdBlockTimer > 0) {
      intent.blockHeld = true;
      return intent;
    }

    // Re-evaluate high-level tactic periodically
    if (this.tacticTimer <= 0) {
      const r = Math.random();
      if (dist > 2.65) {
        this.tactic = 'approach';
        this.tacticTimer = 0.45 + Math.random() * 0.45;
      } else if (ai.hp < 32 && r < 0.25) {
        this.tactic = 'retreat';
        this.tacticTimer = 0.42 + Math.random() * 0.3;
      } else if (r < profile.aggression) {
        this.tactic = 'pressure';
        this.tacticTimer = 0.55 + Math.random() * 0.65;
      } else if (r < profile.aggression + 0.22) {
        this.tactic = 'space';
        this.tacticTimer = 0.45 + Math.random() * 0.4;
      } else {
        this.tactic = 'defend';
        this.tacticTimer = 0.4 + Math.random() * 0.35;
      }
    }

    // Movement selection based on tactic and optimal strike spacing
    const idealDist = 2.05;
    if (this.tactic === 'approach' || this.tactic === 'pressure') {
      if (dist > idealDist) {
        intent.moveAxis = dirToPlayer;
      } else if (dist < 1.45) {
        intent.moveAxis = -dirToPlayer * 0.5;
      }
    } else if (this.tactic === 'retreat') {
      intent.moveAxis = -dirToPlayer;
      if (dist > 3.8) this.tactic = 'space';
    } else if (this.tactic === 'space') {
      if (dist < 2.2) {
        intent.moveAxis = -dirToPlayer * 0.7;
      } else if (dist > 3.15) {
        intent.moveAxis = dirToPlayer * 0.7;
      }
    } else if (this.tactic === 'defend') {
      if (dist < 2.6) {
        intent.blockHeld = true;
      } else {
        intent.moveAxis = dirToPlayer * 0.5;
      }
    }

    // Execute combo follow-up or tactical strike when in range
    const canAct = ai.action === 'idle' || ai.action === 'move';
    if (canAct && dist <= 2.55 && this.attackThinkTimer <= 0) {
      const chosen = this.chooseAttack(ai, dist, profile.comboChance);
      if (chosen === 'left_strike') intent.leftStrike = true;
      else if (chosen === 'right_strike') intent.rightStrike = true;
      else if (chosen === 'kick') intent.kick = true;

      // Chain follow-up strike quickly if combo roll succeeds
      if (this.pendingComboCount > 0) {
        this.pendingComboCount--;
        this.attackThinkTimer = 0.24 * profile.attackCooldownMult;
      } else if (Math.random() < profile.comboChance) {
        this.pendingComboCount = 1 + (Math.random() < profile.comboChance * 0.7 ? 1 : 0);
        this.attackThinkTimer = 0.26 * profile.attackCooldownMult;
      } else {
        this.attackThinkTimer = (0.58 + Math.random() * 0.65) * profile.attackCooldownMult;
      }
    }

    return intent;
  }

  private chooseAttack(
    ai: FighterRuntimeState,
    dist: number,
    comboChance: number
  ): AttackSpec['id'] | null {
    // Prefer finisher trigger if already on 2-hit combo
    if (ai.comboCount >= 2 && ai.attackCooldowns.right_strike <= 0) {
      return 'right_strike';
    }
    const r = Math.random();
    if (dist < 2.1 && r < 0.34 && ai.attackCooldowns.left_strike <= 0) {
      return 'left_strike';
    }
    if (r < 0.72 && ai.attackCooldowns.right_strike <= 0) {
      return 'right_strike';
    }
    if (ai.attackCooldowns.kick <= 0 && (dist < 2.35 || r < 0.5 + comboChance * 0.3)) {
      return 'kick';
    }
    if (ai.attackCooldowns.left_strike <= 0) return 'left_strike';
    if (ai.attackCooldowns.right_strike <= 0) return 'right_strike';
    return null;
  }
}
