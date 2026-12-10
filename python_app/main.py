import json
import math
import random
import subprocess
import sys
import tempfile
import time
from dataclasses import dataclass
from pathlib import Path
from typing import Dict, List, Optional, Tuple

from PySide6.QtCore import QEvent, QPointF, QRectF, QRunnable, QThread, QThreadPool, Qt, QTimer, Signal
from PySide6.QtGui import QColor, QFont, QLinearGradient, QPainter, QPen
from PySide6.QtWidgets import (
    QApplication,
    QComboBox,
    QFrame,
    QHBoxLayout,
    QLabel,
    QMainWindow,
    QMessageBox,
    QPlainTextEdit,
    QPushButton,
    QSlider,
    QSplitter,
    QTextEdit,
    QVBoxLayout,
    QWidget,
)

from eye_camera import WebcamFaceWorker
from eye_control import DoubleBlinkDetector, GazeTracker

ROOT = Path(__file__).resolve().parent
REPO_ROOT = ROOT.parent
sys.path.insert(0, str(REPO_ROOT / "python"))
from arena_pathfinding import choose_minimax_step


ARENA_WIDTH = 640
ARENA_HEIGHT = 400
ARENA_CELL_SIZE = 40
ARENA_COLUMNS = ARENA_WIDTH // ARENA_CELL_SIZE
ARENA_ROWS = ARENA_HEIGHT // ARENA_CELL_SIZE
ARENA_LANES = (80, 160, 240, 320)
MAX_AMMO = 200


@dataclass
class Threat:
    id: str
    name: str
    x: float
    y: float
    speed: float
    radius: float
    color: str
    hp: float
    max_hp: float
    active: bool = True
    is_boss: bool = False
    hits: int = 0


@dataclass
class Projectile:
    x: float
    y: float
    speed: float = 9.0
    radius: float = 8.0
    life: int = 100


@dataclass
class Spark:
    x: float
    y: float
    vx: float
    vy: float
    life: int
    color: str


class TestWorker(QThread):
    results_ready = Signal(object)

    def __init__(self, source: str, test_cases: List[Dict[str, str]]) -> None:
        super().__init__()
        self.source = source
        self.test_cases = test_cases

    def run(self) -> None:
        results = []
        with tempfile.TemporaryDirectory(prefix="runtime_survivor_") as temp_dir:
            solution_path = Path(temp_dir) / "solution.py"
            solution_path.write_text(self.source, encoding="utf-8")
            for index, test_case in enumerate(self.test_cases, start=1):
                try:
                    result = subprocess.run(
                        [sys.executable, str(solution_path)],
                        input=test_case["input"],
                        text=True,
                        capture_output=True,
                        timeout=5,
                        cwd=temp_dir,
                        check=False,
                    )
                    actual = result.stdout.strip()
                    expected = test_case["expected"].strip()
                    results.append({
                        "id": index,
                        "description": test_case["description"],
                        "passed": result.returncode == 0 and actual == expected,
                        "actual": actual or result.stderr.strip(),
                        "expected": expected,
                    })
                except subprocess.TimeoutExpired:
                    results.append({
                        "id": index,
                        "description": test_case["description"],
                        "passed": False,
                        "actual": "Timed out after 5 seconds",
                        "expected": test_case["expected"].strip(),
                    })
                except OSError as error:
                    results.append({
                        "id": index,
                        "description": test_case["description"],
                        "passed": False,
                        "actual": f"Could not run Python solution: {error}",
                        "expected": test_case["expected"].strip(),
                    })
        self.results_ready.emit(results)


