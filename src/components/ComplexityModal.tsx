// =============================================================================
// Runtime Survivor: Sandboxed Algorithmic Gladiator Arena
// Authors: Mahdi Islam Chowdhury (241-115-150) and Syed Arfat Mahi (241-115-140)
// Metropolitan University, Department of Computer Science and Engineering
// File: src/components/ComplexityModal.tsx
// =============================================================================
import React from 'react';
import { X, TrendingUp, Zap, Clock, ShieldCheck } from 'lucide-react';

interface ComplexityModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export const ComplexityModal: React.FC<ComplexityModalProps> = ({ isOpen, onClose }) => {
  if (!isOpen) return null;

  const tiers = [
    {
      notation: 'O(1)',
      name: 'Constant Time',
      badge: 'Ideal',
      color: 'text-emerald-400',
      description: 'Execution time remains identical regardless of input size N. Hash map lookups and array index access.',
      example: 'Array index, hash set lookup'
    },
    {
      notation: 'O(log N)',
      name: 'Logarithmic Time',
      badge: 'Excellent',
      color: 'text-emerald-300',
      description: 'Halves the search space on each iteration. For 1,000,000 elements, takes only ~20 operations.',
      example: 'Binary Search, balanced search tree'
    },
    {
      notation: 'O(N)',
      name: 'Linear Time',
      badge: 'Strong',
      color: 'text-cyan-400',
      description: 'Inspects each element once. Execution scales in direct linear proportion with input size.',
      example: 'Sliding window, two pointers, single loop'
    },
    {
      notation: 'O(N log N)',
      name: 'Linearithmic Time',
      badge: 'Acceptable',
      color: 'text-amber-400',
      description: 'The mathematical lower bound for comparison sorting. Efficient for arrays up to millions of items.',
      example: 'Merge Sort, Quick Sort, Timsort'
    },
    {
      notation: 'O(N²)',
      name: 'Quadratic Time',
      badge: 'Critical Bottleneck',
      color: 'text-red-400',
      description: 'Nested loops over N elements. At N = 100,000, requires 10 billion comparisons, causing hard CPU freezes.',
      example: 'Bubble sort, nested pair scan'
    },
    {
      notation: 'O(2ᴺ) / O(3ᴺ)',
      name: 'Exponential Time',
      badge: 'Fatal Failure',
      color: 'text-red-500',
      description: 'Doubles or triples operations with each added unit. Unusable for N > 30 without Dynamic Programming.',
      example: 'Unmemoized tree recursion'
    }
  ];

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/80 backdrop-blur-md">
      <div className="relative w-full max-w-2xl rounded-xl border border-slate-800 bg-slate-900 shadow-2xl flex flex-col max-h-[85vh] overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-800 bg-slate-950/80">
          <div className="flex items-center gap-2.5">
            <TrendingUp className="w-5 h-5 text-emerald-400" />
            <h2 className="text-base font-semibold text-slate-100 font-display">
              Algorithmic Complexity &amp; Asymptotic Bounds
            </h2>
          </div>
          <button
            onClick={onClose}
            className="p-1 rounded-lg text-slate-400 hover:text-slate-100 hover:bg-slate-800 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Content */}
        <div className="p-6 overflow-y-auto flex flex-col gap-5 text-sm text-slate-300">
          <p className="leading-relaxed text-xs text-slate-400">
            In competitive sandboxed simulation environments and autonomous robotics, pipelines must respond within
            strict real-time deadlines (e.g. 16.6ms for 60 FPS). Algorithms with suboptimal asymptotic bounds
            lead to queue overflows, frame drops, and automaton collapse.
          </p>

          <div className="flex flex-col gap-2.5">
            {tiers.map((tier, idx) => (
              <div
                key={idx}
                className="p-3.5 rounded-lg bg-slate-950/70 border border-slate-800 flex flex-col gap-1.5"
              >
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <span className={`font-mono font-bold text-sm ${tier.color}`}>
                      {tier.notation}
                    </span>
                    <span aria-hidden="true" className="text-slate-600">·</span>
                    <span className="font-medium text-slate-200 text-xs">{tier.name}</span>
                  </div>
                  <span className="text-[11px] font-mono text-slate-400">
                    {tier.badge}
                  </span>
                </div>
                <p className="text-xs text-slate-400 leading-normal">
                  {tier.description}
                </p>
                <div className="text-[11px] text-slate-500 font-mono">
                  Common: {tier.example}
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Footer */}
        <div className="px-6 py-3 border-t border-slate-800 bg-slate-950 flex items-center justify-end">
          <button
            onClick={onClose}
            className="px-4 py-2 text-xs font-semibold text-white bg-slate-800 hover:bg-slate-700 rounded-lg transition-colors"
          >
            Close Guide
          </button>
        </div>
      </div>
    </div>
  );
};
