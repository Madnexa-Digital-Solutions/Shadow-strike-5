import { NormalizedLandmark } from '@mediapipe/tasks-vision';
import { MotionCommand } from './CharacterController';
import { VisionDetectionFrame } from './PoseDetector';
import { GameplaySettings } from './settings';
import { GestureLabel } from './types';

interface LandmarkSample {
  t: number;
  shoulderSpan: number;
  centerX: number;
  shoulderY: number;
  hipY: number;
  lWristX: number;
  lWristY: number;
  lWristZ: number;
  lExt: number;
  lElbowAngle: number;
  lVis: number;
  rWristX: number;
  rWristY: number;
  rWristZ: number;
  rExt: number;
  rElbowAngle: number;
  rVis: number;
  lKneeY: number;
  lKneeVis: number;
  rKneeY: number;
  rKneeVis: number;
}

/**
 * Computes the interior angle at joint B (shoulder -> elbow -> wrist) in degrees (0..180).
 * Straight extended arm ≈ 165-180°, bent boxing guard ≈ 50-115°.
 */
function computeJointAngleDeg(
  ax: number,
  ay: number,
  az: number,
  bx: number,
  by: number,
  bz: number,
  cx: number,
  cy: number,
  cz: number
): number {
  const v1x = ax - bx;
  const v1y = ay - by;
  const v1z = (az - bz) * 0.45;
  const v2x = cx - bx;
  const v2y = cy - by;
  const v2z = (cz - bz) * 0.45;
  const len1 = Math.hypot(v1x, v1y, v1z);
  const len2 = Math.hypot(v2x, v2y, v2z);
  if (len1 < 1e-4 || len2 < 1e-4) return 110;
  const cos = Math.max(-1, Math.min(1, (v1x * v2x + v1y * v2y + v1z * v2z) / (len1 * len2)));
  return (Math.acos(cos) * 180) / Math.PI;
}

export class MovementRecognizer {
  private history: LandmarkSample[] = [];
  private baselineCenterX: number | null = null;
  private baselineShoulderY: number | null = null;
  private smoothShoulderSpan = 0.24;
  private calibrated = false;
  private calibrationFrames = 0;
  private accumCenterX = 0;
  private accumShoulderY = 0;

  // Responsive lightly-smoothed wrist positions
  private smoothLWristX = 0;
  private smoothLWristY = 0;
  private smoothLWristZ = 0;
  private smoothRWristX = 0;
  private smoothRWristY = 0;
  private smoothRWristZ = 0;
  private hasSmoothInit = false;

  // Retraction & cooldown guards prevent static extended arms from repeating attacks,
  // while elbow-bend + pull-back detection ensures normal punches ALWAYS re-arm cleanly.
  private leftArmed = true;
  private rightArmed = true;
  private leftPeakExt = 0;
  private rightPeakExt = 0;
  private dodgeArmed = true;
  private kickArmed = true;

  private lastLeftPunchT = -10;
  private lastRightPunchT = -10;
  private lastDodgeT = -10;
  private lastKickT = -10;
  private lastValidPoseT = -10;

  private smoothedMoveAxis = 0;
  private blockHoldFrames = 0;
  private gestureBanner: GestureLabel = 'Neutral';
  private gestureBannerUntil = 0;
  private lastResponsivenessMs = 62;

  private settings: GameplaySettings = {
    webcamSensitivity: 1.0,
    punchSensitivity: 1.0,
    movementSensitivity: 1.0,
    gestureCooldownMs: 360,
    mirrorPreview: true,
    showDiagnostics: false,
  };

  public applySettings(settings: GameplaySettings): void {
    this.settings = { ...settings };
  }

  public isCalibrated(): boolean {
    return this.calibrated;
  }

  public getBaselineCenterX(): number | null {
    return this.baselineCenterX;
  }

  public getResponsivenessMs(): number {
    return Math.round(this.lastResponsivenessMs);
  }