class ArenaWidget(QWidget):
    arena_clicked = Signal()

    def __init__(self, window: "RuntimeSurvivorWindow") -> None:
        super().__init__()
        self.window = window
        self.setMinimumSize(520, 325)
        self.setFocusPolicy(Qt.FocusPolicy.StrongFocus)
        self.setStyleSheet("background: #030712; border: 1px solid #1e293b;")

    def mousePressEvent(self, event) -> None:
        if event.button() == Qt.MouseButton.LeftButton:
            self.setFocus()
            self.arena_clicked.emit()
        super().mousePressEvent(event)

    def paintEvent(self, _event) -> None:
        painter = QPainter(self)
        painter.setRenderHint(QPainter.RenderHint.Antialiasing)
        painter.scale(self.width() / ARENA_WIDTH, self.height() / ARENA_HEIGHT)

        background = QLinearGradient(0, 0, 0, ARENA_HEIGHT)
        background.setColorAt(0, QColor("#071525"))
        background.setColorAt(1, QColor("#111827"))
        painter.fillRect(QRectF(0, 0, ARENA_WIDTH, ARENA_HEIGHT), background)

        painter.setPen(QPen(QColor(148, 163, 184, 28), 1))
        for x in range(0, ARENA_WIDTH, ARENA_CELL_SIZE):
            painter.drawLine(x, 32, x, ARENA_HEIGHT)
        for y in range(32, ARENA_HEIGHT, ARENA_CELL_SIZE):
            painter.drawLine(0, y, ARENA_WIDTH, y)

        red_line_x = self.window.red_line_x
        painter.setPen(QPen(QColor("#ef4444"), 2, Qt.PenStyle.DashLine))
        painter.drawLine(red_line_x, 32, red_line_x, ARENA_HEIGHT)
        painter.setPen(QColor("#fca5a5"))
        painter.setFont(QFont("Consolas", 8))
        painter.drawText(red_line_x + 5, 48, "RED LINE")

        for threat in self.window.threats:
            if not threat.active:
                continue
            color = QColor(threat.color)
            painter.setBrush(color)
            painter.setPen(QPen(color.lighter(145), 2))
            diameter = threat.radius * 2
            painter.drawEllipse(
                QRectF(threat.x - threat.radius, threat.y - threat.radius, diameter, diameter)
            )
            painter.setBrush(QColor("#0f172a"))
            painter.setPen(Qt.PenStyle.NoPen)
            painter.drawEllipse(QPointF(threat.x - 3, threat.y - 2), 3, 3)
            painter.drawEllipse(QPointF(threat.x + 4, threat.y - 2), 3, 3)
            painter.setPen(Qt.PenStyle.NoPen)
            painter.setBrush(QColor("#111827"))
            painter.drawRect(QRectF(threat.x - threat.radius, threat.y - threat.radius - 9, diameter, 4))
            painter.setBrush(QColor("#ef4444"))
            painter.drawRect(
                QRectF(
                    threat.x - threat.radius,
                    threat.y - threat.radius - 9,
                    diameter * max(0.0, threat.hp / threat.max_hp),
                    4,
                )
            )
            painter.setPen(QColor("#e2e8f0"))
            painter.drawText(int(threat.x - threat.radius), int(threat.y - threat.radius - 12), threat.name[:16])

        for projectile in self.window.projectiles:
            glow = QLinearGradient(
                projectile.x - projectile.radius,
                projectile.y,
                projectile.x + projectile.radius,
                projectile.y,
            )
            glow.setColorAt(0, QColor(34, 211, 238, 35))
            glow.setColorAt(0.5, QColor("#67e8f9"))
            glow.setColorAt(1, QColor("#ffffff"))
            painter.setBrush(glow)
            painter.setPen(QPen(QColor("#cffafe"), 1))
            painter.drawEllipse(
                QPointF(projectile.x, projectile.y),
                projectile.radius,
                projectile.radius,
            )

        for spark in self.window.sparks:
            painter.setPen(QPen(QColor(spark.color), 2))
            painter.drawLine(
                QPointF(spark.x, spark.y),
                QPointF(spark.x - spark.vx * 2, spark.y - spark.vy * 2),
            )

        robot_x = self.window.robot_x
        robot_y = self.window.robot_y
        robot_color = QColor("#22d3ee" if not self.window.game_over else "#ef4444")
        painter.setPen(QPen(robot_color.lighter(150), 2))
        painter.setBrush(QColor("#0e7490"))
        painter.drawRoundedRect(QRectF(robot_x - 22, robot_y - 19, 44, 38), 9, 9)
        painter.setBrush(QColor("#cffafe"))
        painter.setPen(Qt.PenStyle.NoPen)
        painter.drawRoundedRect(QRectF(robot_x - 7, robot_y - 9, 22, 9), 4, 4)
        painter.setBrush(QColor("#164e63"))
        painter.drawRoundedRect(QRectF(robot_x + 17, robot_y - 5, 12, 10), 3, 3)

        painter.fillRect(QRectF(0, 0, ARENA_WIDTH, 32), QColor(2, 6, 23, 220))
        painter.setPen(QColor("#a7f3d0" if not self.window.game_over else "#fca5a5"))
        painter.setFont(QFont("Consolas", 9, QFont.Weight.Bold))
        painter.drawText(12, 20, self.window.game_status[:55])
        painter.setPen(QColor("#cbd5e1"))
        painter.drawText(ARENA_WIDTH - 190, 20, f"WAVE {self.window.wave}  SCORE {self.window.score}")
        painter.end()


