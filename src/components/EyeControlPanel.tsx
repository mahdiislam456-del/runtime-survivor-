import { useEffect, useRef, useState } from 'react';
import { Eye, EyeOff, Focus } from 'lucide-react';
import type { FaceLandmarker } from '@mediapipe/tasks-vision';
import { EyeControlTracker, extractEyeMetrics } from '../utils/eyeControl.ts';
import type { GazeDirection } from '../utils/eyeControl.ts';

const TASKS_VISION_WASM_URL =
  'https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@1.3.0/wasm';
const FACE_LANDMARKER_MODEL_URL =
  'https://storage.googleapis.com/mediapipe-models/face_landmarker/face_landmarker/float16/1/face_landmarker.task';

interface EyeControlPanelProps {
  enabled: boolean;
  disabled: boolean;
  onEnabledChange: (enabled: boolean) => void;
  onMove: (direction: GazeDirection) => void;
  onFire: () => void;
}

export function EyeControlPanel({
  enabled,
  disabled,
  onEnabledChange,
  onMove,
  onFire
}: EyeControlPanelProps) {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const trackerRef = useRef(new EyeControlTracker());
  const onMoveRef = useRef(onMove);
  const onFireRef = useRef(onFire);
  const feedbackTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [deadZone, setDeadZone] = useState(0.28);
  const [direction, setDirection] = useState<GazeDirection>('CENTER');
  const [calibrated, setCalibrated] = useState(false);
  const [cameraStatus, setCameraStatus] = useState('CAMERA OFF');
  const [fireFeedback, setFireFeedback] = useState('DOUBLE BLINK: READY');

  onMoveRef.current = onMove;
  onFireRef.current = onFire;

  useEffect(() => {
    trackerRef.current.setDeadZone(deadZone);
  }, [deadZone]);

  useEffect(() => {
    if (!enabled) {
      trackerRef.current.reset();
      setDirection('CENTER');
      setCalibrated(false);
      setCameraStatus('CAMERA OFF');
      return;
    }

    const tracker = trackerRef.current;
    tracker.startCalibration();
    setDirection('CENTER');
    setCalibrated(false);
    setCameraStatus('REQUESTING CAMERA');

    let cancelled = false;
    let stream: MediaStream | null = null;
    let landmarker: FaceLandmarker | null = null;
    let animationFrame = 0;
    let lastProcessedAt = 0;
    let processingFailed = false;
    const video = videoRef.current;

    const setStatus = (status: string) => {
      setCameraStatus((current) => current === status ? current : status);
    };

    const releaseCamera = () => {
      if (animationFrame) window.cancelAnimationFrame(animationFrame);
      landmarker?.close();
      landmarker = null;
      stream?.getTracks().forEach((track) => track.stop());
      stream = null;
      if (video) {
        video.pause();
        video.srcObject = null;
      }
    };

    const processFrame = (timestamp: number) => {
      if (cancelled || processingFailed) return;
      animationFrame = window.requestAnimationFrame(processFrame);
      if (!landmarker || !video || video.readyState < HTMLMediaElement.HAVE_CURRENT_DATA) return;
      if (timestamp - lastProcessedAt < 40) return;
      lastProcessedAt = timestamp;

      try {
        const result = landmarker.detectForVideo(video, timestamp);
        const landmarks = result.faceLandmarks[0];
        if (!landmarks) {
          setStatus('FACE NOT FOUND');
          setDirection('CENTER');
          return;
        }

        const metrics = extractEyeMetrics(landmarks, video.videoWidth / video.videoHeight);
        const sample = tracker.update(
          metrics.gazeX,
          metrics.gazeY,
          metrics.eyeAspectRatio,
          timestamp
        );
        setDirection((current) => current === sample.direction ? current : sample.direction);
        setCalibrated((current) => current === sample.calibrated ? current : sample.calibrated);
        if (sample.calibrating) {
          setStatus('CALIBRATING · LOOK AT CENTER');
        } else {
          setStatus('FACE TRACKING · LOCAL ONLY');
        }

        if (sample.shouldFire) {
          setFireFeedback('DOUBLE BLINK · EMP FIRED');
          onFireRef.current();
          if (feedbackTimeoutRef.current) clearTimeout(feedbackTimeoutRef.current);
          feedbackTimeoutRef.current = setTimeout(
            () => setFireFeedback('DOUBLE BLINK: READY'),
            1_000
          );
        }
      } catch (error) {
        processingFailed = true;
        const message = error instanceof Error ? error.message : String(error);
        console.error('Eye tracking failed:', error);
        setStatus(`TRACKING ERROR · ${message}`);
        setDirection('CENTER');
        releaseCamera();
      }
    };

    const startCamera = async () => {
      try {
        if (!navigator.mediaDevices?.getUserMedia) {
          throw new Error('Camera access is unavailable in this browser context.');
        }
        stream = await navigator.mediaDevices.getUserMedia({
          audio: false,
          video: { facingMode: 'user' }
        });
        if (cancelled || !video) {
          stream.getTracks().forEach((track) => track.stop());
          stream = null;
          return;
        }

        video.srcObject = stream;
        video.playsInline = true;
        await video.play();
        setStatus('LOADING FACE LANDMARKER');

        const { FaceLandmarker, FilesetResolver } = await import('@mediapipe/tasks-vision');
        const visionFiles = await FilesetResolver.forVisionTasks(TASKS_VISION_WASM_URL);
        if (cancelled) return;

        landmarker = await FaceLandmarker.createFromOptions(visionFiles, {
          baseOptions: { modelAssetPath: FACE_LANDMARKER_MODEL_URL },
          runningMode: 'VIDEO',
          numFaces: 1,
          minFaceDetectionConfidence: 0.5,
          minFacePresenceConfidence: 0.5,
          minTrackingConfidence: 0.5
        });
        if (cancelled) {
          releaseCamera();
          return;
        }

        setStatus('CAMERA ACTIVE · LOCAL PROCESSING');
        animationFrame = window.requestAnimationFrame(processFrame);
      } catch (error) {
        if (cancelled) return;
        const message = error instanceof Error ? error.message : String(error);
        console.error('Eye Control could not start:', error);
        setStatus(`CAMERA ERROR · ${message}`);
        releaseCamera();
      }
    };

    void startCamera();
    return () => {
      cancelled = true;
      releaseCamera();
    };
  }, [enabled]);

  useEffect(() => {
    if (!enabled || disabled || !calibrated || direction === 'CENTER') return;
    const movementTimer = window.setInterval(() => onMoveRef.current(direction), 240);
    return () => window.clearInterval(movementTimer);
  }, [calibrated, direction, disabled, enabled]);

  useEffect(() => () => {
    if (feedbackTimeoutRef.current) clearTimeout(feedbackTimeoutRef.current);
  }, []);

  const handleCalibrate = () => {
    trackerRef.current.startCalibration();
    setDirection('CENTER');
    setCalibrated(false);
    setCameraStatus('CALIBRATING · LOOK AT CENTER');
  };

  return (
    <div className="flex flex-col gap-2 border-t border-slate-800/80 pt-3">
      <video ref={videoRef} className="hidden" muted playsInline aria-hidden="true" />
      <div className="flex flex-wrap items-center gap-2 text-xs">
        <span className="font-semibold text-slate-200">Eye Control</span>
        <button
          type="button"
          aria-pressed={enabled}
          disabled={disabled}
          onClick={() => onEnabledChange(!enabled)}
          className={`inline-flex items-center gap-1.5 rounded border px-3 py-1.5 font-mono transition-colors ${
            enabled
              ? 'border-emerald-700 bg-emerald-950/50 text-emerald-200'
              : 'border-slate-700 bg-slate-800 text-slate-300 hover:bg-slate-700'
          } disabled:cursor-not-allowed disabled:opacity-40`}
        >
          {enabled ? <Eye className="h-3.5 w-3.5" /> : <EyeOff className="h-3.5 w-3.5" />}
          Eye Control {enabled ? 'ON' : 'OFF'}
        </button>
        <button
          type="button"
          disabled={!enabled || disabled}
          onClick={handleCalibrate}
          className="inline-flex items-center gap-1.5 rounded bg-slate-800 px-3 py-1.5 font-mono text-slate-300 transition-colors hover:bg-slate-700 disabled:cursor-not-allowed disabled:opacity-40"
        >
          <Focus className="h-3.5 w-3.5 text-cyan-400" />
          Calibrate Gaze
        </button>
        <label className="flex items-center gap-2 font-mono text-slate-400">
          Dead zone
          <input
            type="range"
            min="10"
            max="60"
            value={Math.round(deadZone * 100)}
            onChange={(event) => {
              const nextDeadZone = Number(event.target.value) / 100;
              setDeadZone(nextDeadZone);
              trackerRef.current.setDeadZone(nextDeadZone);
            }}
            className="w-20 accent-emerald-400"
            aria-label="Gaze neutral dead zone"
          />
          <span className="w-8 text-cyan-300">{deadZone.toFixed(2)}</span>
        </label>
        <span className="font-mono font-semibold text-cyan-300" aria-live="polite">
          GAZE: {direction}
        </span>
        <span className="font-mono text-slate-400" role="status" aria-live="polite">
          {enabled ? cameraStatus : 'CAMERA OFF'}
        </span>
        <span className="ml-auto font-mono text-emerald-300" aria-live="polite">
          {fireFeedback}
        </span>
      </div>
      <p className="text-[10px] text-slate-500">
        Camera frames are processed locally; model and runtime files load only when Eye Control is enabled.
      </p>
    </div>
  );
}
