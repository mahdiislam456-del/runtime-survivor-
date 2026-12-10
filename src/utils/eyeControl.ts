import type { NormalizedLandmark } from '@mediapipe/tasks-vision';

export type GazeDirection = 'UP' | 'DOWN' | 'LEFT' | 'RIGHT' | 'CENTER';

export interface EyeControlSample {
  direction: GazeDirection;
  calibrated: boolean;
  calibrating: boolean;
  shouldFire: boolean;
}

export interface EyeMetrics {
  gazeX: number;
  gazeY: number;
  eyeAspectRatio: number;
}

interface EyeDefinition {
  corners: [number, number];
  upperLids: [number, number];
  lowerLids: [number, number];
  iris: number;
}

const EYES: EyeDefinition[] = [
  { corners: [33, 133], upperLids: [160, 158], lowerLids: [144, 153], iris: 468 },
  { corners: [362, 263], upperLids: [385, 387], lowerLids: [380, 373], iris: 473 }
];

function meanPoint(
  landmarks: NormalizedLandmark[],
  indices: readonly number[]
): [number, number] {
  return [
    indices.reduce((sum, index) => sum + landmarks[index].x, 0) / indices.length,
    indices.reduce((sum, index) => sum + landmarks[index].y, 0) / indices.length
  ];
}

function distance(first: [number, number], second: [number, number]): number {
  return Math.hypot(first[0] - second[0], first[1] - second[1]);
}

export function extractEyeMetrics(
  landmarks: NormalizedLandmark[],
  aspectRatio: number
): EyeMetrics {
  if (landmarks.length < 478) {
    throw new Error('Face Landmarker did not provide iris landmarks.');
  }
  if (!Number.isFinite(aspectRatio) || aspectRatio <= 0) {
    throw new Error('Video dimensions are unavailable for eye tracking.');
  }

  const gazeX: number[] = [];
  const gazeY: number[] = [];
  const eyeAspectRatios: number[] = [];

  for (const eye of EYES) {
    const firstCorner = meanPoint(landmarks, [eye.corners[0]]);
    const secondCorner = meanPoint(landmarks, [eye.corners[1]]);
    const eyeCenter: [number, number] = [
      (firstCorner[0] + secondCorner[0]) / 2,
      (firstCorner[1] + secondCorner[1]) / 2
    ];
    const eyeWidth = distance(firstCorner, secondCorner);
    const upperCenter = meanPoint(landmarks, eye.upperLids);
    const lowerCenter = meanPoint(landmarks, eye.lowerLids);
    const eyeHeight = distance(upperCenter, lowerCenter);
    const iris = meanPoint(landmarks, [eye.iris]);

    if (eyeWidth <= 0 || eyeHeight <= 0) {
      throw new Error('Face Landmarker returned degenerate eye landmarks.');
    }

    gazeX.push(-(iris[0] - eyeCenter[0]) / (eyeWidth / 2));
    gazeY.push((iris[1] - eyeCenter[1]) / (eyeHeight / 2));
    eyeAspectRatios.push(eyeHeight / eyeWidth / aspectRatio);
  }

  return {
    gazeX: gazeX.reduce((sum, value) => sum + value, 0) / gazeX.length,
    gazeY: gazeY.reduce((sum, value) => sum + value, 0) / gazeY.length,
    eyeAspectRatio: eyeAspectRatios.reduce((sum, value) => sum + value, 0) / eyeAspectRatios.length
  };
}

export class EyeControlTracker {
  private smoothedX = 0;
  private smoothedY = 0;
  private neutralX = 0;
  private neutralY = 0;
  private calibrationStartedAt: number | null = null;
  private calibrationSamples = 0;
  private calibrationX = 0;
  private calibrationY = 0;
  private isCalibrating = false;
  private isCalibrated = false;
  private eyesClosed = false;
  private firstBlinkAt: number | null = null;
  private cooldownUntil = 0;

  constructor(
    private deadZone = 0.28,
    private readonly smoothing = 0.25
  ) {}

  setDeadZone(deadZone: number): void {
    this.deadZone = Math.max(0.1, Math.min(0.6, deadZone));
  }

  startCalibration(): void {
    this.calibrationStartedAt = null;
    this.calibrationSamples = 0;
    this.calibrationX = 0;
    this.calibrationY = 0;
    this.isCalibrating = true;
    this.isCalibrated = false;
    this.eyesClosed = false;
    this.firstBlinkAt = null;
    this.cooldownUntil = 0;
  }

  reset(): void {
    this.smoothedX = 0;
    this.smoothedY = 0;
    this.neutralX = 0;
    this.neutralY = 0;
    this.calibrationStartedAt = null;
    this.calibrationSamples = 0;
    this.calibrationX = 0;
    this.calibrationY = 0;
    this.isCalibrating = false;
    this.isCalibrated = false;
    this.eyesClosed = false;
    this.firstBlinkAt = null;
    this.cooldownUntil = 0;
  }

  update(
    gazeX: number,
    gazeY: number,
    eyeAspectRatio: number,
    timestamp: number
  ): EyeControlSample {
    this.smoothedX += this.smoothing * (gazeX - this.smoothedX);
    this.smoothedY += this.smoothing * (gazeY - this.smoothedY);

    if (this.isCalibrating) {
      if (this.calibrationStartedAt === null) this.calibrationStartedAt = timestamp;
      this.calibrationSamples += 1;
      this.calibrationX += this.smoothedX;
      this.calibrationY += this.smoothedY;
      if (timestamp - this.calibrationStartedAt >= 1_000 && this.calibrationSamples >= 10) {
        this.neutralX = this.calibrationX / this.calibrationSamples;
        this.neutralY = this.calibrationY / this.calibrationSamples;
        this.isCalibrating = false;
        this.isCalibrated = true;
      }
      return this.sample('CENTER', false);
    }

    if (!this.isCalibrated) return this.sample('CENTER', false);

    const shouldFire = this.updateBlink(eyeAspectRatio, timestamp);
    const deltaX = this.smoothedX - this.neutralX;
    const deltaY = this.smoothedY - this.neutralY;
    let direction: GazeDirection = 'CENTER';
    if (Math.max(Math.abs(deltaX), Math.abs(deltaY)) >= this.deadZone) {
      if (Math.abs(deltaX) > Math.abs(deltaY)) {
        direction = deltaX > 0 ? 'RIGHT' : 'LEFT';
      } else {
        direction = deltaY > 0 ? 'DOWN' : 'UP';
      }
    }
    return this.sample(direction, shouldFire);
  }

  private sample(direction: GazeDirection, shouldFire: boolean): EyeControlSample {
    return {
      direction,
      calibrated: this.isCalibrated,
      calibrating: this.isCalibrating,
      shouldFire
    };
  }

  private updateBlink(eyeAspectRatio: number, timestamp: number): boolean {
    if (this.firstBlinkAt !== null && timestamp - this.firstBlinkAt > 400) {
      this.firstBlinkAt = null;
    }

    if (eyeAspectRatio <= 0.19 && !this.eyesClosed) {
      this.eyesClosed = true;
      if (timestamp < this.cooldownUntil) return false;
      if (this.firstBlinkAt !== null) {
        const interval = timestamp - this.firstBlinkAt;
        if (interval > 0 && interval <= 400) {
          this.firstBlinkAt = null;
          this.cooldownUntil = timestamp + 900;
          return true;
        }
      }
      this.firstBlinkAt = timestamp;
    } else if (eyeAspectRatio >= 0.23) {
      this.eyesClosed = false;
    }
    return false;
  }
}
