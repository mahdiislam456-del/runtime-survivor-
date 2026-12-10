import math
from dataclasses import dataclass
from typing import Optional, Sequence, Tuple


@dataclass
class GazeTracker:
    dead_zone: float = 0.28
    smoothing: float = 0.25
    calibration_duration_ms: int = 1_000

    def __post_init__(self) -> None:
        self._smoothed_x = 0.0
        self._smoothed_y = 0.0
        self._neutral_x = 0.0
        self._neutral_y = 0.0
        self._calibration_started_ms: Optional[int] = None
        self._calibration_samples = 0
        self._calibration_x = 0.0
        self._calibration_y = 0.0
        self.calibrating = False
        self.calibrated = False

    def start_calibration(self) -> None:
        self._calibration_started_ms = None
        self._calibration_samples = 0
        self._calibration_x = 0.0
        self._calibration_y = 0.0
        self.calibrating = True
        self.calibrated = False

    def update(self, gaze_x: float, gaze_y: float, timestamp_ms: int) -> str:
        self._smoothed_x += self.smoothing * (gaze_x - self._smoothed_x)
        self._smoothed_y += self.smoothing * (gaze_y - self._smoothed_y)

        if self.calibrating:
            if self._calibration_started_ms is None:
                self._calibration_started_ms = timestamp_ms
            self._calibration_samples += 1
            self._calibration_x += self._smoothed_x
            self._calibration_y += self._smoothed_y
            if (
                timestamp_ms - self._calibration_started_ms >= self.calibration_duration_ms
                and self._calibration_samples >= 10
            ):
                self._neutral_x = self._calibration_x / self._calibration_samples
                self._neutral_y = self._calibration_y / self._calibration_samples
                self.calibrating = False
                self.calibrated = True
            return "CENTER"

        if not self.calibrated:
            return "CENTER"

        delta_x = self._smoothed_x - self._neutral_x
        delta_y = self._smoothed_y - self._neutral_y
        if max(abs(delta_x), abs(delta_y)) < self.dead_zone:
            return "CENTER"
        if abs(delta_x) > abs(delta_y):
            return "RIGHT" if delta_x > 0 else "LEFT"
        return "DOWN" if delta_y > 0 else "UP"


@dataclass
class DoubleBlinkDetector:
    closed_threshold: float = 0.19
    open_threshold: float = 0.23
    double_blink_window_ms: int = 400
    cooldown_ms: int = 900

    def __post_init__(self) -> None:
        self._eyes_closed = False
        self._first_blink_ms: Optional[int] = None
        self._cooldown_until_ms = 0

    def update(self, eye_aspect_ratio: float, timestamp_ms: int) -> bool:
        if (
            self._first_blink_ms is not None
            and timestamp_ms - self._first_blink_ms > self.double_blink_window_ms
        ):
            self._first_blink_ms = None

        if eye_aspect_ratio <= self.closed_threshold and not self._eyes_closed:
            self._eyes_closed = True
            if timestamp_ms < self._cooldown_until_ms:
                return False
            if self._first_blink_ms is not None:
                interval = timestamp_ms - self._first_blink_ms
                if 0 < interval <= self.double_blink_window_ms:
                    self._first_blink_ms = None
                    self._cooldown_until_ms = timestamp_ms + self.cooldown_ms
                    return True
            self._first_blink_ms = timestamp_ms
        elif eye_aspect_ratio >= self.open_threshold:
            self._eyes_closed = False
        return False


def _point_mean(
    landmarks: Sequence[object], indices: Sequence[int]
) -> Tuple[float, float]:
    return (
        sum(float(landmarks[index].x) for index in indices) / len(indices),
        sum(float(landmarks[index].y) for index in indices) / len(indices),
    )


def _distance(first: Tuple[float, float], second: Tuple[float, float]) -> float:
    return math.hypot(first[0] - second[0], first[1] - second[1])


def extract_eye_metrics(landmarks: Sequence[object]) -> Tuple[float, float, float]:
    if len(landmarks) < 478:
        raise ValueError("Face Landmarker did not provide iris landmarks.")

    gaze_x = []
    gaze_y = []
    eye_aspect_ratios = []
    eyes = (
        ((33, 133), (160, 158), (144, 153), 468),
        ((362, 263), (385, 387), (380, 373), 473),
    )
    for corners, upper_lids, lower_lids, iris_index in eyes:
        first_corner = _point_mean(landmarks, (corners[0],))
        second_corner = _point_mean(landmarks, (corners[1],))
        eye_center = (
            (first_corner[0] + second_corner[0]) / 2,
            (first_corner[1] + second_corner[1]) / 2,
        )
        eye_width = _distance(first_corner, second_corner)
        upper_center = _point_mean(landmarks, upper_lids)
        lower_center = _point_mean(landmarks, lower_lids)
        eye_height = _distance(upper_center, lower_center)
        iris = _point_mean(landmarks, (iris_index,))
        if eye_width <= 0 or eye_height <= 0:
            raise ValueError("Face Landmarker returned degenerate eye landmarks.")

        gaze_x.append((iris[0] - eye_center[0]) / (eye_width / 2))
        gaze_y.append((iris[1] - eye_center[1]) / (eye_height / 2))
        eye_aspect_ratios.append(eye_height / eye_width)

    return (
        sum(gaze_x) / len(gaze_x),
        sum(gaze_y) / len(gaze_y),
        sum(eye_aspect_ratios) / len(eye_aspect_ratios),
    )
