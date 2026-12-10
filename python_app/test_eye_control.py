import unittest

from eye_control import DoubleBlinkDetector, GazeTracker


class GazeTrackerTests(unittest.TestCase):
    def test_calibration_learns_neutral_and_detects_right_gaze(self):
        tracker = GazeTracker(dead_zone=0.2)
        tracker.start_calibration()
        for timestamp in range(0, 1_001, 100):
            direction = tracker.update(0.0, 0.0, timestamp)

        self.assertEqual(direction, "CENTER")
        self.assertTrue(tracker.calibrated)
        for timestamp in range(1_100, 2_001, 100):
            direction = tracker.update(0.6, 0.0, timestamp)
        self.assertEqual(direction, "RIGHT")

    def test_dead_zone_keeps_small_eye_shifts_centered(self):
        tracker = GazeTracker(dead_zone=0.25)
        tracker.start_calibration()
        for timestamp in range(0, 1_001, 100):
            tracker.update(0.0, 0.0, timestamp)
        for timestamp in range(1_100, 1_601, 100):
            direction = tracker.update(0.08, -0.05, timestamp)
        self.assertEqual(direction, "CENTER")

    def test_calibrate_again_resets_the_neutral_baseline(self):
        tracker = GazeTracker(dead_zone=0.2)
        tracker.start_calibration()
        for timestamp in range(0, 1_001, 100):
            tracker.update(0.0, 0.0, timestamp)
        tracker.start_calibration()
        for timestamp in range(1_100, 2_101, 100):
            direction = tracker.update(0.4, -0.2, timestamp)
        self.assertEqual(direction, "CENTER")


class DoubleBlinkTests(unittest.TestCase):
    def test_two_blinks_within_window_fire_once(self):
        detector = DoubleBlinkDetector()
        self.assertFalse(detector.update(0.15, 100))
        self.assertFalse(detector.update(0.30, 180))
        self.assertTrue(detector.update(0.15, 420))
        self.assertFalse(detector.update(0.30, 500))

    def test_single_blink_does_not_fire(self):
        detector = DoubleBlinkDetector()
        self.assertFalse(detector.update(0.15, 100))
        self.assertFalse(detector.update(0.30, 180))
        self.assertFalse(detector.update(0.30, 700))

    def test_cooldown_ignores_additional_double_blink(self):
        detector = DoubleBlinkDetector()
        self.assertFalse(detector.update(0.15, 100))
        detector.update(0.30, 150)
        self.assertTrue(detector.update(0.15, 300))
        detector.update(0.30, 350)
        self.assertFalse(detector.update(0.15, 600))
        detector.update(0.30, 650)
        self.assertFalse(detector.update(0.15, 700))


if __name__ == "__main__":
    unittest.main()