class RuntimeSurvivorWindow(QMainWindow):
    def __init__(self, smoke_test: bool = False) -> None:
        super().__init__()
        self.setWindowTitle("Runtime Survivor · Python Arena")
        self.resize(1440, 900)
        self.setMinimumSize(1080, 700)

        challenge_file = ROOT / "challenges.json"
        self.challenges = json.loads(challenge_file.read_text(encoding="utf-8"))
        self.challenge_ids = sorted(self.challenges, key=lambda key: self.challenges[key]["wave"])
        self.wave = 1
        self.robot_x = 70.0
        self.robot_y = 220.0
        self.target_x = 70.0
        self.target_y = 220.0
        self.threats: List[Threat] = []
        self.projectiles: List[Projectile] = []
        self.sparks: List[Spark] = []
        self.score = 0
        self.combo = 1
        self.ammo = MAX_AMMO
        self.game_over = False
        self.auto_pilot_enabled = False
        self.eye_control_enabled = False
        self.gaze_tracker = GazeTracker()
        self.blink_detector = DoubleBlinkDetector()
        self.gaze_direction = "CENTER"
        self.gaze_direction_since = 0
        self.last_gaze_move = 0
        self.last_minimax_decision = 0
        self.eye_worker: Optional[WebcamFaceWorker] = None
        self.stopping_eye_workers: List[WebcamFaceWorker] = []
        self.test_worker: Optional[TestWorker] = None
        self.deploy_after_tests = False
        self.clone_sequence = 0
        self.red_line_triggered = set()
        self.last_tick = time.perf_counter()
        self.game_status = "GRID OPERATIONAL"
        self.speed_multiplier = 1.0
        self.red_line_x = 220
        self.last_feedback_timer: Optional[QTimer] = None

        self._build_ui()
        self.spawn_wave()
        self.timer = QTimer(self)
        self.timer.timeout.connect(self.tick)
        self.timer.start(16)
        app = QApplication.instance()
        if app is not None:
            app.installEventFilter(self)
        if smoke_test:
            QTimer.singleShot(0, QApplication.instance().quit)

    def _build_ui(self) -> None:
        self.setStyleSheet("""
            QMainWindow, QWidget#appRoot { background: #020617; color: #e2e8f0; }
            QWidget { color: #e2e8f0; font-family: "Segoe UI"; font-size: 12px; }
            QFrame { background: #0f172a; border: 1px solid #1e293b; border-radius: 11px; }
            QLabel { color: #cbd5e1; background: transparent; border: 0; }
            QPushButton, QComboBox {
                background: #0f172a; color: #cbd5e1; border: 1px solid #334155;
                border-radius: 7px; padding: 7px 10px;
            }
            QPushButton:hover, QComboBox:hover { background: #1e293b; border-color: #475569; }
            QPushButton:checked { background: #052e2b; border-color: #10b981; color: #a7f3d0; }
            QPushButton:disabled { color: #64748b; background: #111827; border-color: #1e293b; }
            QPlainTextEdit, QTextEdit {
                background: #020617; color: #d1fae5; border: 1px solid #1e293b;
                border-radius: 8px; selection-background-color: #155e75;
            }
            QSplitter::handle { background: #020617; }
            QSlider::groove:horizontal { height: 5px; background: #334155; border-radius: 2px; }
            QSlider::handle:horizontal { width: 14px; margin: -5px 0; background: #34d399; border-radius: 7px; }
        """)

        root = QWidget()
        root.setObjectName("appRoot")
        outer = QVBoxLayout(root)
        outer.setContentsMargins(22, 12, 22, 14)
        outer.setSpacing(14)

        header = QHBoxLayout()
        title = QLabel("Runtime Survivor")
        title.setStyleSheet("font-size: 17px; font-weight: 700; color: #f8fafc;")
        subtitle = QLabel(" /  Sandbox Arena")
        subtitle.setStyleSheet("font-family: Consolas; color: #34d399; font-size: 11px;")
        header.addWidget(title)
        header.addWidget(subtitle)
        header.addStretch(1)

        self.wave_picker = QComboBox()
        for challenge_id in self.challenge_ids:
            challenge = self.challenges[challenge_id]
            self.wave_picker.addItem(f"WAVE {challenge['wave']} · {challenge['title']}", challenge_id)
        self.wave_picker.currentIndexChanged.connect(self.on_wave_selected)
        self.wave_picker.hide()

        self.difficulty_picker = QComboBox()
        self.difficulty_picker.addItems(["Easy", "Normal", "Nightmare"])
        self.difficulty_picker.setCurrentText("Normal")
        self.difficulty_picker.currentTextChanged.connect(self.on_difficulty_changed)
        self.difficulty_picker.setMinimumWidth(126)

        self.auto_pilot_button = QPushButton("MINIMAX AUTO-PILOT OFF")
        self.auto_pilot_button.setCheckable(True)
        self.auto_pilot_button.toggled.connect(self.toggle_auto_pilot)
        restart = QPushButton("↻  Restart Run")
        restart.clicked.connect(self.restart_run)
        header.addWidget(restart)
        outer.addLayout(header)

        stats_card = QFrame()
        stats_layout = QHBoxLayout(stats_card)
        stats_layout.setContentsMargins(14, 10, 14, 10)
        stats_layout.setSpacing(7)
        self.wave_buttons: List[QPushButton] = []
        for index in range(len(self.challenge_ids)):
            button = QPushButton(f"Wave {index + 1}")
            button.clicked.connect(
                lambda _checked=False, wave_index=index: self.wave_picker.setCurrentIndex(wave_index)
            )
            self.wave_buttons.append(button)
            stats_layout.addWidget(button)
        stats_layout.addSpacing(14)
        difficulty_label = QLabel("DIFFICULTY")
        difficulty_label.setStyleSheet("color: #94a3b8; font-size: 10px; font-weight: 600;")
        stats_layout.addWidget(difficulty_label)
        stats_layout.addWidget(self.difficulty_picker)
        stats_layout.addStretch(1)
        self.score_summary = QLabel()
        self.score_summary.setStyleSheet("font-family: Consolas; color: #f1f5f9;")
        stats_layout.addWidget(self.score_summary)
        self.combo_summary = QLabel()
        self.combo_summary.setStyleSheet("font-family: Consolas; color: #34d399;")
        stats_layout.addWidget(self.combo_summary)
        self.ammo_label = QLabel()
        self.ammo_label.setStyleSheet("font-family: Consolas; color: #22d3ee;")
        stats_layout.addWidget(self.ammo_label)
        outer.addWidget(stats_card)

        splitter = QSplitter(Qt.Orientation.Horizontal)
        splitter.setChildrenCollapsible(False)
        arena_panel = QFrame()
        arena_layout = QVBoxLayout(arena_panel)
        arena_layout.setContentsMargins(12, 12, 12, 12)
        arena_layout.setSpacing(10)
        arena_title = QLabel("TACTICAL ARENA")
        arena_title.setStyleSheet("font-size: 13px; font-weight: 700; color: #f8fafc;")
        arena_title_row = QHBoxLayout()
        arena_title_row.addWidget(arena_title)
        arena_title_row.addStretch(1)
        live_status = QLabel("LIVE SIMULATION")
        live_status.setStyleSheet("font-family: Consolas; color: #34d399; font-size: 10px;")
        arena_title_row.addWidget(live_status)
        arena_layout.addLayout(arena_title_row)
        self.arena = ArenaWidget(self)
        self.arena.arena_clicked.connect(self.fire_emp_bullet)
        arena_layout.addWidget(self.arena, 1)

        movement_row = QHBoxLayout()
        movement_row.addWidget(QLabel("MOVE"))
        for label, direction in (("LEFT", "LEFT"), ("UP", "UP"), ("DOWN", "DOWN"), ("RIGHT", "RIGHT")):
            button = QPushButton(label)
            button.clicked.connect(lambda _checked=False, value=direction: self.move_robot(value))
            movement_row.addWidget(button)
        movement_row.addWidget(self.auto_pilot_button)
        movement_row.addStretch(1)
        self.fire_button = QPushButton("FIRE EMP")
        self.fire_button.clicked.connect(self.fire_emp_bullet)
        movement_row.addWidget(self.fire_button)
        arena_layout.addLayout(movement_row)

        eye_panel = QFrame()
        eye_layout = QHBoxLayout(eye_panel)
        eye_layout.setContentsMargins(10, 7, 10, 7)
        eye_layout.setSpacing(8)
        eye_layout.addWidget(QLabel("EYE CONTROL"))
        self.eye_toggle = QPushButton("OFF")
        self.eye_toggle.setCheckable(True)
        self.eye_toggle.toggled.connect(self.toggle_eye_control)
        eye_layout.addWidget(self.eye_toggle)
        self.calibrate_button = QPushButton("CALIBRATE GAZE")
        self.calibrate_button.setEnabled(False)
        self.calibrate_button.clicked.connect(self.start_gaze_calibration)
        eye_layout.addWidget(self.calibrate_button)
        dead_zone_label = QLabel("DEAD ZONE")
        dead_zone_label.setStyleSheet("font-family: Consolas; color: #94a3b8; font-size: 9px;")
        eye_layout.addWidget(dead_zone_label)
        self.dead_zone_slider = QSlider(Qt.Orientation.Horizontal)
        self.dead_zone_slider.setRange(10, 60)
        self.dead_zone_slider.setValue(28)
        self.dead_zone_slider.setMaximumWidth(72)
        self.dead_zone_slider.valueChanged.connect(self.on_dead_zone_changed)
        eye_layout.addWidget(self.dead_zone_slider)
        self.dead_zone_value = QLabel("0.28")
        self.dead_zone_value.setStyleSheet("font-family: Consolas; color: #94a3b8;")
        eye_layout.addWidget(self.dead_zone_value)
        self.gaze_label = QLabel("GAZE: CENTER")
        self.gaze_label.setStyleSheet("font-family: Consolas; color: #67e8f9; font-size: 10px;")
        eye_layout.addWidget(self.gaze_label)
        self.camera_status_label = QLabel("CAMERA OFF")
        self.camera_status_label.setStyleSheet("font-family: Consolas; color: #94a3b8; font-size: 9px;")
        eye_layout.addWidget(self.camera_status_label)
        eye_layout.addStretch(1)
        self.blink_feedback_label = QLabel("DOUBLE BLINK: READY")
        self.blink_feedback_label.setStyleSheet("font-family: Consolas; color: #a7f3d0; font-size: 9px;")
        eye_layout.addWidget(self.blink_feedback_label)
        arena_layout.addWidget(eye_panel)
        arena_layout.addWidget(QLabel("Webcam processing stays on this device. Camera access starts only when Eye Control is enabled."))
        splitter.addWidget(arena_panel)

        editor_panel = QFrame()
        editor_layout = QVBoxLayout(editor_panel)
        editor_layout.setContentsMargins(16, 14, 16, 14)
        editor_layout.setSpacing(9)
        self.challenge_title = QLabel()
        self.challenge_title.setStyleSheet("font-size: 16px; font-weight: 700; color: #f8fafc;")
        editor_header = QHBoxLayout()
        editor_header.addWidget(self.challenge_title, 1)
        self.language_badge = QLabel("PYTHON 3")
        self.language_badge.setStyleSheet(
            "font-family: Consolas; color: #34d399; border: 1px solid #334155; "
            "border-radius: 6px; padding: 6px 9px;"
        )
        editor_header.addWidget(self.language_badge)
        editor_layout.addLayout(editor_header)
        self.challenge_description = QLabel()
        self.challenge_description.setWordWrap(True)
        self.challenge_description.setStyleSheet("color: #cbd5e1; font-size: 11px;")
        editor_layout.addWidget(self.challenge_description)

        bottleneck = QFrame()
        bottleneck_layout = QVBoxLayout(bottleneck)
        bottleneck_layout.setContentsMargins(10, 8, 10, 8)
        bottleneck_title = QLabel("SYSTEM BOTTLENECK")
        bottleneck_title.setStyleSheet("font-size: 10px; font-weight: 700; color: #fbbf24;")
        bottleneck_layout.addWidget(bottleneck_title)
        self.bottleneck_label = QLabel()
        self.bottleneck_label.setWordWrap(True)
        self.bottleneck_label.setStyleSheet("font-size: 10px; color: #fcd34d;")
        bottleneck_layout.addWidget(self.bottleneck_label)
        editor_layout.addWidget(bottleneck)

        self.complexity_label = QLabel()
        self.complexity_label.setStyleSheet("font-family: Consolas; color: #6ee7b7; font-size: 10px;")
        editor_layout.addWidget(self.complexity_label)
        self.hint_label = QLabel()
        self.hint_label.setWordWrap(True)
        self.hint_label.setStyleSheet("color: #fcd34d; font-size: 10px;")
        editor_layout.addWidget(self.hint_label)

        code_header = QHBoxLayout()
        code_header.addWidget(QLabel("SOLUTION EDITOR"))
        code_header.addStretch(1)
        self.load_solution_button = QPushButton("LOAD REFERENCE")
        self.load_solution_button.clicked.connect(self.load_reference_solution)
        code_header.addWidget(self.load_solution_button)
        editor_layout.addLayout(code_header)
        self.editor = QPlainTextEdit()
        self.editor.setTabStopDistance(32)
        self.editor.setFont(QFont("Consolas", 10))
        self.editor.setStyleSheet(
            "background: #020617; color: #d1fae5; border: 1px solid #1e293b; "
            "border-radius: 8px; padding: 8px;"
        )
        editor_layout.addWidget(self.editor, 1)

        action_row = QHBoxLayout()
        self.run_tests_button = QPushButton("RUN TESTS")
        self.run_tests_button.clicked.connect(self.run_tests)
        action_row.addWidget(self.run_tests_button)
        self.deploy_button = QPushButton("DEPLOY VERIFIED PATCH")
        self.deploy_button.clicked.connect(self.deploy_patch)
        action_row.addWidget(self.deploy_button)
        editor_layout.addLayout(action_row)
        self.results = QTextEdit()
        self.results.setReadOnly(True)
        self.results.setMaximumHeight(125)
        self.results.setPlaceholderText("TERMINAL  ·  Test output and arena events appear here.")
        editor_layout.addWidget(self.results)
        splitter.addWidget(editor_panel)
        splitter.setSizes([590, 810])
        outer.addWidget(splitter, 1)

        footer = QHBoxLayout()
        self.game_status_label = QLabel(self.game_status)
        self.game_status_label.setStyleSheet("font-family: Consolas; color: #94a3b8; font-size: 10px;")
        footer.addWidget(self.game_status_label)
        footer.addStretch(1)
        footer.addWidget(QLabel(
            "SYSTEM DEVELOPED BY MAHDI ISLAM CHOWDHURY AND SYED ARFAT MAHI  ·  "
            "METROPOLITAN UNIVERSITY, CSE  ·  © 2026"
        ))
        outer.addLayout(footer)

        self.setCentralWidget(root)
        self.refresh_wave_buttons()
        self.update_challenge_panel()
        self.update_ammo_label()

    def refresh_wave_buttons(self) -> None:
        for index, button in enumerate(self.wave_buttons):
            if index + 1 == self.wave:
                button.setStyleSheet(
                    "background: #052e2b; color: #6ee7b7; border: 1px solid #10b981; "
                    "border-radius: 7px; font-weight: 700;"
                )
            elif index + 1 < self.wave:
                button.setStyleSheet(
                    "background: #1e293b; color: #cbd5e1; border: 1px solid #334155; "
                    "border-radius: 7px;"
                )
            else:
                button.setStyleSheet(
                    "background: #020617; color: #64748b; border: 1px solid #1e293b; "
                    "border-radius: 7px;"
                )

    @property
    def current_challenge(self) -> Dict:
        return self.challenges[self.challenge_ids[self.wave - 1]]

    def on_wave_selected(self, index: int) -> None:
        if index < 0:
            return
        challenge_id = self.wave_picker.itemData(index)
        challenge = self.challenges[challenge_id]
        self.wave = challenge["wave"]
        self.robot_x = self.target_x = 70.0
        self.robot_y = self.target_y = 220.0
        self.game_over = False
        self.game_status = "GRID OPERATIONAL"
        self.wave_started = time.perf_counter()
        self.spawn_wave()
        self.refresh_wave_buttons()
        self.update_challenge_panel()
        self.update_status()

    def on_difficulty_changed(self, value: str) -> None:
        self.red_line_x = {"Easy": 170, "Normal": 220, "Nightmare": 260}[value]
        self.speed_multiplier = {"Easy": 0.65, "Normal": 1.2, "Nightmare": 1.55}[value]

    def update_challenge_panel(self) -> None:
        challenge = self.current_challenge
        self.challenge_title.setText(f"{challenge['title']}  ·  {challenge['subtitle']}")
        self.challenge_description.setText(challenge["description"])
        self.bottleneck_label.setText(challenge["bottleneckReason"])
        self.complexity_label.setText(
            f"TARGET {challenge['targetComplexity']}  ·  DEADLINE < {challenge['targetMs']}ms"
        )
        self.hint_label.setText("HINT: " + "  ".join(challenge["hints"]))
        self.editor.setPlainText(challenge["templates"]["python"])
        self.results.clear()

    def load_reference_solution(self) -> None:
        solution = self.current_challenge["referenceSolutions"].get("python")
        if solution:
            self.editor.setPlainText(solution)

    def spawn_wave(self) -> None:
        self.wave_started = time.perf_counter()
        palette = ["#22d3ee", "#facc15", "#a3e635", "#e879f9", "#fb7185"]
        count = 2 if self.wave == 5 else 3 if self.wave == 6 else min(self.wave, 3)
        base_speed = (0.65 + self.wave * 0.12) * (0.75 if self.wave >= 5 else 1.0)
        base_hp = 300 if self.wave >= 5 else 100 + self.wave * 10
        self.threats = []
        self.red_line_triggered = set()
        for index in range(count):
            radius = (30 if self.wave == 5 else 34) if self.wave >= 5 else 16 + index
            self.threats.append(Threat(
                id=f"wave_{self.wave}_enemy_{index}",
                name=f"{'Gladiator Boss' if self.wave >= 5 else 'Threat'} {index + 1}",
                x=520 + index * 75,
                y=ARENA_LANES[(index + self.wave) % len(ARENA_LANES)],
                speed=base_speed * (1 + index * 0.08),
                radius=radius,
                color=palette[(self.wave + index) % len(palette)],
                hp=base_hp,
                max_hp=base_hp,
                is_boss=self.wave >= 5,
            ))
        self.projectiles.clear()

    def restart_run(self) -> None:
        self.stop_eye_control()
        self.eye_toggle.blockSignals(True)
        self.eye_toggle.setChecked(False)
        self.eye_toggle.blockSignals(False)
        self.auto_pilot_button.blockSignals(True)
        self.auto_pilot_button.setChecked(False)
        self.auto_pilot_button.setText("MINIMAX AUTO-PILOT OFF")
        self.auto_pilot_button.blockSignals(False)
        self.auto_pilot_enabled = False
        self.wave_picker.setCurrentIndex(0)
        self.wave = 1
        self.score = 0
        self.combo = 1
        self.ammo = MAX_AMMO
        self.game_over = False
        self.robot_x = self.target_x = 70.0
        self.robot_y = self.target_y = 220.0
        self.spawn_wave()
        self.update_status()
        self.update_ammo_label()

    def toggle_auto_pilot(self, enabled: bool) -> None:
        self.auto_pilot_enabled = enabled
        if enabled and self.eye_control_enabled:
            self.eye_toggle.setChecked(False)
        self.auto_pilot_button.setText(
            "MINIMAX AUTO-PILOT ON" if enabled else "MINIMAX AUTO-PILOT OFF"
        )

    def toggle_eye_control(self, enabled: bool) -> None:
        if enabled:
            self.auto_pilot_button.setChecked(False)
            self.eye_control_enabled = True
            self.gaze_tracker.dead_zone = self.dead_zone_slider.value() / 100
            self.gaze_tracker.start_calibration()
            self.blink_detector = DoubleBlinkDetector()
            self.calibrate_button.setEnabled(True)
            self.eye_toggle.setText("ON")
            self.gaze_direction = "CENTER"
            self.gaze_label.setText("GAZE: CENTER · CALIBRATING")
            worker = WebcamFaceWorker()
            worker.sample_ready.connect(self.on_eye_sample)
            worker.status_changed.connect(self.on_camera_status)
            worker.failed.connect(self.on_camera_error)
            self.eye_worker = worker
            worker.start()
        else:
            self.stop_eye_control()

    def stop_eye_control(self) -> None:
        self.eye_control_enabled = False
        self.calibrate_button.setEnabled(False)
        self.eye_toggle.setText("OFF")
        worker = self.eye_worker
        self.eye_worker = None
        if worker is not None:
            worker.sample_ready.disconnect(self.on_eye_sample)
            worker.status_changed.disconnect(self.on_camera_status)
            worker.failed.disconnect(self.on_camera_error)
            worker.stop()
            if worker.isRunning():
                self.stopping_eye_workers.append(worker)
                worker.finished.connect(self._release_stopped_eye_worker)
            else:
                worker.deleteLater()
        self.set_gaze_direction("CENTER")
        self.camera_status_label.setText("CAMERA OFF")

    def _release_stopped_eye_worker(self) -> None:
        worker = self.sender()
        if not isinstance(worker, WebcamFaceWorker):
            return
        if worker in self.stopping_eye_workers:
            self.stopping_eye_workers.remove(worker)
        worker.deleteLater()

    def start_gaze_calibration(self) -> None:
        if not self.eye_control_enabled:
            return
        self.gaze_tracker.start_calibration()
        self.gaze_label.setText("GAZE: CENTER · CALIBRATING")

    def on_dead_zone_changed(self, value: int) -> None:
        self.dead_zone_value.setText(f"{value / 100:.2f}")
        self.gaze_tracker.dead_zone = value / 100

    def on_camera_status(self, status: str) -> None:
        self.camera_status_label.setText(status)
        if status in ("FACE NOT FOUND", "CAMERA OFF"):
            self.set_gaze_direction("CENTER")

    def on_camera_error(self, message: str) -> None:
        self.camera_status_label.setText("CAMERA ERROR")
        self.results.append(f"Eye Control could not start: {message}")
        if self.eye_toggle.isChecked():
            self.eye_toggle.setChecked(False)

    def on_eye_sample(self, gaze_x: float, gaze_y: float, ear: float, timestamp_ms: int) -> None:
        direction = self.gaze_tracker.update(gaze_x, gaze_y, timestamp_ms)
        if self.gaze_tracker.calibrating:
            self.gaze_label.setText("GAZE: CENTER · CALIBRATING")
        elif not self.gaze_tracker.calibrated:
            self.gaze_label.setText("GAZE: CENTER · CALIBRATE")
        else:
            self.set_gaze_direction(direction)
            self._apply_gaze_movement(direction, timestamp_ms)

        if self.gaze_tracker.calibrated and self.blink_detector.update(ear, timestamp_ms):
            self.fire_emp_bullet(eye_triggered=True)

    def set_gaze_direction(self, direction: str) -> None:
        if direction != self.gaze_direction:
            self.gaze_direction = direction
            self.gaze_direction_since = time.monotonic()
        self.gaze_label.setText(f"GAZE: {direction}")

    def _apply_gaze_movement(self, direction: str, timestamp_ms: int) -> None:
        if direction == "CENTER" or self.game_over or self.auto_pilot_enabled:
            return
        now = time.monotonic()
        if self.gaze_direction_since == 0:
            self.gaze_direction_since = now
        if now - self.gaze_direction_since < 0.28 or now - self.last_gaze_move < 0.22:
            return
        self.move_robot(direction)
        self.last_gaze_move = now

    def fire_emp_bullet(self, eye_triggered: bool = False) -> None:
        if self.game_over:
            return
        if self.ammo <= 0:
            self.blink_feedback_label.setText("AMMO EMPTY")
            return
        self.ammo -= 1
        self.projectiles.append(Projectile(self.robot_x + 28, self.robot_y))
        QApplication.beep()
        self.update_ammo_label()
        if eye_triggered:
            self.blink_feedback_label.setText("DOUBLE BLINK · EMP FIRED")
            QTimer.singleShot(1_000, lambda: self.blink_feedback_label.setText("DOUBLE BLINK: READY"))

    def update_ammo_label(self) -> None:
        self.ammo_label.setText(f"AMMO {self.ammo}/{MAX_AMMO}")
        self.score_summary.setText(f"SCORE: {self.score:,}")
        self.combo_summary.setText(f"MULTIPLIER: {self.combo}x")

    def move_robot(self, direction: str) -> None:
        if self.game_over or self.auto_pilot_enabled:
            return
        step = 45
        if direction == "LEFT":
            self.target_x = max(30, self.target_x - step)
        elif direction == "RIGHT":
            self.target_x = min(self.red_line_x - 35, self.target_x + step)
        elif direction == "UP":
            self.target_y = max(30, self.target_y - step)
        elif direction == "DOWN":
            self.target_y = min(370, self.target_y + step)

    def eventFilter(self, watched, event) -> bool:
        if event.type() == QEvent.Type.KeyPress and not event.isAutoRepeat():
            focus = QApplication.focusWidget()
            if focus is None or (
                focus is not self.editor and not self.editor.isAncestorOf(focus)
            ):
                key_directions = {
                    Qt.Key.Key_Left: "LEFT",
                    Qt.Key.Key_A: "LEFT",
                    Qt.Key.Key_Right: "RIGHT",
                    Qt.Key.Key_D: "RIGHT",
                    Qt.Key.Key_Up: "UP",
                    Qt.Key.Key_W: "UP",
                    Qt.Key.Key_Down: "DOWN",
                    Qt.Key.Key_S: "DOWN",
                }
                direction = key_directions.get(event.key())
                if direction:
                    self.move_robot(direction)
                    return True
        return super().eventFilter(watched, event)

    def _select_autopilot_target(self) -> Tuple[int, int]:
        start_column = max(0, min(ARENA_COLUMNS - 1, int(self.robot_x // ARENA_CELL_SIZE)))
        start_row = max(0, min(ARENA_ROWS - 1, int(self.robot_y // ARENA_CELL_SIZE)))
        max_column = max(0, min(ARENA_COLUMNS - 1, (self.red_line_x - 55) // ARENA_CELL_SIZE))
        threats = [threat for threat in self.threats if threat.active]
        safest_cell = start_row * ARENA_COLUMNS + start_column
        safest_score = float("inf")
        for row in range(ARENA_ROWS):
            for column in range(max_column + 1):
                target_x = column * ARENA_CELL_SIZE + ARENA_CELL_SIZE / 2
                target_y = row * ARENA_CELL_SIZE + ARENA_CELL_SIZE / 2
                path_cost = abs(column - start_column) + abs(row - start_row)
                risk = 0.0
                for threat in threats:
                    travel = threat.speed * self.speed_multiplier * min(path_cost * 15, 60)
                    distance = math.hypot(threat.x - travel - target_x, threat.y - target_y)
                    danger = max(0, threat.radius + 36 - distance)
                    risk += danger * danger
                score = path_cost * 8 + risk
                if score < safest_score:
                    safest_cell = row * ARENA_COLUMNS + column
                    safest_score = score
        return safest_cell, max_column

    def _run_minimax_autopilot(self, now: float) -> None:
        if not self.auto_pilot_enabled or self.game_over or now - self.last_minimax_decision < 0.18:
            return
        self.last_minimax_decision = now
        start_cell = (
            int(self.robot_y // ARENA_CELL_SIZE) * ARENA_COLUMNS
            + int(self.robot_x // ARENA_CELL_SIZE)
        )
        goal_cell, max_column = self._select_autopilot_target()
        threat_cells = sorted(
            (
                max(0, min(ARENA_ROWS - 1, int(threat.y // ARENA_CELL_SIZE))) * ARENA_COLUMNS
                + max(0, min(ARENA_COLUMNS - 1, int(threat.x // ARENA_CELL_SIZE)))
                for threat in self.threats
                if threat.active
            ),
            key=lambda cell: abs(cell // ARENA_COLUMNS - start_cell // ARENA_COLUMNS)
            + abs(cell % ARENA_COLUMNS - start_cell % ARENA_COLUMNS),
        )[:8]
        next_cell = choose_minimax_step(
            start_cell,
            goal_cell,
            threat_cells,
            ARENA_COLUMNS,
            ARENA_ROWS,
            max_column,
        )
        self.target_x = next_cell % ARENA_COLUMNS * ARENA_CELL_SIZE + ARENA_CELL_SIZE / 2
        self.target_y = next_cell // ARENA_COLUMNS * ARENA_CELL_SIZE + ARENA_CELL_SIZE / 2

    def tick(self) -> None:
        now = time.perf_counter()
        delta_frames = min(3.0, max(0.0, (now - self.last_tick) * 60))
        self.last_tick = now

        if not self.game_over:
            self._run_minimax_autopilot(now)
            self.robot_x += (self.target_x - self.robot_x) * 0.12
            self.robot_y += (self.target_y - self.robot_y) * 0.12
            elapsed_minutes = (now - self.wave_started) / 60
            speed_multiplier = self.speed_multiplier + int(elapsed_minutes) * 0.15
            if self.wave >= 5:
                speed_multiplier *= 0.75
            self.target_x = min(self.target_x, self.red_line_x - 35)
            self.robot_x = min(self.robot_x, self.red_line_x - 35)
            self.target_y = max(30, min(370, self.target_y))
            self.robot_y = max(30, min(370, self.robot_y))

            for threat in self.threats:
                if not threat.active:
                    continue
                threat.x -= threat.speed * speed_multiplier * delta_frames
                if threat.x <= self.red_line_x and threat.id not in self.red_line_triggered:
                    self.red_line_triggered.add(threat.id)
                    self._spawn_reinforcement(threat)
                if threat.x < -threat.radius:
                    threat.active = False
                if math.hypot(threat.x - self.robot_x, threat.y - self.robot_y) <= threat.radius + 22:
                    self.game_over = True
                    self.game_status = "AUTOMATON DESTROYED · RESTART"
                    self.auto_pilot_enabled = False
                    self.auto_pilot_button.setChecked(False)

        for projectile in list(self.projectiles):
            projectile.x += projectile.speed * delta_frames
            projectile.life -= 1
            target = next(
                (
                    threat for threat in self.threats
                    if threat.active
                    and math.hypot(projectile.x - threat.x, projectile.y - threat.y)
                    <= projectile.radius + threat.radius
                ),
                None,
            )
            if target is not None:
                self.projectiles.remove(projectile)
                self._damage_threat(target)
            elif projectile.life <= 0 or projectile.x > ARENA_WIDTH:
                self.projectiles.remove(projectile)

        for spark in list(self.sparks):
            spark.x += spark.vx
            spark.y += spark.vy
            spark.vx *= 0.96
            spark.vy *= 0.96
            spark.life -= 1
            if spark.life <= 0:
                self.sparks.remove(spark)

        self.game_status_label.setText(self.game_status)
        self.update_ammo_label()
        self.arena.update()

    def _spawn_reinforcement(self, source: Threat) -> None:
        active_count = sum(threat.active for threat in self.threats)
        limit = {"Easy": 8, "Normal": 12, "Nightmare": 16}[self.difficulty_picker.currentText()]
        if self.wave <= 4 and active_count >= limit:
            return
        if active_count >= 24:
            return
        self.clone_sequence += 1
        self.threats.append(Threat(
            id=f"reinforcement_{self.clone_sequence}",
            name="Reinforcement",
            x=ARENA_WIDTH + source.radius,
            y=random.choice(ARENA_LANES),
            speed=source.speed * (0.72 if self.wave <= 4 else 1),
            radius=source.radius,
            color=source.color,
            hp=source.max_hp,
            max_hp=source.max_hp,
            is_boss=source.is_boss,
        ))

    def _damage_threat(self, threat: Threat) -> None:
        threat.hits += 1
        threat.hp = max(0, threat.max_hp * (1 - threat.hits / 5))
        for _ in range(12):
            angle = random.random() * math.tau
            speed = random.uniform(1.5, 4.0)
            self.sparks.append(Spark(
                threat.x,
                threat.y,
                math.cos(angle) * speed,
                math.sin(angle) * speed,
                18,
                random.choice((threat.color, "#cffafe", "#ffffff")),
            ))
        QApplication.beep()
        if threat.hits >= 5:
            threat.active = False
            self.score += 100 * self.combo
            self.combo = min(10, self.combo + 1)
            self.game_status = "EMP HIT · TARGET DESTROYED"
            self._spawn_reinforcement(threat)
        else:
            self.game_status = f"EMP HIT · {5 - threat.hits} MORE TO DESTROY"

    def update_status(self) -> None:
        self.game_status_label.setText(self.game_status)
        self.arena.update()

    def run_tests(self) -> None:
        if self.test_worker is not None and self.test_worker.isRunning():
            return
        self.deploy_after_tests = False
        self._start_tests()

    def deploy_patch(self) -> None:
        if self.test_worker is not None and self.test_worker.isRunning():
            return
        self.deploy_after_tests = True
        self._start_tests()

    def _start_tests(self) -> None:
        source = self.editor.toPlainText()
        if not source.strip():
            QMessageBox.warning(self, "Python solution required", "Enter a Python solution before running tests.")
            return
        self.run_tests_button.setEnabled(False)
        self.deploy_button.setEnabled(False)
        self.results.setPlainText("Running Python test cases...")
        self.test_worker = TestWorker(source, self.current_challenge["testCases"])
        self.test_worker.results_ready.connect(self.on_tests_finished)
        self.test_worker.finished.connect(self.on_test_worker_finished)
        self.test_worker.start()

    def on_test_worker_finished(self) -> None:
        self.run_tests_button.setEnabled(True)
        self.deploy_button.setEnabled(True)

    def on_tests_finished(self, results: List[Dict]) -> None:
        passed = sum(result["passed"] for result in results)
        lines = [f"TESTS: {passed}/{len(results)} PASSED"]
        for result in results:
            marker = "PASS" if result["passed"] else "FAIL"
            lines.append(f"[{marker}] {result['description']}")
            if not result["passed"]:
                lines.append(f"  expected: {result['expected']}")
                lines.append(f"  actual:   {result['actual']}")
        self.results.setPlainText("\n".join(lines))
        if self.deploy_after_tests and passed == len(results):
            self._deploy_verified_patch()
        self.deploy_after_tests = False

    def _deploy_verified_patch(self) -> None:
        for threat in self.threats:
            if threat.active:
                threat.active = False
                self.score += 100
        self.combo = min(10, self.combo + 1)
        self.ammo = MAX_AMMO
        self.game_status = "PATCH DEPLOYED · THREATS CLEARED"
        self.results.append("\nPATCH VERIFIED AND DEPLOYED.")
        self.update_ammo_label()
        if self.wave < len(self.challenge_ids):
            QTimer.singleShot(1_200, lambda: self.wave_picker.setCurrentIndex(self.wave))
        else:
            self.game_status = "ALL WAVES CLEARED · VICTORY"
        self.update_status()

    def closeEvent(self, event) -> None:
        self.stop_eye_control()
        for worker in self.stopping_eye_workers:
            worker.wait()
        if self.test_worker is not None and self.test_worker.isRunning():
            self.test_worker.wait(3_000)
        event.accept()


def main() -> int:
    smoke_test = "--smoke-test" in sys.argv
    app = QApplication(sys.argv)
    window = RuntimeSurvivorWindow(smoke_test=smoke_test)
    window.show()
    return app.exec()


if __name__ == "__main__":
    raise SystemExit(main())
