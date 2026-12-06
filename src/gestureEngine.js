/**
 * GestureEngine
 * Pure 3D head-pose & adaptive-blink state machine.
 * Designed for 1:1 portability to Snapchat Lens Studio 5.x Script/TypeScript components.
 *
 * Inputs per frame:
 *  - transformationMatrix4x4: Float32Array | number[] (column-major 16 floats from MediaPipe FaceLandmarker)
 *  - blendshapes: Array<{ categoryName: string, score: number }>
 *  - timestampMs: number
 */

class OneEuroFilter {
  constructor({ minCutoff = 1.6, beta = 0.04, dCutoff = 1.0 } = {}) {
    this.minCutoff = minCutoff;
    this.beta = beta;
    this.dCutoff = dCutoff;
    this.xPrev = null;
    this.dxPrev = 0;
    this.tPrev = null;
  }

  _alpha(cutoff, dt) {
    const tau = 1.0 / (2 * Math.PI * cutoff);
    return 1.0 / (1.0 + tau / dt);
  }

  filter(x, tSec) {
    if (this.tPrev === null || this.xPrev === null) {
      this.xPrev = x;
      this.dxPrev = 0;
      this.tPrev = tSec;
      return x;
    }

    const dt = Math.max(1e-3, Math.min(0.2, tSec - this.tPrev));
    const dx = (x - this.xPrev) / dt;
    const aD = this._alpha(this.dCutoff, dt);
    const dxHat = aD * dx + (1 - aD) * this.dxPrev;

    const cutoff = this.minCutoff + this.beta * Math.abs(dxHat);
    const aX = this._alpha(cutoff, dt);
    const xHat = aX * x + (1 - aX) * this.xPrev;

    this.xPrev = xHat;
    this.dxPrev = dxHat;
    this.tPrev = tSec;
    return xHat;
  }

  reset() {
    this.xPrev = null;
    this.dxPrev = 0;
    this.tPrev = null;
  }
}

function clamp(v, min, max) {
  return Math.max(min, Math.min(max, v));
}

export class GestureEngine {
  constructor(options = {}) {
    this.config = {
      // Head Roll (Tilt) thresholds in degrees (slower, smoother, deliberate)
      initialLatchDeg: 13.5,
      initialHoldMs: 260,
      switchLatchDeg: 16.5,
      switchHoldMs: 280,
      switchCooldownMs: 550,

      // Post-latch grace period so selecting an option never confirms in the same motion
      postLatchConfirmGraceMs: 550,

      // Head Pitch (Nod) thresholds in degrees (resists casual glances at bottom cards)
      nodDownDeg: 9.0,
      nodReturnDropDeg: 4.8,
      nodWindowMs: 780,
      nodMinMs: 140,

      // Adaptive Blink thresholds
      fastBlinkIgnoreMs: 200,
      slowBlinkConfirmMs: 460,
      doubleBlinkWindowMs: 950,
      doubleBlinkMinEachMs: 160,

      // Post-confirm lock
      confirmCooldownMs: 1100,
      ...options
    };

    this.rollFilter = new OneEuroFilter({ minCutoff: 0.95, beta: 0.02, dCutoff: 1.0 });
    this.pitchFilter = new OneEuroFilter({ minCutoff: 1.1, beta: 0.025, dCutoff: 1.0 });

    this.resetSession();
  }

  resetSelection(nowMs = performance.now()) {
    this.selectedSide = null; // null | 'LEFT' | 'RIGHT'
    this.latchCandidate = null;
    this.latchCandidateStartMs = 0;
    this.latchProgress = 0;
    this.switchCooldownUntilMs = nowMs + 250;

    // Reset transient confirmation trackers
    this.nodState = 'IDLE'; // 'IDLE' | 'NOD_DOWN'
    this.nodStartMs = 0;
    this.nodPeakPitchDeg = 0;

    this.blinkActive = false;
    this.blinkStartMs = 0;
    this.blinkProgress = 0;
    this.recentBlinksMs = [];
  }

  resetSession(nowMs = performance.now()) {
    this.rollFilter.reset();
    this.pitchFilter.reset();

    this.calibratedFrames = 0;
    this.neutralRollDeg = 0;
    this.neutralPitchDeg = 0;

    this.openEyeBaseline = 0.08;
    this.confirmCooldownUntilMs = nowMs + 400;

    this.lastRollRelDeg = 0;
    this.lastPitchRelDeg = 0;
    this.faceDetected = false;

    this.resetSelection(nowMs);
  }

