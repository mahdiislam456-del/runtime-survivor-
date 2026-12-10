import assert from 'node:assert/strict';
import { test } from 'node:test';
import { EyeControlTracker } from './eyeControl.ts';

function calibratedTracker(): EyeControlTracker {
  const tracker = new EyeControlTracker();
  tracker.startCalibration();
  for (let timestamp = 0; timestamp <= 1_000; timestamp += 100) {
    tracker.update(0, 0, 0.3, timestamp);
  }
  return tracker;
}

test('gaze calibration learns center and applies the neutral dead zone', () => {
  const tracker = calibratedTracker();

  assert.equal(tracker.update(0.1, 0, 0.3, 1_100).direction, 'CENTER');
  assert.equal(tracker.update(0.9, 0, 0.3, 1_200).direction, 'CENTER');
  assert.equal(tracker.update(0.9, 0, 0.3, 1_300).direction, 'RIGHT');
});

test('only two rapid blinks fire, and the detector observes cooldown', () => {
  const tracker = calibratedTracker();

  assert.equal(tracker.update(0, 0, 0.1, 1_100).shouldFire, false);
  tracker.update(0, 0, 0.3, 1_150);
  assert.equal(tracker.update(0, 0, 0.1, 1_300).shouldFire, true);
  tracker.update(0, 0, 0.3, 1_350);
  assert.equal(tracker.update(0, 0, 0.1, 1_450).shouldFire, false);
});
