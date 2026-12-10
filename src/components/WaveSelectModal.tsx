// =============================================================================
// Runtime Survivor: Sandboxed Algorithmic Gladiator Arena
// Authors: Mahdi Islam Chowdhury (241-115-150) and Syed Arfat Mahi (241-115-140)
// Metropolitan University, Department of Computer Science and Engineering
// File: src/components/WaveSelectModal.tsx
// =============================================================================
import React from 'react';
import { X, Layers, ChevronRight, Zap } from 'lucide-react';
import { CHALLENGES, Challenge } from '../data/challenges.ts';

interface WaveSelectModalProps {
  isOpen: boolean;
  onClose: () => void;
  currentWave: number;
  onSelectChallenge: (challenge: Challenge) => void;
}

export const WaveSelectModal: React.FC<WaveSelectModalProps> = ({
  isOpen,
  onClose,
  currentWave,
  onSelectChallenge
}) => {
  if (!isOpen) return null;

  const challengeList = Object.values(CHALLENGES);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/80 backdrop-blur-md">
      <div className="relative w-full max-w-2xl rounded-xl border border-slate-800 bg-slate-900 shadow-2xl flex flex-col max-h-[85vh] overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-800 bg-slate-950">
          <div className="flex items-center gap-2.5">
            <Layers className="w-5 h-5 text-cyan-400" />
            <h2 className="text-base font-semibold text-slate-100 font-display">
              Arena Wave Catalog &amp; Challenge Select
            </h2>
          </div>
          <button
            onClick={onClose}
            className="p-1 rounded-lg text-slate-400 hover:text-slate-100 hover:bg-slate-800 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Waves List */}
        <div className="p-6 overflow-y-auto flex flex-col gap-3">
          {challengeList.map((ch) => {
            const isCurrent = ch.wave === currentWave;
            return (
              <div
                key={ch.id}
                onClick={() => {
                  onSelectChallenge(ch);
                  onClose();
                }}
                className={`p-4 rounded-xl border transition-all cursor-pointer flex items-center justify-between gap-4 ${
                  isCurrent
                    ? 'border-emerald-500/80 bg-emerald-950/20 shadow-md'
                    : 'border-slate-800 bg-slate-950/70 hover:border-slate-700 hover:bg-slate-950'
                }`}
              >
                <div className="flex flex-col gap-1">
                  <div className="flex items-center gap-2">
                    <span className="font-mono text-xs font-bold text-emerald-400">
                      WAVE {ch.wave}
                    </span>
                    <span aria-hidden="true" className="text-slate-600">·</span>
                    <span className="text-sm font-semibold text-slate-100">
                      {ch.title}
                    </span>
                  </div>
                  <div className="text-xs text-slate-400 leading-normal line-clamp-2">
                    {ch.description}
                  </div>
                  <div className="flex items-center gap-2 mt-1 text-[11px] font-mono text-slate-500">
                    <span className="text-cyan-400">Target: {ch.targetComplexity}</span>
                    <span aria-hidden="true">·</span>
                    <span>Limit: {ch.targetMs}ms</span>
                    <span aria-hidden="true">·</span>
                    <span>Test Cases: {ch.testCases.length}</span>
                  </div>
                </div>

                <div className="shrink-0 flex items-center gap-2">
                  {isCurrent && (
                    <span className="text-xs font-mono text-emerald-400 font-medium">
                      ACTIVE
                    </span>
                  )}
                  <ChevronRight className="w-5 h-5 text-slate-500" />
                </div>
              </div>
            );
          })}
        </div>

        {/* Footer */}
        <div className="px-6 py-3 border-t border-slate-800 bg-slate-950 flex items-center justify-end">
          <button
            onClick={onClose}
            className="px-4 py-2 text-xs font-semibold text-white bg-slate-800 hover:bg-slate-700 rounded-lg transition-colors"
          >
            Cancel
          </button>
        </div>
      </div>
    </div>
  );
};