  recalibrateNeutral() {
    this.calibratedFrames = 0;
  }

  /**
   * Extract 3D Roll and Pitch (in degrees) from MediaPipe's column-major 4x4 transformation matrix.
   * Column-major indices:
   *   m00=0, m10=1, m20=2
   *   m01=4, m11=5, m21=6
   *   m02=8, m12=9, m22=10
   */
  extract3DAngles(matrixData) {
    if (!matrixData || matrixData.length < 16) return null;

    const m10 = matrixData[1];
    const m11 = matrixData[5];
    const m12 = matrixData[9];

    const rollRad = Math.atan2(m10, m11);
    const pitchRad = Math.asin(clamp(-m12, -1, 1));

    const RAD_TO_DEG = 180 / Math.PI;
    return {
      rollDeg: rollRad * RAD_TO_DEG,
      pitchDeg: pitchRad * RAD_TO_DEG
    };
  }

  _getBlendshapeScore(categories, name) {
    if (!categories) return 0;
    for (let i = 0; i < categories.length; i++) {
      if (categories[i].categoryName === name) {
        return categories[i].score;
      }
    }
    return 0;
  }

  /**
   * Step the state machine for one video frame.
   * Returns a compact state snapshot for the UI / Lens Studio controller.
   */
  update({ matrixData, blendshapes, timestampMs, allowSelection = true, allowConfirm = true }) {
    const now = timestampMs ?? performance.now();

    if (!matrixData) {
      this.faceDetected = false;
      this.blinkProgress = 0;
      this.blinkActive = false;
      return {
        faceDetected: false,
        selectedSide: this.selectedSide,
        latchCandidate: null,
        latchProgress: 0,
        confirmed: false,
        confirmMethod: null,
        blinkProgress: 0,
        rollRelDeg: this.lastRollRelDeg,
        pitchRelDeg: this.lastPitchRelDeg,
        tiltCue: 'NONE'
      };
    }

    const raw = this.extract3DAngles(matrixData);
    if (
      !raw ||
      Number.isNaN(raw.rollDeg) ||
      Number.isNaN(raw.pitchDeg) ||
      Math.abs(raw.rollDeg) > 65 ||
      Math.abs(raw.pitchDeg) > 55
    ) {
      this.faceDetected = false;
      return {
        faceDetected: false,
        selectedSide: this.selectedSide,
        latchCandidate: null,
        latchProgress: 0,
        confirmed: false,
        confirmMethod: null,
        blinkProgress: 0,
        rollRelDeg: this.lastRollRelDeg,
        pitchRelDeg: this.lastPitchRelDeg,
        tiltCue: 'NONE'
      };
    }

    this.faceDetected = true;
    const tSec = now / 1000;

    // Smooth with One-Euro filter
    const filteredRoll = this.rollFilter.filter(raw.rollDeg, tSec);
    const filteredPitch = this.pitchFilter.filter(raw.pitchDeg, tSec);

    // Auto-calibrate natural upright baseline
    if (this.calibratedFrames < 12) {
      const alpha = this.calibratedFrames === 0 ? 1 : 0.25;
      this.neutralRollDeg += alpha * (filteredRoll - this.neutralRollDeg);
      this.neutralPitchDeg += alpha * (filteredPitch - this.neutralPitchDeg);
      if (blendshapes) {
        const l = this._getBlendshapeScore(blendshapes, 'eyeBlinkLeft');
        const r = this._getBlendshapeScore(blendshapes, 'eyeBlinkRight');
        const avg = clamp((l + r) * 0.5, 0.02, 0.45);
        this.openEyeBaseline += alpha * (avg - this.openEyeBaseline);
      }
      this.calibratedFrames += 1;
    } else {
      const rollDelta = Math.abs(filteredRoll - this.neutralRollDeg);
      const pitchDelta = Math.abs(filteredPitch - this.neutralPitchDeg);
      // Only adapt resting baseline when head is calm and near upright neutral
      if (rollDelta < 6.5 && pitchDelta < 4.5 && this.nodState === 'IDLE') {
        this.neutralRollDeg += 0.015 * (filteredRoll - this.neutralRollDeg);
        this.neutralPitchDeg += 0.012 * (filteredPitch - this.neutralPitchDeg);
      }
    }

    const rollRel = filteredRoll - this.neutralRollDeg;
    const pitchRel = filteredPitch - this.neutralPitchDeg;
    this.lastRollRelDeg = rollRel;
    this.lastPitchRelDeg = pitchRel;

    // 1. Sticky-Latching Head Roll Selection
    if (allowSelection && now >= this.switchCooldownUntilMs) {
      this._updateRollLatch(rollRel, now);
    } else if (!allowSelection) {
      this.latchCandidate = null;
      this.latchProgress = 0;
    }

    // 2. Dual-Mode Confirmation (Pitch Nod OR Adaptive Blink)
    let confirmed = false;
    let confirmMethod = null;

    if (allowConfirm && this.selectedSide !== null && now >= this.confirmCooldownUntilMs) {
      const nodHit = this._updatePitchNod(pitchRel, rollRel, now);
      if (nodHit) {
        confirmed = true;
        confirmMethod = 'nod';
      } else {
        const blinkHit = this._updateAdaptiveBlink(blendshapes, now);
        if (blinkHit) {
          confirmed = true;
          confirmMethod = blinkHit;
        }
      }

      if (confirmed) {
        this.confirmCooldownUntilMs = now + this.config.confirmCooldownMs;
        this.blinkProgress = 0;
        this.blinkActive = false;
        this.nodState = 'IDLE';
        this.recentBlinksMs = [];
      }
    } else {
      // Keep baseline tracking fresh even while waiting for selection
      this._trackOpenEyeBaselineOnly(blendshapes);
      this.blinkProgress = 0;
      this.nodState = 'IDLE';
    }

    let tiltCue = 'NONE';
    if (rollRel <= -8.0) tiltCue = 'LEFT';
    else if (rollRel >= 8.0) tiltCue = 'RIGHT';

    return {
      faceDetected: true,
      selectedSide: this.selectedSide,
      latchCandidate: this.latchCandidate,
      latchProgress: this.latchProgress,
      confirmed,
      confirmMethod,
      blinkProgress: this.blinkProgress,
      rollRelDeg: rollRel,
      pitchRelDeg: pitchRel,
      tiltCue
    };
  }

