import time
import urllib.request
from pathlib import Path
from typing import Optional

import cv2
import mediapipe as mp
from mediapipe.tasks.python import vision
from mediapipe.tasks.python.core.base_options import BaseOptions
from PySide6.QtCore import QThread, Signal

from eye_control import extract_eye_metrics


FACE_LANDMARKER_URL = (
    "https://storage.googleapis.com/mediapipe-models/face_landmarker/"
    "face_landmarker/float16/1/face_landmarker.task"
)


def get_face_landmarker_model_path() -> Path:
    cache_dir = Path.home() / ".cache" / "runtime-survivor"
    model_path = cache_dir / "face_landmarker.task"
    if model_path.exists() and model_path.stat().st_size > 1_000_000:
        return model_path

    cache_dir.mkdir(parents=True, exist_ok=True)
    temporary_path = model_path.with_suffix(".download")
    try:
        with urllib.request.urlopen(FACE_LANDMARKER_URL, timeout=15) as response:
            with temporary_path.open("wb") as downloaded_model:
                while True:
                    chunk = response.read(64 * 1024)
                    if not chunk:
                        break
                    downloaded_model.write(chunk)
        if temporary_path.stat().st_size < 1_000_000:
            raise RuntimeError("The downloaded Face Landmarker model is incomplete.")
        temporary_path.replace(model_path)
    finally:
        temporary_path.unlink(missing_ok=True)
    return model_path


class WebcamFaceWorker(QThread):
    sample_ready = Signal(float, float, float, int)
    status_changed = Signal(str)
    failed = Signal(str)

    def __init__(self, camera_index: int = 0) -> None:
        super().__init__()
        self.camera_index = camera_index
        self._running = True
        self._capture: Optional[cv2.VideoCapture] = None

    def stop(self) -> None:
        self._running = False
        if self._capture is not None:
            self._capture.release()
        self.wait(3_000)

    def run(self) -> None:
        landmarker = None
        try:
            self.status_changed.emit("LOADING FACE MODEL")
            model_path = get_face_landmarker_model_path()
            if not self._running:
                return
            landmarker = vision.FaceLandmarker.create_from_options(
                vision.FaceLandmarkerOptions(
                    base_options=BaseOptions(model_asset_path=str(model_path)),
                    running_mode=vision.RunningMode.VIDEO,
                    num_faces=1,
                    min_face_detection_confidence=0.5,
                    min_face_presence_confidence=0.5,
                    min_tracking_confidence=0.5,
                )
            )

            backend = cv2.CAP_DSHOW if hasattr(cv2, "CAP_DSHOW") else cv2.CAP_ANY
            self._capture = cv2.VideoCapture(self.camera_index, backend)
            self._capture.set(cv2.CAP_PROP_BUFFERSIZE, 1)
            if not self._capture.isOpened():
                raise RuntimeError("The webcam could not be opened.")

            self.status_changed.emit("CAMERA ACTIVE · LOCAL PROCESSING")
            last_timestamp_ms = 0
            while self._running:
                success, frame = self._capture.read()
                if not success:
                    self.status_changed.emit("WAITING FOR CAMERA FRAME")
                    time.sleep(0.05)
                    continue

                frame = cv2.flip(frame, 1)
                rgb_frame = cv2.cvtColor(frame, cv2.COLOR_BGR2RGB)
                timestamp_ms = max(last_timestamp_ms + 1, time.monotonic_ns() // 1_000_000)
                last_timestamp_ms = timestamp_ms
                image = mp.Image(image_format=mp.ImageFormat.SRGB, data=rgb_frame)
                result = landmarker.detect_for_video(image, timestamp_ms)
                if result.face_landmarks:
                    gaze_x, gaze_y, eye_aspect_ratio = extract_eye_metrics(result.face_landmarks[0])
                    self.sample_ready.emit(gaze_x, gaze_y, eye_aspect_ratio, timestamp_ms)
                    self.status_changed.emit("FACE TRACKING · LOCAL ONLY")
                else:
                    self.status_changed.emit("FACE NOT FOUND")
                time.sleep(0.005)
        except Exception as error:
            self.failed.emit(str(error))
        finally:
            if self._capture is not None:
                self._capture.release()
                self._capture = None
            if landmarker is not None:
                landmarker.close()
            self.status_changed.emit("CAMERA OFF")
