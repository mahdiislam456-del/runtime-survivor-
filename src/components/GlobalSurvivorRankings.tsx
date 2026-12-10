// =============================================================================
// Runtime Survivor: Sandboxed Algorithmic Gladiator Arena
// Authors: Mahdi Islam Chowdhury (241-115-150) and Syed Arfat Mahi (241-115-140)
// Metropolitan University, Department of Computer Science and Engineering
// File: src/components/GlobalSurvivorRankings.tsx
// =============================================================================
import React, { useState, useEffect } from 'react';
import { Trophy, Medal, Award, Flame, Filter, UserCheck, RefreshCw, X, Send } from 'lucide-react';
import { rankingsStore, RankingEntry } from '../data/rankingsStore.ts';

interface GlobalSurvivorRankingsProps {
  isOpen: boolean;
  onClose: () => void;
  currentRunStats?: {
    score: number;
    wave: number;
    patchesDeployed: number;
    language: string;
    complexity?: string;
  };
}

export const GlobalSurvivorRankings: React.FC<GlobalSurvivorRankingsProps> = ({
  isOpen,
  onClose,
  currentRunStats
}) => {
  const [rankings, setRankings] = useState<RankingEntry[]>([]);
  const [languageFilter, setLanguageFilter] = useState<string>('all');
  const [waveFilter, setWaveFilter] = useState<number>(0);
  const [playerNameInput, setPlayerNameInput] = useState<string>('Pilot_Omega');
  const [callsignInput, setCallsignInput] = useState<string>('SANDBOX_VIPER');
  const [submissionFeedback, setSubmissionFeedback] = useState<string | null>(null);

  const loadData = () => {
    const list = rankingsStore.getRankings(languageFilter, waveFilter);
    setRankings(list);
  };

  useEffect(() => {
    if (isOpen) {
      loadData();
    }
  }, [isOpen, languageFilter, waveFilter]);

  if (!isOpen) return null;

  const handleManualSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentRunStats) return;

    const res = rankingsStore.submitPlayerRun({
      playerName: playerNameInput,
      callsign: callsignInput,
      score: currentRunStats.score,
      waveReached: currentRunStats.wave,
      patchesDeployed: currentRunStats.patchesDeployed,
      primaryLanguage: currentRunStats.language,
      bestComplexity: currentRunStats.complexity || 'O(N log N)'
    });

    setSubmissionFeedback(
      `Logged! You placed #${res.rank} globally with ${currentRunStats.score.toLocaleString()} points.`
    );
    loadData();

    setTimeout(() => {
      setSubmissionFeedback(null);
    }, 4000);
  };

  const handleResetDefaults = () => {
    rankingsStore.resetToFactory();
    loadData();
    setSubmissionFeedback('Leaderboard restored to factory seed.');
    setTimeout(() => setSubmissionFeedback(null), 3000);
  };

  const playerEntry = rankings.find((r) => r.isCurrentPlayer);

  return (
    <div className="fixed inset-0 z-[70] flex items-center justify-center p-4 bg-slate-950/85 backdrop-blur-md">
      <div className="relative w-full max-w-4xl rounded-2xl border border-slate-800 bg-slate-900 shadow-2xl flex flex-col max-h-[90vh] overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-800 bg-slate-950">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-lg bg-emerald-950/60 border border-emerald-500/30 flex items-center justify-center text-emerald-400">
              <Trophy className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-base font-bold text-slate-100 font-display tracking-tight">
                Global Survivor Rankings
              </h2>
              <p className="text-xs text-slate-400 mt-0.5">
                Verified high-score records across asymptotic optimization runs
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={handleResetDefaults}
              title="Reset rankings to default seed"
              className="p-1.5 rounded-lg text-slate-400 hover:text-slate-200 hover:bg-slate-800 transition-colors text-xs flex items-center gap-1 font-mono"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Reset Seed</span>
            </button>
            <button
              onClick={onClose}
              className="p-1.5 rounded-lg text-slate-400 hover:text-slate-100 hover:bg-slate-800 transition-colors"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Current Player Status Bar & Submission Widget */}
        {currentRunStats && (
          <div className="px-6 py-3 bg-slate-950/60 border-b border-slate-800 flex flex-wrap items-center justify-between gap-3 text-xs">
            <div className="flex items-center gap-3 text-slate-300 font-mono">
              <span className="text-emerald-400 font-semibold">CURRENT ACTIVE RUN:</span>
              <span>Score: <strong className="text-slate-100 tabular-nums">{currentRunStats.score.toLocaleString()}</strong></span>
              <span aria-hidden="true" className="text-slate-600">·</span>
              <span>Wave: <strong className="text-slate-100 tabular-nums">{currentRunStats.wave}</strong></span>
              <span aria-hidden="true" className="text-slate-600">·</span>
              <span>Patches: <strong className="text-cyan-400 tabular-nums">{currentRunStats.patchesDeployed}</strong></span>
            </div>

            <form onSubmit={handleManualSubmit} className="flex items-center gap-2">
              <input
                type="text"
                value={playerNameInput}
                onChange={(e) => setPlayerNameInput(e.target.value)}
                placeholder="Pilot Name"
                className="px-2.5 py-1 text-xs rounded bg-slate-900 border border-slate-700 text-slate-200 focus:outline-none focus:border-emerald-500 font-mono w-28 sm:w-32"
              />
              <button
                type="submit"
                className="px-3 py-1 text-xs font-semibold text-white bg-emerald-600 hover:bg-emerald-500 rounded transition-colors flex items-center gap-1.5"
              >
                <Send className="w-3 h-3" />
                <span>Save Run</span>
              </button>
            </form>
          </div>
        )}

        {/* Feedback message */}
        {submissionFeedback && (
          <div className="px-6 py-2 bg-emerald-950/40 border-b border-emerald-900/60 text-xs font-mono text-emerald-300 flex items-center gap-2">
            <UserCheck className="w-4 h-4 text-emerald-400" />
            <span>{submissionFeedback}</span>
          </div>
        )}

        {/* Filters Toolbar */}
        <div className="px-6 py-3 border-b border-slate-800 bg-slate-900/70 flex flex-wrap items-center justify-between gap-3 text-xs">
          {/* Language filter buttons */}
          <div className="flex items-center gap-1 p-1 bg-slate-950 rounded-lg border border-slate-800">
            <button
              onClick={() => setLanguageFilter('all')}
              className={`px-3 py-1 rounded font-medium transition-colors ${
                languageFilter === 'all'
                  ? 'bg-slate-800 text-slate-100 font-semibold'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              All Languages
            </button>
            <button
              onClick={() => setLanguageFilter('python')}
              className={`px-3 py-1 rounded font-medium transition-colors ${
                languageFilter === 'python'
                  ? 'bg-slate-800 text-emerald-400 font-semibold'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              Python 3
            </button>
            <button
              onClick={() => setLanguageFilter('javascript')}
              className={`px-3 py-1 rounded font-medium transition-colors ${
                languageFilter === 'javascript'
                  ? 'bg-slate-800 text-cyan-400 font-semibold'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              JavaScript
            </button>
            <button
              onClick={() => setLanguageFilter('c++')}
              className={`px-3 py-1 rounded font-medium transition-colors ${
                languageFilter === 'c++'
                  ? 'bg-slate-800 text-amber-400 font-semibold'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              C++
            </button>
          </div>

          {/* Wave filter buttons */}
          <div className="flex items-center gap-1.5 font-mono text-slate-400">
            <span>Filter Wave:</span>
            <button
              onClick={() => setWaveFilter(0)}
              className={`px-2 py-0.5 rounded border transition-colors ${
                waveFilter === 0
                  ? 'border-emerald-500 bg-emerald-950/40 text-emerald-300'
                  : 'border-slate-800 text-slate-400 hover:text-slate-200'
              }`}
            >
              All
            </button>
            <button
              onClick={() => setWaveFilter(3)}
              className={`px-2 py-0.5 rounded border transition-colors ${
                waveFilter === 3
                  ? 'border-emerald-500 bg-emerald-950/40 text-emerald-300'
                  : 'border-slate-800 text-slate-400 hover:text-slate-200'
              }`}
            >
              Wave 3+
            </button>
            <button
              onClick={() => setWaveFilter(5)}
              className={`px-2 py-0.5 rounded border transition-colors ${
                waveFilter === 5
                  ? 'border-emerald-500 bg-emerald-950/40 text-emerald-300'
                  : 'border-slate-800 text-slate-400 hover:text-slate-200'
              }`}
            >
              Wave 5+
            </button>
          </div>
        </div>

        {/* Leaderboard Table Content */}
        <div className="flex-1 overflow-y-auto">
          <table className="w-full text-left text-xs border-collapse">
            <thead className="bg-slate-950/90 text-slate-400 font-mono text-[11px] sticky top-0 z-10 border-b border-slate-800">
              <tr>
                <th className="py-2.5 px-4 w-14">RANK</th>
                <th className="py-2.5 px-4">GLADIATOR PILOT</th>
                <th className="py-2.5 px-4 text-right">SCORE</th>
                <th className="py-2.5 px-4 text-center">WAVE</th>
                <th className="py-2.5 px-4 text-center">PATCHES</th>
                <th className="py-2.5 px-4">LANGUAGE</th>
                <th className="py-2.5 px-4 font-mono">ASYMPTOTIC TIER</th>
                <th className="py-2.5 px-4 text-right">RECORDED</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/60 font-sans">
              {rankings.map((entry) => {
                const isTop1 = entry.rank === 1;
                const isTop2 = entry.rank === 2;
                const isTop3 = entry.rank === 3;
                const isPlayer = entry.isCurrentPlayer;

                return (
                  <tr
                    key={entry.id}
                    className={`transition-colors ${
                      isPlayer
                        ? 'bg-emerald-950/30 hover:bg-emerald-950/40 font-medium'
                        : 'hover:bg-slate-850 hover:bg-slate-800/40'
                    }`}
                  >
                    {/* Rank */}
                    <td className="py-3 px-4 font-mono font-bold text-xs">
                      {isTop1 ? (
                        <div className="flex items-center gap-1 text-amber-400">
                          <Medal className="w-4 h-4 fill-amber-400/20" />
                          <span>#1</span>
                        </div>
                      ) : isTop2 ? (
                        <div className="flex items-center gap-1 text-slate-300">
                          <Medal className="w-4 h-4 fill-slate-300/20" />
                          <span>#2</span>
                        </div>
                      ) : isTop3 ? (
                        <div className="flex items-center gap-1 text-amber-600">
                          <Medal className="w-4 h-4 fill-amber-600/20" />
                          <span>#3</span>
                        </div>
                      ) : (
                        <span className="text-slate-500 tabular-nums">#{entry.rank}</span>
                      )}
                    </td>

                    {/* Pilot Name & Callsign */}
                    <td className="py-3 px-4">
                      <div className="flex items-center gap-2">
                        <div>
                          <div className="font-semibold text-slate-100 flex items-center gap-1.5">
                            <span>{entry.playerName}</span>
                            {isPlayer && (
                              <span className="text-[10px] text-emerald-400 font-mono font-normal">
                                [YOU]
                              </span>
                            )}
                          </div>
                          <div className="text-[11px] font-mono text-slate-400 tracking-wider">
                            {entry.callsign}
                          </div>
                        </div>
                      </div>
                    </td>

                    {/* Score */}
                    <td className="py-3 px-4 text-right font-mono font-bold text-slate-100 tabular-nums text-sm">
                      {entry.score.toLocaleString()}
                    </td>

                    {/* Wave */}
                    <td className="py-3 px-4 text-center font-mono">
                      <span className="text-slate-300">Wave {entry.waveReached}</span>
                      {entry.waveReached >= 5 && (
                        <span className="text-[10px] text-emerald-400 ml-1">MAX</span>
                      )}
                    </td>

                    {/* Patches Deployed */}
                    <td className="py-3 px-4 text-center font-mono text-cyan-400 tabular-nums">
                      {entry.patchesDeployed}
                    </td>

                    {/* Language */}
                    <td className="py-3 px-4 font-mono text-xs text-slate-300">
                      {entry.primaryLanguage}
                    </td>

                    {/* Best Asymptotic Tier */}
                    <td className="py-3 px-4 font-mono font-semibold text-xs text-emerald-400">
                      {entry.bestComplexity}
                    </td>

                    {/* Timestamp */}
                    <td className="py-3 px-4 text-right text-slate-500 text-[11px]">
                      {entry.timestamp}
                    </td>
                  </tr>
                );
              })}

              {rankings.length === 0 && (
                <tr>
                  <td colSpan={8} className="py-8 text-center text-slate-500 font-mono">
                    No gladiators match the selected filters.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>

        {/* Footer */}
        <div className="px-6 py-3.5 border-t border-slate-800 bg-slate-950 flex items-center justify-between text-xs text-slate-400">
          <div className="flex items-center gap-2">
            <span>PERSISTENCE: Browser Local Storage</span>
            <span aria-hidden="true">·</span>
            <span>TOTAL GLADIATORS: {rankings.length}</span>
          </div>

          <button
            onClick={onClose}
            className="px-4 py-2 text-xs font-semibold text-white bg-slate-800 hover:bg-slate-700 rounded-lg transition-colors"
          >
            Close Board
          </button>
        </div>
      </div>
    </div>
  );
};