  _updateRollLatch(rollRel, now) {
    if (this.selectedSide === null) {
      const threshold = this.config.initialLatchDeg;
      const candidate = rollRel <= -threshold ? 'LEFT' : rollRel >= threshold ? 'RIGHT' : null;

      if (candidate) {
        if (this.latchCandidate !== candidate) {
          this.latchCandidate = candidate;
          this.latchCandidateStartMs = now;
          this.latchProgress = 0.05;
        } else {
          const heldMs = now - this.latchCandidateStartMs;
          this.latchProgress = clamp(heldMs / this.config.initialHoldMs, 0, 1);
          if (heldMs >= this.config.initialHoldMs) {
            this.selectedSide = candidate;
            this.latchCandidate = null;
            this.latchProgress = 0;
            this.switchCooldownUntilMs = now + this.config.switchCooldownMs;
            this.confirmCooldownUntilMs = Math.max(
              this.confirmCooldownUntilMs,
              now + this.config.postLatchConfirmGraceMs
            );
          }
        }
      } else {
        this.latchCandidate = null;
        this.latchProgress = 0;
      }
      return;
    }

    // CRITICAL: When already latched, relaxing back to neutral (0 deg) NEVER deselects.
    // Only a deliberate opposite tilt past switchLatchDeg held for switchHoldMs switches sides.
    const oppositeSide = this.selectedSide === 'LEFT' ? 'RIGHT' : 'LEFT';
    const oppositeCrossed =
      oppositeSide === 'RIGHT'
        ? rollRel >= this.config.switchLatchDeg
        : rollRel <= -this.config.switchLatchDeg;

    if (oppositeCrossed) {
      if (this.latchCandidate !== oppositeSide) {
        this.latchCandidate = oppositeSide;
        this.latchCandidateStartMs = now;
        this.latchProgress = 0.05;
      } else {
        const heldMs = now - this.latchCandidateStartMs;
        this.latchProgress = clamp(heldMs / this.config.switchHoldMs, 0, 1);
        if (heldMs >= this.config.switchHoldMs) {
          this.selectedSide = oppositeSide;
          this.latchCandidate = null;
          this.latchProgress = 0;
          this.switchCooldownUntilMs = now + this.config.switchCooldownMs;
          this.confirmCooldownUntilMs = Math.max(
            this.confirmCooldownUntilMs,
            now + this.config.postLatchConfirmGraceMs
          );
        }
      }
    } else {
      this.latchCandidate = null;
      this.latchProgress = 0;
    }
  }

