import { GestureLabel, PlayerInputIntent, TrainingControlKey } from './types';

export interface MotionCommand {
  moveAxis: number;
  blockHeld: boolean;
  leftStrike: boolean;
  rightStrike: boolean;
  kick: boolean;
  dodge: boolean;
  activeGesture: GestureLabel;
}

export type ConsumedActionType = 'left_strike' | 'right_strike' | 'kick' | 'dodge' | null;

// 180ms input buffer ensures punches/kicks/dodges triggered near the end of recovery
// or hitstun fire cleanly on the first free frame instead of being dropped.
const INPUT_BUFFER_SECONDS = 0.18;

function isTypingTarget(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false;
  const tag = target.tagName;
  return (
    tag === 'INPUT' ||
    tag === 'TEXTAREA' ||
    tag === 'SELECT' ||
    target.isContentEditable
  );
}

export class CharacterController {
  private keysDown = new Set<string>();
  private keyboardGameplayEnabled = false;
  private leftBuffer = 0;
  private rightBuffer = 0;
  private kickBuffer = 0;
  private dodgeBuffer = 0;
  private lastKeyGesture: GestureLabel = 'Neutral';
  private keyGestureTimer = 0;

  private motionState: MotionCommand = {
    moveAxis: 0,
    blockHeld: false,
    leftStrike: false,
    rightStrike: false,
    kick: false,
    dodge: false,
    activeGesture: 'Neutral',
  };

  private onPauseToggle?: () => void;

  constructor(onPauseToggle?: () => void) {
    this.onPauseToggle = onPauseToggle;
    window.addEventListener('keydown', this.handleKeyDown);
    window.addEventListener('keyup', this.handleKeyUp);
    window.addEventListener('blur', this.handleBlur);
  }

  public setKeyboardGameplayEnabled(enabled: boolean): void {
    this.keyboardGameplayEnabled = enabled;
    if (!enabled) {
      this.keysDown.clear();
      this.resetBuffers();
    }
  }

  private handleKeyDown = (e: KeyboardEvent): void => {
    // Never capture gameplay keys while typing in a text input or outside training/combat
    if (isTypingTarget(e.target) || !this.keyboardGameplayEnabled) {
      return;
    }

    const code = e.code;
    if (
      code === 'Space' ||
      code === 'ArrowLeft' ||
      code === 'ArrowRight' ||
      code === 'ArrowUp' ||
      code === 'ArrowDown'
    ) {
      e.preventDefault();
    }

    if (!e.repeat) {
      if (code === 'Escape' || code === 'KeyP') {
        this.onPauseToggle?.();
        return;
      }
      if (code === 'KeyJ') {
        this.leftBuffer = INPUT_BUFFER_SECONDS;
        this.lastKeyGesture = 'Left Strike';
        this.keyGestureTimer = 0.35;
      } else if (code === 'KeyK') {
        this.rightBuffer = INPUT_BUFFER_SECONDS;
        this.lastKeyGesture = 'Right Strike';
        this.keyGestureTimer = 0.35;
      } else if (code === 'KeyL') {
        this.kickBuffer = INPUT_BUFFER_SECONDS;
        this.lastKeyGesture = 'Kick';
        this.keyGestureTimer = 0.35;
      } else if (
        code === 'KeyS' ||
        code === 'ShiftLeft' ||
        code === 'ShiftRight' ||
        code === 'ArrowDown'
      ) {
        this.dodgeBuffer = INPUT_BUFFER_SECONDS;
        this.lastKeyGesture = 'Dodge';
        this.keyGestureTimer = 0.35;
      }
    }

    this.keysDown.add(code);
  };

  private handleKeyUp = (e: KeyboardEvent): void => {
    this.keysDown.delete(e.code);
  };

  private handleBlur = (): void => {
    this.keysDown.clear();
  };

  public pushMotionCommand(cmd: MotionCommand): void {
    this.motionState.moveAxis = cmd.moveAxis;
    this.motionState.blockHeld = cmd.blockHeld;
    this.motionState.activeGesture = cmd.activeGesture;
    if (cmd.leftStrike) this.leftBuffer = INPUT_BUFFER_SECONDS;
    if (cmd.rightStrike) this.rightBuffer = INPUT_BUFFER_SECONDS;
    if (cmd.kick) this.kickBuffer = INPUT_BUFFER_SECONDS;
    if (cmd.dodge) this.dodgeBuffer = INPUT_BUFFER_SECONDS;
  }

