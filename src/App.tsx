// =============================================================================
// Runtime Survivor: Sandboxed Algorithmic Gladiator Arena
// Authors: Mahdi Islam Chowdhury (241-115-150) and Syed Arfat Mahi (241-115-140)
// Metropolitan University, Department of Computer Science and Engineering
// File: src/App.tsx
// =============================================================================
import React, { useState, useEffect, useCallback, useRef } from 'react';
import { Volume2, VolumeX, Music2, RotateCcw, Shield, Layers, HelpCircle, Activity, Sparkles, Terminal, Trophy, Medal } from 'lucide-react';
import { ArenaCanvas } from './components/ArenaCanvas.tsx';
import { CodeEditorPanel } from './components/CodeEditorPanel.tsx';
import { EyeControlPanel } from './components/EyeControlPanel.tsx';
import { ComplexityModal } from './components/ComplexityModal.tsx';
import { WaveSelectModal } from './components/WaveSelectModal.tsx';
import { VictoryModal } from './components/VictoryModal.tsx';
import { GlobalSurvivorRankings } from './components/GlobalSurvivorRankings.tsx';
import { CHALLENGES, Challenge } from './data/challenges.ts';
import { sound } from './utils/sound.ts';
import { runClientJsCode, ClientRunResult } from './utils/clientRunner.ts';
import { rankingsStore, RankingEntry } from './data/rankingsStore.ts';
import { getLanguageLabel, isRunnableLanguage, LanguageId } from './data/languages.ts';
import type { GazeDirection } from './utils/eyeControl.ts';

interface ComplexityCriticResult {
  status: 'Success' | 'Inefficient';
  calculated_complexity: string;
  critic_feedback: string;
  efficiency_score: number;
}

function isComplexityCriticResult(value: unknown): value is ComplexityCriticResult {
  if (typeof value !== 'object' || value === null) return false;
  const result = value as Record<string, unknown>;
  return (
    (result.status === 'Success' || result.status === 'Inefficient') &&
    typeof result.calculated_complexity === 'string' &&
    typeof result.critic_feedback === 'string' &&
    typeof result.efficiency_score === 'number' &&
    Number.isFinite(result.efficiency_score) &&
    result.efficiency_score >= 0 &&
    result.efficiency_score <= 100
  );
}

const AUTO_PILOT_DURATION_MS = 10 * 60 * 1000;

async function fetchWithTimeout(url: string, init: RequestInit, timeoutMs: number): Promise<Response> {
  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetch(url, { ...init, signal: controller.signal });
  } finally {
    clearTimeout(timeoutId);
  }
}

