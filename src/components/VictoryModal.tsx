// =============================================================================
// Runtime Survivor: Sandboxed Algorithmic Gladiator Arena
// Authors: Mahdi Islam Chowdhury (241-115-150) and Syed Arfat Mahi (241-115-140)
// Metropolitan University, Department of Computer Science and Engineering
// File: src/components/VictoryModal.tsx
// =============================================================================
import React from 'react';
import { Trophy, RotateCcw, CheckCircle, Award } from 'lucide-react';

interface VictoryModalProps {
  isOpen: boolean;
  score: number;
  wavesCleared: number;
  patchesDeployed: number;
  onRestart: () => void;
  onClose: () => void;
  onOpenRankings?: () => void;
}

export const VictoryModal: React.FC<VictoryModalProps> = ({
  isOpen,
  score,
  wavesCleared,
  patchesDeployed,
  onRestart,
  onClose,
  onOpenRankings
}) => {
  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/85 backdrop-blur-md">
      <div className="relative w-full max-w-md rounded-2xl border border-emerald-500/30 bg-slate-900 shadow-2xl p-6 flex flex-col items-center text-center">
        {/* Holographic Insignia Badge */}
        <div className="w-16 h-16 rounded-2xl bg-emerald-950/80 border border-emerald-500/40 flex items-center justify-center mb-4 shadow-lg shadow-emerald-900/30">
          <Trophy className="w-8 h-8 text-emerald-400" />
        </div>

        <h2 className="text-xl font-bold text-slate-100 font-display">
          Gladiator Protocol Cleared!
        </h2>
        <p className="text-xs text-slate-400 mt-1 max-w-xs leading-relaxed">
          All algorithmic threat vectors were successfully neutralized under real-time asymptotic complexity bounds.
        </p>

        {/* Score & Metrics Cards */}
        <div className="w-full grid grid-cols-3 gap-2 my-5">
          <div className="p-3 rounded-lg bg-slate-950 border border-slate-800 flex flex-col">
            <span className="text-[11px] text-slate-400">Total Score</span>
            <span className="text-base font-bold text-emerald-400 font-mono tabular-nums mt-0.5">
              {score.toLocaleString()}
            </span>
          </div>
          <div className="p-3 rounded-lg bg-slate-950 border border-slate-800 flex flex-col">
            <span className="text-[11px] text-slate-400">Waves Cleared</span>
            <span className="text-base font-bold text-slate-100 font-mono tabular-nums mt-0.5">
              {wavesCleared} / 6
            </span>
          </div>
          <div className="p-3 rounded-lg bg-slate-950 border border-slate-800 flex flex-col">
            <span className="text-[11px] text-slate-400">Patches</span>
            <span className="text-base font-bold text-cyan-400 font-mono tabular-nums mt-0.5">
              {patchesDeployed}
            </span>
          </div>
        </div>

        {/* Action Buttons */}
        <div className="w-full flex flex-col gap-2">
          <div className="w-full flex items-center gap-3">
            <button
              onClick={onClose}
              className="flex-1 py-2.5 px-4 text-xs font-semibold text-slate-300 bg-slate-800 hover:bg-slate-700 rounded-lg transition-colors"
            >
              Review Code
            </button>
            <button
              onClick={onRestart}
              className="flex-1 py-2.5 px-4 text-xs font-semibold text-white bg-emerald-600 hover:bg-emerald-500 rounded-lg transition-colors flex items-center justify-center gap-1.5"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>Play Again</span>
            </button>
          </div>
          {onOpenRankings && (
            <button
              onClick={() => {
                onClose();
                onOpenRankings();
              }}
              className="w-full py-2 px-4 text-xs font-medium text-amber-400 bg-amber-950/40 border border-amber-900/60 hover:bg-amber-900/50 rounded-lg transition-colors flex items-center justify-center gap-1.5"
            >
              <Trophy className="w-3.5 h-3.5" />
              <span>Submit &amp; View Global Rankings</span>
            </button>
          )}
        </div>
      </div>
    </div>
  );
};