  public acknowledgeAction(action: ConsumedActionType): void {
    if (action === 'left_strike') this.leftBuffer = 0;
    else if (action === 'right_strike') this.rightBuffer = 0;
    else if (action === 'kick') this.kickBuffer = 0;
    else if (action === 'dodge') this.dodgeBuffer = 0;
  }

  public clearMotion(): void {
    this.motionState = {
      moveAxis: 0,
      blockHeld: false,
      leftStrike: false,
      rightStrike: false,
      kick: false,
      dodge: false,
      activeGesture: 'Neutral',
    };
  }

  public resetBuffers(): void {
    this.leftBuffer = 0;
    this.rightBuffer = 0;
    this.kickBuffer = 0;
    this.dodgeBuffer = 0;
    this.keyGestureTimer = 0;
    this.lastKeyGesture = 'Neutral';
  }

  /**
   * Returns currently active logical control keys for live Training Arena highlighting.
   */
  public getActiveTrainingKeys(): TrainingControlKey[] {
    const active: TrainingControlKey[] = [];
    if (this.keysDown.has('KeyA') || this.keysDown.has('ArrowLeft')) active.push('move_left');
    if (this.keysDown.has('KeyD') || this.keysDown.has('ArrowRight')) active.push('move_right');
    if (this.keysDown.has('KeyJ') || this.leftBuffer > 0) active.push('left_strike');
    if (this.keysDown.has('KeyK') || this.rightBuffer > 0) active.push('right_strike');
    if (this.keysDown.has('KeyL') || this.kickBuffer > 0) active.push('kick');
    if (
      this.keysDown.has('Space') ||
      this.keysDown.has('KeyW') ||
      this.keysDown.has('ArrowUp')
    ) {
      active.push('block');
    }
    if (
      this.keysDown.has('KeyS') ||
      this.keysDown.has('ShiftLeft') ||
      this.keysDown.has('ShiftRight') ||
      this.keysDown.has('ArrowDown') ||
      this.dodgeBuffer > 0
    ) {
      active.push('dodge');
    }
    return active;
  }

  public consumeIntent(dt: number, webcamEnabled: boolean): PlayerInputIntent {
    if (this.keyGestureTimer > 0) {
      this.keyGestureTimer = Math.max(0, this.keyGestureTimer - dt);
      if (this.keyGestureTimer === 0) this.lastKeyGesture = 'Neutral';
    }

    let keyMove = 0;
    if (this.keysDown.has('KeyA') || this.keysDown.has('ArrowLeft')) keyMove -= 1;
    if (this.keysDown.has('KeyD') || this.keysDown.has('ArrowRight')) keyMove += 1;

    const keyBlock =
      this.keysDown.has('Space') || this.keysDown.has('KeyW') || this.keysDown.has('ArrowUp');

    const moveAxis = keyMove !== 0 ? keyMove : webcamEnabled ? this.motionState.moveAxis : 0;
    const blockHeld = keyBlock || (webcamEnabled && this.motionState.blockHeld);

    let activeGesture: GestureLabel = 'Neutral';
    if (this.keyGestureTimer > 0) {
      activeGesture = this.lastKeyGesture;
    } else if (keyBlock) {
      activeGesture = 'Block';
    } else if (keyMove < 0) {
      activeGesture = 'Step Left';
    } else if (keyMove > 0) {
      activeGesture = 'Step Right';
    } else if (webcamEnabled) {
      activeGesture = this.motionState.activeGesture;
    }

    const intent: PlayerInputIntent = {
      moveAxis,
      blockHeld,
      leftStrike: this.leftBuffer > 0,
      rightStrike: this.rightBuffer > 0,
      kick: this.kickBuffer > 0,
      dodge: this.dodgeBuffer > 0,
      activeGesture,
    };

    // Decay buffers smoothly by frame dt (acknowledged actions clear immediately)
    this.leftBuffer = Math.max(0, this.leftBuffer - dt);
    this.rightBuffer = Math.max(0, this.rightBuffer - dt);
    this.kickBuffer = Math.max(0, this.kickBuffer - dt);
    this.dodgeBuffer = Math.max(0, this.dodgeBuffer - dt);

    return intent;
  }

  public dispose(): void {
    window.removeEventListener('keydown', this.handleKeyDown);
    window.removeEventListener('keyup', this.handleKeyUp);
    window.removeEventListener('blur', this.handleBlur);
  }
}