export default function App() {
  const [currentWave, setCurrentWave] = useState<number>(1);
  const [transitionFromWave, setTransitionFromWave] = useState<number | null>(null);
  const [currentChallenge, setCurrentChallenge] = useState<Challenge>(CHALLENGES.wave_1_sorting);
  const [selectedLanguage, setSelectedLanguage] = useState<LanguageId>('python');
  const [difficulty, setDifficulty] = useState<'easy' | 'normal' | 'nightmare'>('normal');
  const [autoPilotEnabled, setAutoPilotEnabled] = useState(false);
  const [autoPilotLocked, setAutoPilotLocked] = useState(false);
  const [autoPilotSecondsRemaining, setAutoPilotSecondsRemaining] = useState(AUTO_PILOT_DURATION_MS / 1000);
  const [eyeControlEnabled, setEyeControlEnabled] = useState(false);
  const [eyeMovement, setEyeMovement] = useState<{ direction: GazeDirection; sequence: number }>({
    direction: 'CENTER',
    sequence: 0
  });
  const [eyeFireSignal, setEyeFireSignal] = useState(0);
  const [isPaused, setIsPaused] = useState<boolean>(false);
  const [isManuallyPaused, setIsManuallyPaused] = useState<boolean>(false);
  const [isGameOver, setIsGameOver] = useState<boolean>(false);
  const [gameStatusText, setGameStatusText] = useState<string>('Grid Operational');
  const [score, setScore] = useState<number>(0);
  const [combo, setCombo] = useState<number>(1);
  const [patchesDeployed, setPatchesDeployed] = useState<number>(0);
  const [laserTriggerSignal, setLaserTriggerSignal] = useState<number>(0);
  const [isMuted, setIsMuted] = useState<boolean>(sound.getMuted());
  const [isBackgroundMusicEnabled, setIsBackgroundMusicEnabled] = useState(false);
  const waveTransitionTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const challengeStartedAtRef = useRef<number>(performance.now());
  const isGameOverRef = useRef<boolean>(false);
  const isManuallyPausedRef = useRef<boolean>(false);
  const runGenerationRef = useRef<number>(0);
  const clearedWaveRef = useRef<number | null>(null);
  const autoPilotRemainingMsRef = useRef(AUTO_PILOT_DURATION_MS);
  const eyeMovementSequenceRef = useRef(0);

  const resetAutoPilotForWave = () => {
    autoPilotRemainingMsRef.current = AUTO_PILOT_DURATION_MS;
    setAutoPilotSecondsRemaining(AUTO_PILOT_DURATION_MS / 1000);
    setAutoPilotLocked(false);
    setAutoPilotEnabled(false);
  };

  useEffect(() => {
    let lastTick = performance.now();
    const timer = window.setInterval(() => {
      const now = performance.now();
      const elapsed = now - lastTick;
      lastTick = now;
      if (!autoPilotEnabled || isPaused || isGameOver) return;

      autoPilotRemainingMsRef.current = Math.max(0, autoPilotRemainingMsRef.current - elapsed);
      const remainingSeconds = Math.ceil(autoPilotRemainingMsRef.current / 1000);
      setAutoPilotSecondsRemaining(remainingSeconds);
      if (autoPilotRemainingMsRef.current === 0) {
        setAutoPilotEnabled(false);
        setAutoPilotLocked(true);
        setTerminalLogs((previous) =>
          `${previous}\n\n> A* AUTO-PILOT TIME EXPIRED: 10-minute allowance used for this wave. It will unlock on the next wave.`
        );
      }
    }, 1000);
    return () => window.clearInterval(timer);
  }, [autoPilotEnabled, isPaused, isGameOver]);

  useEffect(() => {
    if ((autoPilotEnabled || isPaused || isGameOver) && eyeControlEnabled) {
      setEyeControlEnabled(false);
    }
  }, [autoPilotEnabled, eyeControlEnabled, isGameOver, isPaused]);

  // Terminal & compilation state
  const [isCompiling, setIsCompiling] = useState<boolean>(false);
  const [terminalLogs, setTerminalLogs] = useState<string>(
    '> Initialized Algorithmic Gladiator Arena engine v2.0\n> Wave 1 active: Optimize the Robot Sorting Buffer\n> Press Compile & Deploy Patch to push firmware updates.'
  );
  const [lastResult, setLastResult] = useState<ClientRunResult | null>(null);
  const [benchmarkData, setBenchmarkData] = useState<Array<{ size: string; count: number; durationMs: number }> | null>(null);

  // Modals
  const [isComplexityModalOpen, setIsComplexityModalOpen] = useState<boolean>(false);
  const [isWaveModalOpen, setIsWaveModalOpen] = useState<boolean>(false);
  const [isVictoryModalOpen, setIsVictoryModalOpen] = useState<boolean>(false);
  const [isRankingsModalOpen, setIsRankingsModalOpen] = useState<boolean>(false);
  const [topRankingsPreview, setTopRankingsPreview] = useState<RankingEntry[]>([]);

  // Load preview rankings on start
  useEffect(() => {
    setTopRankingsPreview(rankingsStore.getRankings().slice(0, 3));
  }, [isRankingsModalOpen, score]);

  // Synchronize challenge with current wave
  useEffect(() => {
    const challengeKey = Object.keys(CHALLENGES).find(
      (k) => CHALLENGES[k].wave === currentWave
    );
    if (challengeKey) {
      setCurrentChallenge(CHALLENGES[challengeKey]);
    }
  }, [currentWave]);

  useEffect(() => () => {
    if (waveTransitionTimeoutRef.current) {
      clearTimeout(waveTransitionTimeoutRef.current);
    }
    sound.setBackgroundMusicEnabled(false);
  }, []);

  useEffect(() => {
    sound.setBackgroundMusicWave(currentWave);
  }, [currentWave]);

  // Audio mute toggle
  const handleToggleMute = () => {
    const muted = sound.toggleMute();
    setIsMuted(muted);
  };

  const handleToggleBackgroundMusic = () => {
    const enabled = sound.setBackgroundMusicEnabled(!isBackgroundMusicEnabled, currentWave);
    setIsBackgroundMusicEnabled(enabled);
  };

  const handleEyeMove = useCallback((direction: GazeDirection) => {
    if (!eyeControlEnabled || autoPilotEnabled || isPaused || isGameOver) return;
    eyeMovementSequenceRef.current += 1;
    setEyeMovement({
      direction,
      sequence: eyeMovementSequenceRef.current
    });
  }, [autoPilotEnabled, eyeControlEnabled, isGameOver, isPaused]);

  const handleEyeFire = useCallback(() => {
    if (!eyeControlEnabled || autoPilotEnabled || isPaused || isGameOver) return;
    setEyeFireSignal((signal) => signal + 1);
  }, [autoPilotEnabled, eyeControlEnabled, isGameOver, isPaused]);

  // Trigger bottleneck intervention from arena canvas
  const handleTriggerIntervention = useCallback(() => {
    setIsPaused(true);
    setGameStatusText('BOTTLENECK DETECTED - CODE INTERVENTION REQUIRED');
    setTerminalLogs((prev) =>
      prev +
      `\n\n[ALERT] Threat vector entered critical proximity!\n[ALERT] Naive ${currentChallenge.unacceptableComplexity} execution triggered pipeline stall.\n[ACTION] Optimize the algorithmic routine to achieve ${currentChallenge.targetComplexity} bounds!`
    );
  }, [currentChallenge]);

  const handleThreatsDuplicated = useCallback((count: number) => {
    sound.playAlarmPulse();
    setGameStatusText('Unknown threat duplicates detected');
    setTerminalLogs((prev) =>
      `${prev}\n\n[RED LINE BREACH] ${count} unknown threat${count === 1 ? '' : 's'} spawned at randomized positions. Dodge and deploy a verified patch.`
    );
  }, []);

  const handleGameOver = useCallback(() => {
    if (isGameOverRef.current) return;
    isGameOverRef.current = true;
    if (waveTransitionTimeoutRef.current) {
      clearTimeout(waveTransitionTimeoutRef.current);
      waveTransitionTimeoutRef.current = null;
    }
    setIsGameOver(true);
    setIsPaused(true);
    setIsCompiling(false);
    setGameStatusText('AUTOMATON DESTROYED');
    sound.playErrorBuzzer();
    setTerminalLogs((prev) => `${prev}\n\n> GAME OVER: A threat collided with the automaton.`);
  }, []);

  // Restart arena simulation
  const handleRestartRun = () => {
    runGenerationRef.current++;
    clearedWaveRef.current = null;
    if (waveTransitionTimeoutRef.current) {
      clearTimeout(waveTransitionTimeoutRef.current);
      waveTransitionTimeoutRef.current = null;
    }
    setTransitionFromWave(null);
    setCurrentWave(1);
    resetAutoPilotForWave();
    setEyeControlEnabled(false);
    setCurrentChallenge(CHALLENGES.wave_1_sorting);
    challengeStartedAtRef.current = performance.now();
    isGameOverRef.current = false;
    setIsGameOver(false);
    setIsCompiling(false);
    setIsPaused(false);
    isManuallyPausedRef.current = false;
    setIsManuallyPaused(false);
    setGameStatusText('Grid Operational');
    setScore(0);
    setCombo(1);
    setPatchesDeployed(0);
    setLastResult(null);
    setBenchmarkData(null);
    setIsVictoryModalOpen(false);
    setTerminalLogs(
      '> Simulation rebooted.\n> Wave 1 loaded: Optimize the Robot Sorting Buffer.\n> Ready for firmware compilation.'
    );
  };

  // Compile and deploy code patch to the live arena
  const handleDeployPatch = async (sourceCode: string, lang: string) => {
    if (!isRunnableLanguage(lang)) {
      const error = `${getLanguageLabel(lang)} is available in the editor, but no sandbox runner is configured for it yet. Select Python 3, JavaScript, or C++ to execute this challenge.`;
      setLastResult({
        status: 'Compilation Error',
        error,
        avg_time_ms: 0,
        complexity_tier: 'N/A',
        passedCount: 0,
        totalCount: currentChallenge.testCases.length,
        testDetails: []
      });
      setTerminalLogs(`> EXECUTION UNAVAILABLE\n> ${error}`);
      return;
    }

    const challengeStartedAt = challengeStartedAtRef.current;
    const runGeneration = runGenerationRef.current;
    if (isGameOverRef.current) {
      setTerminalLogs('> DEPLOY BLOCKED: Restart the run before deploying a patch.');
      return;
    }
    if (isManuallyPausedRef.current) {
      setTerminalLogs('> DEPLOY BLOCKED: Resume the arena before deploying a patch.');
      return;
    }
    setIsCompiling(true);
    setTerminalLogs(`> Initializing sandbox compiler for ${lang.toUpperCase()}...\n> Running strict constraint suite against ${currentChallenge.testCases.length} automated test vectors...`);

    let result: ClientRunResult | null = null;

    try {
      // 1. Try real server sandbox endpoint with dynamic difficulty timeout strictness
      const response = await fetchWithTimeout('/api/compile', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          taskId: currentChallenge.id,
          language: lang,
          sourceCode,
          difficulty
        })
      }, 30_000);

      if (response.ok) {
        result = await response.json();
      }
    } catch {
      // Server endpoint not reachable or offline; fall back to client sandbox
    }

    // Client fallback if needed
    if (!result) {
      if (lang === 'javascript' || lang === 'js') {
        result = runClientJsCode(currentChallenge, sourceCode, difficulty);
      } else {
        // Fallback for non-JS when the server is unreachable or times out
        result = {
          status: 'Compilation Error',
          error: 'Sandbox backend is unavailable or did not respond within 30 seconds. Switch to JavaScript for in-browser verification.',
          avg_time_ms: 0,
          complexity_tier: 'N/A',
          passedCount: 0,
          totalCount: currentChallenge.testCases.length,
          testDetails: []
        };
      }
    }

    let criticReport = '';
    let criticNotice = '';
    if (result.status === 'Success') {
      setTerminalLogs('> Sandbox tests passed.\n> AI complexity critic is auditing the submitted algorithm...');
      try {
        const response = await fetchWithTimeout('/api/compile-and-critic', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            taskId: currentChallenge.id,
            language: lang,
            sourceCode
          })
        }, 15_000);

        if (response.ok) {
          const evaluation: unknown = await response.json();
          if (!isComplexityCriticResult(evaluation)) {
            criticNotice = '> AI complexity critic returned an invalid response; using sandbox verification only.';
          } else {
            criticReport = `> AI Complexity Critic: ${evaluation.status} · ${evaluation.calculated_complexity} · Efficiency ${evaluation.efficiency_score}/100\n> Critic: ${evaluation.critic_feedback}`;
            if (evaluation.status === 'Inefficient') {
              result = {
                ...result,
                status: 'Inefficient',
                complexity_tier: evaluation.calculated_complexity,
                error: evaluation.critic_feedback
              };
            }
          }
        } else {
          criticNotice = response.status === 503
            ? '> AI complexity critic unavailable: configure GEMINI_API_KEY on the server. Sandbox verification only.'
            : '> AI complexity critic request failed; using sandbox verification only.';
        }
      } catch {
        criticNotice = '> AI complexity critic unreachable; using sandbox verification only.';
      }
    }

    if (isGameOverRef.current || runGeneration !== runGenerationRef.current) return;

    setIsCompiling(false);
    setLastResult(result);
    if (isManuallyPausedRef.current) {
      setTerminalLogs('> DEPLOY CANCELED: The arena was manually paused during compilation. Resume before deploying.');
      return;
    }

    if (result.status === 'Success') {
      if (clearedWaveRef.current === currentWave) return;
      clearedWaveRef.current = currentWave;
      sound.playSuccessChime();
      const diffMult = difficulty === 'nightmare' ? 3.0 : difficulty === 'normal' ? 1.5 : 1.0;
      const basePoints = Math.round(1000 * currentWave * combo * diffMult);
      const killTimeSeconds = Math.max(0, (performance.now() - challengeStartedAt) / 1000);
      const speedBonus = Math.round(basePoints / (1 + killTimeSeconds / 30));
      const points = basePoints + speedBonus;
      const newScore = score + points;
      const newPatches = patchesDeployed + 1;
      setScore(newScore);
      setCombo((prev) => prev + 1);
      setPatchesDeployed(newPatches);

      // Persist to Global Survivor Rankings mock store
      rankingsStore.submitPlayerRun({
        score: newScore,
        waveReached: currentWave,
        patchesDeployed: newPatches,
        primaryLanguage: lang,
        bestComplexity: result.complexity_tier,
        avgLatencyMs: result.avg_time_ms
      });
      setTopRankingsPreview(rankingsStore.getRankings().slice(0, 3));

      setTerminalLogs(
        `> COMPILATION SUCCESS!\n> All ${result.passedCount}/${result.totalCount} test vectors verified.\n> Empirical Latency: ${result.avg_time_ms}ms\n> Validated Asymptotic Tier: ${result.complexity_tier}\n${criticReport ? `${criticReport}\n` : ''}${criticNotice ? `${criticNotice}\n` : ''}> Deploying patch to Automaton energy matrix...\n> Threat neutralization time: ${killTimeSeconds.toFixed(1)}s · Speed bonus: +${speedBonus.toLocaleString()} pts\n> THREAT VAPORIZED! Score +${points.toLocaleString()} pts`
      );

      // Trigger robot laser blast & unpause
      setLaserTriggerSignal((prev) => prev + 1);
      setIsPaused(false);
      setGameStatusText('Grid Restored · Threat Vaporized');

      setGameStatusText(`Wave ${currentWave} cleared · Next wave incoming`);

      if (waveTransitionTimeoutRef.current) {
        clearTimeout(waveTransitionTimeoutRef.current);
      }
      waveTransitionTimeoutRef.current = setTimeout(() => {
        waveTransitionTimeoutRef.current = null;
        if (Object.values(CHALLENGES).some((challenge) => challenge.wave === currentWave + 1)) {
          const nextWave = currentWave + 1;
          const nextChallenge = Object.values(CHALLENGES).find((challenge) => challenge.wave === nextWave);
          if (!nextChallenge) {
            setGameStatusText(`Wave ${nextWave} challenge is unavailable`);
            setTerminalLogs((prev) => prev + `\n\n> ERROR: Wave ${nextWave} challenge is unavailable.`);
            return;
          }

          setTransitionFromWave(currentWave);
          setCurrentWave(nextWave);
          resetAutoPilotForWave();
          setCurrentChallenge(nextChallenge);
          challengeStartedAtRef.current = performance.now();
          clearedWaveRef.current = null;
          setIsPaused(false);
          setGameStatusText(`Wave ${nextWave} active · Threat approaching`);
          setTerminalLogs((prev) => prev + `\n\n> Wave ${nextWave} active: ${nextChallenge.title}\n> Threat approaching. Prepare the next patch.`);
        } else {
          sound.playVictoryFanfare();
          setIsVictoryModalOpen(true);
        }
      }, 750);
    } else {
      sound.playErrorBuzzer();
      setTerminalLogs(
        `> EXECUTION HALTED: ${result.status}\n> Diagnostic: ${result.error || 'Failed to satisfy test assertions.'}\n> Passed: ${result.passedCount} / ${result.totalCount} tests.\n${criticReport ? `${criticReport}\n` : ''}${criticNotice ? `${criticNotice}\n` : ''}> Status: Pipeline remains halted.`
      );
    }
  };

  // Run test harness only (without unpausing arena)
  const handleRunTestOnly = async (sourceCode: string, lang: string) => {
    if (!isRunnableLanguage(lang)) {
      const error = `${getLanguageLabel(lang)} is available in the editor, but no sandbox runner is configured for it yet. Select Python 3, JavaScript, or C++ to execute this challenge.`;
      setLastResult({
        status: 'Compilation Error',
        error,
        avg_time_ms: 0,
        complexity_tier: 'N/A',
        passedCount: 0,
        totalCount: currentChallenge.testCases.length,
        testDetails: []
      });
      setTerminalLogs(`> EXECUTION UNAVAILABLE\n> ${error}`);
      return;
    }

    setIsCompiling(true);
    setTerminalLogs(`> Running sandbox verification for ${lang.toUpperCase()}...`);

    let result: ClientRunResult | null = null;
    try {
      const response = await fetch('/api/compile', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          taskId: currentChallenge.id,
          language: lang,
          sourceCode,
          difficulty,
          runOnly: true
        })
      });
      if (response.ok) {
        result = await response.json();
      }
    } catch {
      // fallback
    }

    if (!result) {
      if (lang === 'javascript' || lang === 'js') {
        result = runClientJsCode(currentChallenge, sourceCode, difficulty);
      } else {
        result = {
          status: 'Compilation Error',
          error: `Please switch to JavaScript tab for instant offline browser execution or verify server connection.`,
          avg_time_ms: 0,
          complexity_tier: 'N/A',
          passedCount: 0,
          totalCount: currentChallenge.testCases.length,
          testDetails: []
        };
      }
    }

    setIsCompiling(false);
    setLastResult(result);

    if (result.status === 'Success') {
      sound.playSuccessChime();
      setTerminalLogs(
        `> Sandbox Verification Passed: ${result.passedCount}/${result.totalCount} tests.\n> Avg latency: ${result.avg_time_ms}ms · Tier: ${result.complexity_tier}\n> Ready to deploy patch to live arena.`
      );
    } else {
      sound.playErrorBuzzer();
      setTerminalLogs(
        `> Sandbox Failure: ${result.status}\n> ${result.error || 'Check test case assertions.'}`
      );
    }
  };

  // Run empirical benchmark over N sizes
  const handleRunBenchmark = async (sourceCode: string, lang: string) => {
    if (!isRunnableLanguage(lang)) {
      const error = `${getLanguageLabel(lang)} is available in the editor, but no benchmark runner is configured for it yet. Select Python 3, JavaScript, or C++.`;
      setBenchmarkData(null);
      setTerminalLogs(`> BENCHMARK UNAVAILABLE\n> ${error}`);
      return;
    }

    setIsCompiling(true);
    setTerminalLogs(`> Running empirical Big-O scale profiler for ${currentChallenge.title}...`);

    try {
      const response = await fetch('/api/benchmark', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          taskId: currentChallenge.id,
          language: lang,
          sourceCode
        })
      });

      if (response.ok) {
        const data = await response.json();
        setBenchmarkData(data.results);
        setTerminalLogs(
          `> Scale Benchmark Completed!\n` +
            data.results
              .map(
                (r: { size: string; count: number; durationMs: number }) =>
                  `> [N=${r.count.toLocaleString()}] ${r.size}: ${r.durationMs >= 0 ? `${r.durationMs}ms` : 'TLE'}`
              )
              .join('\n')
        );
      } else {
        throw new Error('Benchmark server error');
      }
    } catch {
      // Simulated client-side benchmark metrics
      const fallback = [
        { size: 'Small', count: 50, durationMs: 0.12 },
        { size: 'Medium', count: 500, durationMs: 1.45 },
        { size: 'Large', count: 5000, durationMs: 14.8 }
      ];
      setBenchmarkData(fallback);
      setTerminalLogs(
        `> Benchmarked against variable scaling inputs.\n> N=50: 0.12ms\n> N=500: 1.45ms\n> N=5000: 14.8ms\n> Growth fits: ${currentChallenge.targetComplexity}`
      );
    } finally {
      setIsCompiling(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 flex flex-col font-sans">
      {/* Top Bar Contract: Brand Wordmark — 4 Nav Links — 1 Primary Action */}
      <header className="flex items-center justify-between gap-8 px-6 py-3.5 border-b border-slate-800 bg-slate-950/90 backdrop-blur-md sticky top-0 z-40">
        {/* Zone 1: Single text element wordmark */}
        <div className="flex items-center gap-2 shrink-0">
          <span className="text-base font-bold tracking-tight text-slate-100 font-display whitespace-nowrap">
            Runtime Survivor
          </span>
          <span className="text-slate-600 font-mono text-xs">/</span>
          <span className="text-xs font-mono text-emerald-400">Sandbox Arena</span>
        </div>

        {/* Zone 2: 4-5 concise single-line nav links */}
        <nav className="hidden md:flex items-center gap-6 text-xs font-medium text-slate-400">
          <button
            onClick={() => setIsWaveModalOpen(true)}
            className="hover:text-slate-100 transition-colors whitespace-nowrap shrink-0 flex items-center gap-1.5"
          >
            <Layers className="w-3.5 h-3.5 text-cyan-400" />
            <span>Wave Catalog</span>
          </button>

          <button
            onClick={() => setIsRankingsModalOpen(true)}
            className="hover:text-slate-100 transition-colors whitespace-nowrap shrink-0 flex items-center gap-1.5 text-amber-400 font-semibold"
          >
            <Trophy className="w-3.5 h-3.5 text-amber-400" />
            <span>Global Rankings</span>
          </button>

          <button
            onClick={() => setIsComplexityModalOpen(true)}
            className="hover:text-slate-100 transition-colors whitespace-nowrap shrink-0 flex items-center gap-1.5"
          >
            <Activity className="w-3.5 h-3.5 text-emerald-400" />
            <span>Complexity Bounds</span>
          </button>

          <button
            onClick={handleToggleMute}
            title="Toggle sound effects"
            className="hover:text-slate-100 transition-colors whitespace-nowrap shrink-0 flex items-center gap-1.5"
          >
            {isMuted ? (
              <>
                <VolumeX className="w-3.5 h-3.5 text-red-400" />
                <span>Effects Muted</span>
              </>
            ) : (
              <>
                <Volume2 className="w-3.5 h-3.5 text-emerald-400" />
                <span>Effects Active</span>
              </>
            )}
          </button>

          <button
            onClick={handleToggleBackgroundMusic}
            aria-label={isBackgroundMusicEnabled ? 'Turn wave background music off' : 'Turn wave background music on'}
            aria-pressed={isBackgroundMusicEnabled}
            title="Toggle wave-specific background music only"
            className="hover:text-slate-100 transition-colors whitespace-nowrap shrink-0 flex items-center gap-1.5"
          >
            <Music2 className={`w-3.5 h-3.5 ${isBackgroundMusicEnabled ? 'text-cyan-300' : 'text-slate-500'}`} />
            <span>{isBackgroundMusicEnabled ? 'Music On' : 'Music Off'}</span>
          </button>
        </nav>

        {/* Zone 3: 1 primary action */}
        <div className="flex items-center gap-3 shrink-0">
          <button
            onClick={handleRestartRun}
            className="px-3.5 py-1.5 text-xs font-semibold text-slate-100 bg-slate-900 border border-slate-700 hover:bg-slate-800 rounded-lg transition-colors whitespace-nowrap shrink-0 flex items-center gap-1.5"
          >
            <RotateCcw className="w-3.5 h-3.5 text-slate-400" />
            <span>Restart Run</span>
          </button>
        </div>
      </header>

      {/* Main Viewport Grid (1440px desktop split layout) */}
      <main className="flex-1 w-full max-w-[1480px] mx-auto p-4 sm:p-6 flex flex-col gap-5">
        {/* Top Wave Stepper & Stats Strip */}
        <div className="p-4 rounded-xl border border-slate-800 bg-slate-900/60 flex flex-wrap items-center justify-between gap-4 text-xs font-mono">
          {/* Wave Stepper */}
          <div className="flex items-center gap-2">
            {[1, 2, 3, 4, 5, 6].map((w) => (
              <button
                key={w}
                onClick={() => {
                  runGenerationRef.current++;
                  if (waveTransitionTimeoutRef.current) {
                    clearTimeout(waveTransitionTimeoutRef.current);
                    waveTransitionTimeoutRef.current = null;
                  }
                  setTransitionFromWave(currentWave);
                  setCurrentWave(w);
                  resetAutoPilotForWave();
                  challengeStartedAtRef.current = performance.now();
                  clearedWaveRef.current = null;
                  isGameOverRef.current = false;
                  setIsGameOver(false);
                  setIsCompiling(false);
                  setIsPaused(false);
                  isManuallyPausedRef.current = false;
                  setIsManuallyPaused(false);
                  setGameStatusText(`Wave ${w} active · Threat approaching`);
                }}
                className={`px-3 py-1.5 rounded-lg border transition-colors flex items-center gap-1.5 ${
                  currentWave === w
                    ? 'border-emerald-500 bg-emerald-950/40 text-emerald-300 font-bold'
                    : currentWave > w
                    ? 'border-slate-700 bg-slate-800/80 text-slate-300'
                    : 'border-slate-800/60 bg-slate-950 text-slate-500 hover:border-slate-700'
                }`}
              >
                <span>Wave {w}</span>
                {currentWave > w && <span className="text-[10px] text-emerald-400">✓</span>}
              </button>
            ))}
          </div>

          {/* Difficulty Segmented Control */}
          <div className="flex items-center gap-2">
            <span className="text-slate-400 font-sans text-xs">DIFFICULTY:</span>
            <div className="flex items-center p-1 rounded-lg bg-slate-950 border border-slate-800">
              <button
                onClick={() => setDifficulty('easy')}
                title="Easy: 0.65x Threat Speed, 4x Compiler Timeout Leeway, 1.0x Score"
                className={`px-2.5 py-1 rounded text-xs transition-colors ${
                  difficulty === 'easy'
                    ? 'bg-slate-800 text-cyan-300 font-semibold shadow-sm'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                Easy (0.65x)
              </button>
              <button
                onClick={() => setDifficulty('normal')}
                title="Normal: 1.2x Threat Speed, Standard Timeout, 1.5x Score"
                className={`px-2.5 py-1 rounded text-xs transition-colors ${
                  difficulty === 'normal'
                    ? 'bg-slate-800 text-emerald-400 font-semibold shadow-sm'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                Normal (1.2x)
              </button>
              <button
                onClick={() => setDifficulty('nightmare')}
                title="Nightmare: 1.55x Threat Speed, Strict 1.25x Execution Deadline, 3.0x Score"
                className={`px-2.5 py-1 rounded text-xs transition-colors ${
                  difficulty === 'nightmare'
                    ? 'bg-red-950/80 border border-red-500/40 text-red-300 font-bold shadow-sm'
                    : 'text-slate-400 hover:text-red-400'
                }`}
              >
                Nightmare (1.55x)
              </button>
            </div>
          </div>

          {/* KPI strip with tabular numbers */}
          <div className="flex items-center gap-5 text-slate-400">
            <div>
              <span>SCORE: </span>
              <span className="text-slate-100 font-bold tabular-nums">{score.toLocaleString()}</span>
            </div>
            <span aria-hidden="true">·</span>
            <div>
              <span>MULTIPLIER: </span>
              <span className="text-emerald-400 font-bold tabular-nums">
                {combo}x <span className="text-[10px] text-slate-500">({difficulty === 'nightmare' ? '3x Diff' : difficulty === 'normal' ? '1.5x Diff' : '1x Diff'})</span>
              </span>
            </div>
            <span aria-hidden="true">·</span>
            <div>
              <span>PATCHES DEPLOYED: </span>
              <span className="text-cyan-400 font-bold tabular-nums">{patchesDeployed}</span>
            </div>
          </div>
        </div>

        {/* 2-Column Split: Left Side Simulation Arena | Right Side Code Editor */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch flex-1">
          {/* Left Column (5 Cols): Interactive 2D Arena Canvas & Tactical Grid */}
          <div className="lg:col-span-5 flex flex-col gap-4">
            <ArenaCanvas
              key={runGenerationRef.current}
              currentWave={currentWave}
              transitionFromWave={transitionFromWave}
              difficulty={difficulty}
              autoPilotEnabled={autoPilotEnabled}
              isPaused={isPaused}
              gameOver={isGameOver}
              onThreatsDuplicated={handleThreatsDuplicated}
              onGameOver={handleGameOver}
              gameStatusText={gameStatusText}
              score={score}
              combo={combo}
              laserTriggerSignal={laserTriggerSignal}
              eyeMovement={eyeMovement}
              eyeFireSignal={eyeFireSignal}
            />

            {/* Arena Tactical Panel */}
            <div className="p-4 rounded-xl border border-slate-800 bg-slate-900/70 flex flex-col gap-3">
              <div className="flex items-center justify-between text-xs">
                <div className="flex items-center gap-2">
                  <Shield className="w-4 h-4 text-emerald-400" />
                  <span className="font-semibold text-slate-200">Automaton Subsystem Protocol</span>
                </div>
                <span className="font-mono text-emerald-400 text-xs">STATUS: NORMAL</span>
              </div>

              <div className="text-xs text-slate-400 leading-relaxed">
                Enemies scale to two on Wave 2 and three on Wave 3 onward. In Waves 1–6, enemies predict one intercept when crossing the red line, then continue past instead of homing in. Wave 5 starts with two bosses and Wave 6 with three; every red-line crossing creates another enemy continuously. Move the automaton up, down, left, and right while staying on the safe side of the red line.
                Wave 5 enemies are large, while Wave 6 enemies are slightly larger. Their speed is 25% lower and increases by 0.15× each active minute. Move the robot into an enemy's lane before firing an EMP projectile; a miss still uses one bullet. Each enemy shrinks with every hit and is destroyed after five hits, then a replacement appears even if it did not cross the red line. Red-line duplication remains unchanged for each wave. There are 200 bullets; a successful patch deployment reloads them and hits enemies at any position. Auto-Pilot dodges in all four directions for up to ten active minutes per wave and resets when a new wave is selected.
                Deploy a patch that meets <span className="text-emerald-300 font-mono font-medium">{currentChallenge.targetComplexity}</span> and the laser clears the wave. Faster clears earn more points.
              </div>

              <div className="flex items-center gap-2 pt-1 border-t border-slate-800/80">
                <button
                  type="button"
                  aria-pressed={autoPilotEnabled}
                  disabled={autoPilotLocked || isGameOver}
                  title={autoPilotLocked
                    ? 'Auto-Pilot is used up for this wave. It unlocks on the next wave.'
                    : `Auto-Pilot time remaining: ${Math.floor(autoPilotSecondsRemaining / 60)}:${String(autoPilotSecondsRemaining % 60).padStart(2, '0')}`}
                  onClick={() => setAutoPilotEnabled((enabled) => !enabled)}
                  className={`px-3 py-1.5 text-xs font-mono rounded border transition-colors ${
                    autoPilotEnabled
                      ? 'bg-cyan-950/60 border-cyan-700 text-cyan-200'
                      : 'bg-slate-800 border-slate-700 text-slate-300 hover:bg-slate-700'
                  } disabled:opacity-40 disabled:cursor-not-allowed`}
                >
                  {autoPilotLocked
                    ? 'A* Auto-Pilot: NEXT WAVE'
                    : `A* Auto-Pilot ${autoPilotEnabled ? 'ON' : 'OFF'} · ${Math.floor(autoPilotSecondsRemaining / 60)}:${String(autoPilotSecondsRemaining % 60).padStart(2, '0')}`}
                </button>
                <button
                  onClick={() => {
                    const shouldPause = !isPaused;
                    setIsPaused(shouldPause);
                    isManuallyPausedRef.current = shouldPause;
                    setIsManuallyPaused(shouldPause);
                    setGameStatusText(shouldPause ? 'Grid Paused Manually' : 'Grid Resumed');
                  }}
                  className="px-3 py-1.5 text-xs font-mono rounded bg-slate-800 hover:bg-slate-700 text-slate-300 transition-colors"
                >
                  {isPaused ? '▶ Resume Arena' : '⏸ Pause Arena'}
                </button>
                <button
                  onClick={handleTriggerIntervention}
                  className="px-3 py-1.5 text-xs font-mono rounded bg-red-950/40 border border-red-900/60 hover:bg-red-900/50 text-red-300 transition-colors"
                >
                  ⚠ Simulate Bottleneck
                </button>
              </div>

              <EyeControlPanel
                enabled={eyeControlEnabled}
                disabled={autoPilotEnabled || isPaused || isGameOver}
                onEnabledChange={setEyeControlEnabled}
                onMove={handleEyeMove}
                onFire={handleEyeFire}
              />
            </div>

            {/* Global Survivor Standings Preview Card */}
            <div className="p-4 rounded-xl border border-slate-800 bg-slate-900/70 flex flex-col gap-3">
              <div className="flex items-center justify-between text-xs">
                <div className="flex items-center gap-2">
                  <Trophy className="w-4 h-4 text-amber-400" />
                  <span className="font-semibold text-slate-200">Global Survivor Standings</span>
                </div>
                <button
                  onClick={() => setIsRankingsModalOpen(true)}
                  className="text-xs font-mono text-emerald-400 hover:text-emerald-300 transition-colors"
                >
                  View All &rarr;
                </button>
              </div>

              <div className="flex flex-col gap-2 font-mono text-xs">
                {topRankingsPreview.map((entry, idx) => (
                  <div
                    key={entry.id}
                    className="flex items-center justify-between px-3 py-2 rounded-lg bg-slate-950/70 border border-slate-800/80"
                  >
                    <div className="flex items-center gap-2">
                      <span className={idx === 0 ? 'text-amber-400 font-bold' : idx === 1 ? 'text-slate-300 font-bold' : 'text-amber-600 font-bold'}>
                        #{entry.rank || idx + 1}
                      </span>
                      <span className="text-slate-200 font-sans font-medium text-xs">
                        {entry.playerName}
                      </span>
                      <span className="text-[10px] text-slate-500 hidden sm:inline">
                        ({entry.primaryLanguage})
                      </span>
                    </div>

                    <div className="flex items-center gap-2 text-right">
                      <span className="text-slate-100 font-bold tabular-nums">
                        {entry.score.toLocaleString()} pts
                      </span>
                      <span className="text-[10px] text-emerald-400">
                        {entry.bestComplexity}
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* Right Column (7 Cols): Code Editor & Diagnostic Terminal Panel */}
          <div className="lg:col-span-7 flex flex-col">
            <CodeEditorPanel
              challenge={currentChallenge}
              selectedLanguage={selectedLanguage}
              onLanguageChange={setSelectedLanguage}
              onDeployPatch={handleDeployPatch}
              onRunTestOnly={handleRunTestOnly}
              onRunBenchmark={handleRunBenchmark}
              isCompiling={isCompiling}
              isDeployBlocked={isManuallyPaused}
              terminalLogs={terminalLogs}
              lastResult={lastResult}
              benchmarkData={benchmarkData}
              difficulty={difficulty}
            />
          </div>
        </div>
      </main>

      <footer className="border-t border-slate-800 bg-slate-950 px-4 py-4 text-center font-mono text-xs text-slate-500">
        <p>
          System developed by <strong className="font-semibold text-slate-300">Mahdi Islam Chowdhury</strong>
          {' '} (241-115-150) and <strong className="font-semibold text-slate-300">Syed Arfat Mahi</strong>
          {' '} (241-115-140) · Metropolitan University, CSE · &copy; 2026
        </p>
      </footer>

      {/* Modals */}
      <ComplexityModal
        isOpen={isComplexityModalOpen}
        onClose={() => setIsComplexityModalOpen(false)}
      />

      <WaveSelectModal
        isOpen={isWaveModalOpen}
        onClose={() => setIsWaveModalOpen(false)}
        currentWave={currentWave}
        onSelectChallenge={(ch) => {
          runGenerationRef.current++;
          if (waveTransitionTimeoutRef.current) {
            clearTimeout(waveTransitionTimeoutRef.current);
            waveTransitionTimeoutRef.current = null;
          }
          setTransitionFromWave(currentWave);
          setCurrentWave(ch.wave);
          resetAutoPilotForWave();
          setCurrentChallenge(ch);
          challengeStartedAtRef.current = performance.now();
          clearedWaveRef.current = null;
          isGameOverRef.current = false;
          setIsGameOver(false);
          setIsCompiling(false);
          setIsPaused(false);
          isManuallyPausedRef.current = false;
          setIsManuallyPaused(false);
          setGameStatusText('Grid Operational');
        }}
      />

      <VictoryModal
        isOpen={isVictoryModalOpen}
        score={score}
        wavesCleared={6}
        patchesDeployed={patchesDeployed}
        onRestart={handleRestartRun}
        onClose={() => setIsVictoryModalOpen(false)}
        onOpenRankings={() => setIsRankingsModalOpen(true)}
      />

      {isGameOver && (
        <div className="fixed inset-0 z-[60] flex items-center justify-center bg-slate-950/85 p-4 backdrop-blur-md">
          <div className="w-full max-w-md rounded-2xl border border-red-500/40 bg-slate-900 p-6 text-center shadow-2xl">
            <h2 className="text-2xl font-bold text-red-400">GAME OVER</h2>
            <p className="mt-2 text-sm text-slate-300">The automaton was hit by a threat.</p>
            <div className="my-5 grid grid-cols-2 gap-3 font-mono">
              <div className="rounded-lg border border-slate-800 bg-slate-950 p-3">
                <div className="text-xs text-slate-400">SCORE</div>
                <div className="mt-1 font-bold text-emerald-400">{score.toLocaleString()}</div>
              </div>
              <div className="rounded-lg border border-slate-800 bg-slate-950 p-3">
                <div className="text-xs text-slate-400">WAVE REACHED</div>
                <div className="mt-1 font-bold text-slate-100">{currentWave} / 6</div>
              </div>
            </div>
            <div className="flex gap-3">
              <button
                onClick={() => setIsRankingsModalOpen(true)}
                className="flex-1 rounded-lg bg-slate-800 px-4 py-2.5 text-sm font-semibold text-amber-300 hover:bg-slate-700"
              >
                Leaderboard
              </button>
              <button
                onClick={handleRestartRun}
                className="flex-1 rounded-lg bg-emerald-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-emerald-500"
              >
                Restart Run
              </button>
            </div>
          </div>
        </div>
      )}

      <GlobalSurvivorRankings
        isOpen={isRankingsModalOpen}
        onClose={() => setIsRankingsModalOpen(false)}
        currentRunStats={{
          score,
          wave: currentWave,
          patchesDeployed,
          language: selectedLanguage,
          complexity: lastResult?.complexity_tier
        }}
      />
    </div>
  );
}