  _updatePitchNod(pitchRel, rollRel, now) {
    // Ignore nod if head is tilted sideways (prevents tilt+nod accidental confirm)
    if (Math.abs(rollRel) > 9.0) {
      this.nodState = 'IDLE';
      return false;
    }

    if (this.nodState === 'IDLE') {
      if (pitchRel >= this.config.nodDownDeg) {
        this.nodState = 'NOD_DOWN';
        this.nodStartMs = now;
        this.nodPeakPitchDeg = pitchRel;
      }
      return false;
    }

    // NOD_DOWN
    const elapsed = now - this.nodStartMs;
    if (elapsed > this.config.nodWindowMs) {
      this.nodState = 'IDLE';
      return false;
    }

    if (pitchRel > this.nodPeakPitchDeg) {
      this.nodPeakPitchDeg = pitchRel;
    }

    const returnedUp =
      pitchRel <= this.nodPeakPitchDeg - this.config.nodReturnDropDeg ||
      pitchRel <= 2.2;

    if (returnedUp && elapsed >= this.config.nodMinMs) {
      this.nodState = 'IDLE';
      return true;
    }

    return false;
  }

  _trackOpenEyeBaselineOnly(blendshapes) {
    if (!blendshapes) return;
    const left = this._getBlendshapeScore(blendshapes, 'eyeBlinkLeft');
    const right = this._getBlendshapeScore(blendshapes, 'eyeBlinkRight');
    const avg = (left + right) * 0.5;
    if (avg < Math.max(0.42, this.openEyeBaseline + 0.18)) {
      const clamped = clamp(avg, 0.02, 0.45);
      this.openEyeBaseline += 0.03 * (clamped - this.openEyeBaseline);
    }
  }

  _updateAdaptiveBlink(blendshapes, now) {
    if (!blendshapes) {
      this.blinkProgress = 0;
      this.blinkActive = false;
      return null;
    }

    const left = this._getBlendshapeScore(blendshapes, 'eyeBlinkLeft');
    const right = this._getBlendshapeScore(blendshapes, 'eyeBlinkRight');
    const avg = (left + right) * 0.5;
    const minEye = Math.min(left, right);

    const closeThreshold = Math.min(0.84, Math.max(0.48, this.openEyeBaseline + 0.3));
    const openThreshold = Math.min(0.72, Math.max(0.36, this.openEyeBaseline + 0.16));

    if (!this.blinkActive) {
      if (avg < Math.max(0.42, this.openEyeBaseline + 0.18)) {
        const clamped = clamp(avg, 0.02, 0.45);
        this.openEyeBaseline += 0.03 * (clamped - this.openEyeBaseline);
      }

      if (avg >= closeThreshold && minEye >= this.openEyeBaseline + 0.16) {
        this.blinkActive = true;
        this.blinkStartMs = now;
        this.blinkProgress = 0;
      }
      return null;
    }

    // Currently in a blink
    const closedMs = now - this.blinkStartMs;

    if (avg >= openThreshold) {
      if (closedMs >= this.config.fastBlinkIgnoreMs) {
        const span = this.config.slowBlinkConfirmMs - this.config.fastBlinkIgnoreMs;
        this.blinkProgress = clamp((closedMs - this.config.fastBlinkIgnoreMs) / span, 0, 1);
      } else {
        this.blinkProgress = 0;
      }

      if (closedMs >= this.config.slowBlinkConfirmMs) {
        this.blinkActive = false;
        this.blinkProgress = 0;
        return 'slow-blink';
      }
      return null;
    }

    // Eyes reopened before slow-blink threshold
    this.blinkActive = false;
    this.blinkProgress = 0;

    if (closedMs >= this.config.doubleBlinkMinEachMs && closedMs < this.config.slowBlinkConfirmMs) {
      this.recentBlinksMs = this.recentBlinksMs.filter(
        (t) => now - t <= this.config.doubleBlinkWindowMs
      );
      const last = this.recentBlinksMs[this.recentBlinksMs.length - 1];
      if (!last || now - last >= 110) {
        this.recentBlinksMs.push(now);
      }

      if (this.recentBlinksMs.length >= 2) {
        this.recentBlinksMs = [];
        return 'double-blink';
      }
    }

    return null;
  }
}