  public resetActionLocks(): void {
    this.leftArmed = true;
    this.rightArmed = true;
    this.leftPeakExt = 0;
    this.rightPeakExt = 0;
    this.dodgeArmed = true;
    this.kickArmed = true;
    this.blockHoldFrames = 0;
    this.smoothedMoveAxis = 0;
  }

  public recalibrate(): void {
    this.calibrated = false;
    this.calibrationFrames = 0;
    this.accumCenterX = 0;
    this.accumShoulderY = 0;
    this.baselineCenterX = null;
    this.baselineShoulderY = null;
    this.hasSmoothInit = false;
    this.history.length = 0;
    this.resetActionLocks();
  }

  public process(frame: VisionDetectionFrame): MotionCommand {
    const t = frame.timestampMs / 1000;
    const pose = frame.poseLandmarks;

    const fallback: MotionCommand = {
      moveAxis: 0,
      blockHeld: false,
      leftStrike: false,
      rightStrike: false,
      kick: false,
      dodge: false,
      activeGesture: t < this.gestureBannerUntil ? this.gestureBanner : 'Neutral',
    };

    // Graceful temporary landmark dropout handling (coast smoothly for 240ms, never misfire)
    if (!pose || pose.length < 17 || frame.confidence < 0.24) {
      const lostFor = t - this.lastValidPoseT;
      if (lostFor < 0.24) {
        this.smoothedMoveAxis *= 0.85;
        fallback.moveAxis = Math.abs(this.smoothedMoveAxis) > 0.08 ? this.smoothedMoveAxis : 0;
        fallback.blockHeld = this.blockHoldFrames >= 2;
      } else {
        this.smoothedMoveAxis = 0;
        this.blockHoldFrames = 0;
        this.history.length = 0;
        this.hasSmoothInit = false;
      }
      return fallback;
    }

    const lShoulder = pose[11];
    const rShoulder = pose[12];
    const lElbow = pose[13];
    const rElbow = pose[14];
    const lWrist = pose[15];
    const rWrist = pose[16];
    const lHip = pose[23];
    const rHip = pose[24];
    const lKnee = pose[25];
    const rKnee = pose[26];

    if (!lShoulder || !rShoulder || !lWrist || !rWrist) return fallback;
    if ((lShoulder.visibility ?? 1) < 0.3 || (rShoulder.visibility ?? 1) < 0.3) return fallback;

    this.lastValidPoseT = t;

    const rawSpan = Math.max(
      0.08,
      Math.hypot(lShoulder.x - rShoulder.x, lShoulder.y - rShoulder.y)
    );
    this.smoothShoulderSpan = this.hasSmoothInit
      ? this.smoothShoulderSpan * 0.84 + rawSpan * 0.16
      : rawSpan;
    const shoulderSpan = this.smoothShoulderSpan;

    const centerX = (lShoulder.x + rShoulder.x) * 0.5;
    const shoulderY = (lShoulder.y + rShoulder.y) * 0.5;
    const hipY =
      lHip && rHip && (lHip.visibility ?? 0) > 0.35 && (rHip.visibility ?? 0) > 0.35
        ? (lHip.y + rHip.y) * 0.5
        : shoulderY + shoulderSpan * 1.45;

    // Fast 8-frame auto-calibration (~0.3s)
    if (!this.calibrated) {
      this.accumCenterX += centerX;
      this.accumShoulderY += shoulderY;
      this.calibrationFrames++;
      this.baselineCenterX = this.accumCenterX / this.calibrationFrames;
      this.baselineShoulderY = this.accumShoulderY / this.calibrationFrames;
      if (this.calibrationFrames >= 8) {
        this.calibrated = true;
      }
    }

    // Minimal lag smoothing on wrists (alpha = 0.82 keeps punch velocity sharp)
    if (!this.hasSmoothInit) {
      this.smoothLWristX = lWrist.x;
      this.smoothLWristY = lWrist.y;
      this.smoothLWristZ = lWrist.z;
      this.smoothRWristX = rWrist.x;
      this.smoothRWristY = rWrist.y;
      this.smoothRWristZ = rWrist.z;
      this.hasSmoothInit = true;
    } else {
      const alpha = 0.82;
      this.smoothLWristX += (lWrist.x - this.smoothLWristX) * alpha;
      this.smoothLWristY += (lWrist.y - this.smoothLWristY) * alpha;
      this.smoothLWristZ += (lWrist.z - this.smoothLWristZ) * alpha;
      this.smoothRWristX += (rWrist.x - this.smoothRWristX) * alpha;
      this.smoothRWristY += (rWrist.y - this.smoothRWristY) * alpha;
      this.smoothRWristZ += (rWrist.z - this.smoothRWristZ) * alpha;
    }

    // 2D + moderate Z extension distance normalized by shoulderSpan
    const lExt =
      Math.hypot(
        this.smoothLWristX - lShoulder.x,
        this.smoothLWristY - lShoulder.y,
        (this.smoothLWristZ - lShoulder.z) * 0.45
      ) / shoulderSpan;
    const rExt =
      Math.hypot(
        this.smoothRWristX - rShoulder.x,
        this.smoothRWristY - rShoulder.y,
        (this.smoothRWristZ - rShoulder.z) * 0.45
      ) / shoulderSpan;

    const lElbowAngle = lElbow
      ? computeJointAngleDeg(
          lShoulder.x,
          lShoulder.y,
          lShoulder.z,
          lElbow.x,
          lElbow.y,
          lElbow.z,
          this.smoothLWristX,
          this.smoothLWristY,
          this.smoothLWristZ
        )
      : 110;
    const rElbowAngle = rElbow
      ? computeJointAngleDeg(
          rShoulder.x,
          rShoulder.y,
          rShoulder.z,
          rElbow.x,
          rElbow.y,
          rElbow.z,
          this.smoothRWristX,
          this.smoothRWristY,
          this.smoothRWristZ
        )
      : 110;

    const sample: LandmarkSample = {
      t,
      shoulderSpan,
      centerX,
      shoulderY,
      hipY,
      lWristX: this.smoothLWristX,
      lWristY: this.smoothLWristY,
      lWristZ: this.smoothLWristZ,
      lExt,
      lElbowAngle,
      lVis: lWrist.visibility ?? 1,
      rWristX: this.smoothRWristX,
      rWristY: this.smoothRWristY,
      rWristZ: this.smoothRWristZ,
      rExt,
      rElbowAngle,
      rVis: rWrist.visibility ?? 1,
      lKneeY: lKnee ? lKnee.y : 1.5,
      lKneeVis: lKnee?.visibility ?? 0,
      rKneeY: rKnee ? rKnee.y : 1.5,
      rKneeVis: rKnee?.visibility ?? 0,
    };

    this.history.push(sample);
    while (this.history.length > 12 || (this.history.length > 2 && t - this.history[0].t > 0.28)) {
      this.history.shift();
    }

    // Look back ~65-100ms for a clean, low-latency punch velocity delta
    let prev = this.history[0];
    for (let i = this.history.length - 2; i >= 0; i--) {
      if (t - this.history[i].t >= 0.065) {
        prev = this.history[i];
        break;
      }
    }
    const dt = Math.max(0.032, t - prev.t);
    this.lastResponsivenessMs = dt * 1000 + frame.inferenceMs;

    // Velocity features for both arms (handles sideways swings AND straight punches toward webcam)
    const lSpeed2D =
      Math.hypot(sample.lWristX - prev.lWristX, sample.lWristY - prev.lWristY) /
      (shoulderSpan * dt);
    const lZVel = (prev.lWristZ - sample.lWristZ) / (shoulderSpan * dt);
    const lExtVel = (sample.lExt - prev.lExt) / dt;
    // Elbow snap rate: 180 deg/s -> 1.0 unit (huge signal when punching straight toward camera!)
    const lElbowSnap = Math.max(0, (sample.lElbowAngle - prev.lElbowAngle) / (150 * dt));

    const rSpeed2D =
      Math.hypot(sample.rWristX - prev.rWristX, sample.rWristY - prev.rWristY) /
      (shoulderSpan * dt);
    const rZVel = (prev.rWristZ - sample.rWristZ) / (shoulderSpan * dt);
    const rExtVel = (sample.rExt - prev.rExt) / dt;
    const rElbowSnap = Math.max(0, (sample.rElbowAngle - prev.rElbowAngle) / (150 * dt));

    const fistBoost = this.estimateFistFactor(frame.handLandmarks);

    // Sensitivity safely bounded so normal breathing/sway never triggers strikes
    const sensScale = Math.max(
      0.68,
      Math.min(1.42, this.settings.webcamSensitivity * this.settings.punchSensitivity)
    );
    const cooldownSec = Math.max(0.3, Math.min(0.6, this.settings.gestureCooldownMs / 1000));

    // 1. Crouch Dodge: Downward shoulder drop relative to standing baseline
    let dodge = false;
    if (this.baselineShoulderY !== null) {
      const crouchDrop = (shoulderY - this.baselineShoulderY) / shoulderSpan;
      const crouchVel = (sample.shoulderY - prev.shoulderY) / (shoulderSpan * dt);

      if (!this.dodgeArmed && crouchDrop < 0.12) {
        this.dodgeArmed = true;
      }

      const dodgeDropThreshold = Math.max(0.18, 0.24 / Math.sqrt(this.settings.webcamSensitivity));
      if (
        this.dodgeArmed &&
        crouchDrop > dodgeDropThreshold &&
        crouchVel > 0.34 &&
        t - this.lastDodgeT > Math.max(0.62, cooldownSec * 1.65)
      ) {
        dodge = true;
        this.dodgeArmed = false;
        this.lastDodgeT = t;
        this.blockHoldFrames = 0;
        this.setBanner('Dodge', t, 0.42);
      }

      // Only gently track standing height when truly upright (never drift down during a crouch)
      if (Math.abs(crouchDrop) < 0.09 && this.blockHoldFrames === 0) {
        this.baselineShoulderY = this.baselineShoulderY * 0.994 + shoulderY * 0.006;
      }
    }

    // 2. Velocity + Elbow-Snap + Retraction Left & Right Punches
    // Evaluated BEFORE block suppression so punching out of a raised guard ALWAYS works!
    let leftStrike = false;
    let rightStrike = false;

    const lPunchScore =
      lSpeed2D * 0.68 +
      Math.max(0, lZVel) * 0.72 +
      Math.max(0, lExtVel) * 0.8 +
      lElbowSnap * 0.85 +
      fistBoost * 0.2;
    const rPunchScore =
      rSpeed2D * 0.68 +
      Math.max(0, rZVel) * 0.72 +
      Math.max(0, rExtVel) * 0.8 +
      rElbowSnap * 0.85 +
      fistBoost * 0.2;

    // Track peak extension while disarmed, and re-arm reliably on ANY genuine retraction:
    // - Pulling wrist back (negative extVel or zVel)
    // - Bending elbow back toward guard (< 134°)
    // - Returning wrist closer than peak extension
    // Holding an arm rigidly straight out (elbow >= 145° & no pull-back) NEVER re-arms or repeats!
    if (!this.leftArmed) {
      this.leftPeakExt = Math.max(this.leftPeakExt, sample.lExt);
      const pulledBack = lExtVel < -0.55 || lZVel < -0.65;
      const elbowBent = sample.lElbowAngle < 134;
      const retractedFromPeak = sample.lExt < this.leftPeakExt - 0.16;
      const relaxedNearBody = sample.lExt < 1.32 && lSpeed2D < 1.2;
      if (pulledBack || elbowBent || retractedFromPeak || relaxedNearBody) {
        this.leftArmed = true;
      }
    }
    if (!this.rightArmed) {
      this.rightPeakExt = Math.max(this.rightPeakExt, sample.rExt);
      const pulledBack = rExtVel < -0.55 || rZVel < -0.65;
      const elbowBent = sample.rElbowAngle < 134;
      const retractedFromPeak = sample.rExt < this.rightPeakExt - 0.16;
      const relaxedNearBody = sample.rExt < 1.32 && rSpeed2D < 1.2;
      if (pulledBack || elbowBent || retractedFromPeak || relaxedNearBody) {
        this.rightArmed = true;
      }
    }

    const punchThreshold = Math.max(1.25, 1.65 / sensScale);
    const minImpulse = Math.max(0.75, 1.0 / sensScale);

    if (!dodge) {
      const leftHasImpulse =
        lSpeed2D > minImpulse || lZVel > 0.85 || lExtVel > 0.75 || lElbowSnap > 0.65;
      const rightHasImpulse =
        rSpeed2D > minImpulse || rZVel > 0.85 || rExtVel > 0.75 || rElbowSnap > 0.65;

      const leftReady =
        this.leftArmed &&
        t - this.lastLeftPunchT > cooldownSec &&
        sample.lVis > 0.26 &&
        lPunchScore > punchThreshold &&
        leftHasImpulse;

      const rightReady =
        this.rightArmed &&
        t - this.lastRightPunchT > cooldownSec &&
        sample.rVis > 0.26 &&
        rPunchScore > punchThreshold &&
        rightHasImpulse;

      // Mirror-aware handedness: MediaPipe's landmark 15 is the user's anatomical left wrist,
      // landmark 16 is the user's anatomical right wrist.
      if (leftReady && rightReady) {
        if (lPunchScore >= rPunchScore) leftStrike = true;
        else rightStrike = true;
      } else if (leftReady) {
        leftStrike = true;
      } else if (rightReady) {
        rightStrike = true;
      }

      if (leftStrike) {
        this.leftArmed = false;
        this.leftPeakExt = sample.lExt;
        this.lastLeftPunchT = t;
        this.blockHoldFrames = 0;
        this.setBanner('Left Strike', t, 0.38);
      } else if (rightStrike) {
        this.rightArmed = false;
        this.rightPeakExt = sample.rExt;
        this.lastRightPunchT = t;
        this.blockHoldFrames = 0;
        this.setBanner('Right Strike', t, 0.38);
      }
    }

    // 3. Defensive Block: Both hands raised near chest/face & steady (immediately yields to strikes/dodges)
    const lRaised = sample.lWristY < shoulderY + shoulderSpan * 0.36 && sample.lVis > 0.3;
    const rRaised = sample.rWristY < shoulderY + shoulderSpan * 0.36 && sample.rVis > 0.3;
    const wristsNearGuard =
      Math.abs(sample.lWristX - centerX) < shoulderSpan * 1.15 &&
      Math.abs(sample.rWristX - centerX) < shoulderSpan * 1.15;
    const handsSteady =
      !leftStrike &&
      !rightStrike &&
      !dodge &&
      lPunchScore < punchThreshold * 0.88 &&
      rPunchScore < punchThreshold * 0.88 &&
      lSpeed2D < 2.2 &&
      rSpeed2D < 2.2;

    if (lRaised && rRaised && wristsNearGuard && handsSteady) {
      this.blockHoldFrames = Math.min(4, this.blockHoldFrames + 1);
    } else {
      this.blockHoldFrames = Math.max(0, this.blockHoldFrames - 2);
    }
    const blockHeld = this.blockHoldFrames >= 2;

    // 4. Optional Leg Kick Detection (confidence-gated when knees are visible in frame)
    let kick = false;
    if (!dodge && !leftStrike && !rightStrike) {
      const lKneeRiseVel =
        sample.lKneeVis > 0.45 && prev.lKneeVis > 0.45
          ? (prev.lKneeY - sample.lKneeY) / (shoulderSpan * dt)
          : 0;
      const rKneeRiseVel =
        sample.rKneeVis > 0.45 && prev.rKneeVis > 0.45
          ? (prev.rKneeY - sample.rKneeY) / (shoulderSpan * dt)
          : 0;

      const lKneeHigh = sample.lKneeVis > 0.45 && sample.lKneeY < hipY + shoulderSpan * 0.5;
      const rKneeHigh = sample.rKneeVis > 0.45 && sample.rKneeY < hipY + shoulderSpan * 0.5;

      if (!this.kickArmed && !lKneeHigh && !rKneeHigh) {
        this.kickArmed = true;
      }

      const kickVelThreshold = Math.max(1.05, 1.35 / Math.sqrt(sensScale));
      if (
        this.kickArmed &&
        t - this.lastKickT > Math.max(0.55, cooldownSec * 1.45) &&
        ((lKneeHigh && lKneeRiseVel > kickVelThreshold) ||
          (rKneeHigh && rKneeRiseVel > kickVelThreshold))
      ) {
        kick = true;
        this.kickArmed = false;
        this.lastKickT = t;
        this.blockHoldFrames = 0;
        this.setBanner('Kick', t, 0.42);
      }
    }

    // 5. Sideways Body Movement (mirrors naturally with preview setting)
    let targetMove = 0;
    if (this.baselineCenterX !== null && !blockHeld) {
      const dirSign = this.settings.mirrorPreview ? 1 : -1;
      const deltaX = ((this.baselineCenterX - centerX) * dirSign) / shoulderSpan;
      const deadzone = 0.13 / Math.sqrt(this.settings.movementSensitivity);
      if (Math.abs(deltaX) > deadzone) {
        const range = 0.44 / this.settings.movementSensitivity;
        const mag = Math.min(1, (Math.abs(deltaX) - deadzone) / Math.max(0.2, range));
        targetMove = Math.sign(deltaX) * mag;
      }
    }
    this.smoothedMoveAxis = this.smoothedMoveAxis * 0.52 + targetMove * 0.48;
    const moveAxis = Math.abs(this.smoothedMoveAxis) > 0.08 ? this.smoothedMoveAxis : 0;

    let activeGesture: GestureLabel = 'Neutral';
    if (t < this.gestureBannerUntil) {
      activeGesture = this.gestureBanner;
    } else if (blockHeld) {
      activeGesture = 'Block';
    } else if (moveAxis < -0.12) {
      activeGesture = 'Step Left';
    } else if (moveAxis > 0.12) {
      activeGesture = 'Step Right';
    }

    return {
      moveAxis,
      blockHeld,
      leftStrike,
      rightStrike,
      kick,
      dodge,
      activeGesture,
    };
  }

  private estimateFistFactor(hands: NormalizedLandmark[][]): number {
    if (!hands || hands.length === 0) return 0;
    let best = 0;
    for (let i = 0; i < hands.length; i++) {
      const hand = hands[i];
      if (hand.length < 13) continue;
      const wrist = hand[0];
      const midBase = hand[9];
      const midTip = hand[12];
      const palmLen = Math.max(0.02, Math.hypot(midBase.x - wrist.x, midBase.y - wrist.y));
      const tipDist = Math.hypot(midTip.x - wrist.x, midTip.y - wrist.y);
      if (tipDist / palmLen < 1.38) best = Math.max(best, 1);
    }
    return best;
  }

  private setBanner(label: GestureLabel, now: number, duration: number): void {
    this.gestureBanner = label;
    this.gestureBannerUntil = now + duration;
  }
}
