// =============================================================================
// Runtime Survivor: Sandboxed Algorithmic Gladiator Arena
// Authors: Mahdi Islam Chowdhury (241-115-150) and Syed Arfat Mahi (241-115-140)
// Metropolitan University, Department of Computer Science and Engineering
// File: src/components/CodeEditorPanel.tsx
// =============================================================================
import React, { useState, useEffect } from 'react';
import { Play, RotateCcw, Sparkles, CheckCircle2, XCircle, AlertTriangle, Cpu, Gauge, Terminal as TerminalIcon, Copy, Check } from 'lucide-react';
import { Challenge } from '../data/challenges.ts';
import { getLanguageLabel, getStarterTemplate, isLanguageId, LANGUAGES, LanguageId } from '../data/languages.ts';

interface CodeEditorPanelProps {
  challenge: Challenge;
  selectedLanguage: LanguageId;
  onLanguageChange: (lang: LanguageId) => void;
  onDeployPatch: (sourceCode: string, lang: string) => Promise<void>;
  onRunTestOnly: (sourceCode: string, lang: string) => Promise<void>;
  onRunBenchmark: (sourceCode: string, lang: string) => Promise<void>;
  isCompiling: boolean;
  isDeployBlocked: boolean;
  terminalLogs: string;
  lastResult: {
    status?: string;
    avg_time_ms?: number;
    complexity_tier?: string;
    error?: string;
    passedCount?: number;
    totalCount?: number;
    testDetails?: Array<{
      id: number;
      description: string;
      passed: boolean;
      durationMs: number;
      got?: string;
      expected?: string;
    }>;
  } | null;
  benchmarkData?: Array<{ size: string; count: number; durationMs: number }> | null;
  difficulty: 'easy' | 'normal' | 'nightmare';
}

export const CodeEditorPanel: React.FC<CodeEditorPanelProps> = ({
  challenge,
  selectedLanguage,
  onLanguageChange,
  onDeployPatch,
  onRunTestOnly,
  onRunBenchmark,
  isCompiling,
  isDeployBlocked,
  terminalLogs,
  lastResult,
  benchmarkData,
  difficulty
}) => {
  const getTemplate = () => {
    if (selectedLanguage === 'python' || selectedLanguage === 'javascript' || selectedLanguage === 'cpp') {
      return challenge.templates[selectedLanguage] || '';
    }
    return getStarterTemplate(selectedLanguage).replace('CHALLENGE_TITLE', challenge.title);
  };

  const [code, setCode] = useState<string>(getTemplate);
  const [activeTab, setActiveTab] = useState<'editor' | 'benchmark' | 'tests'>('editor');
  const [selectedTestCaseId, setSelectedTestCaseId] = useState<number>(1);
  const [copyFeedback, setCopyFeedback] = useState<{
    target: 'code' | 'terminal' | 'actual-output';
    message: string;
    isError: boolean;
  } | null>(null);

  // Update editor text when challenge or language changes
  useEffect(() => {
    setCode(getTemplate());
  }, [challenge, selectedLanguage]);

  // Handle Tab key in textarea
  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Tab') {
      e.preventDefault();
      const textarea = e.currentTarget;
      const start = textarea.selectionStart;
      const end = textarea.selectionEnd;
      const val = textarea.value;
      const indent = '    ';
      const newVal = val.substring(0, start) + indent + val.substring(end);
      setCode(newVal);
      setTimeout(() => {
        textarea.selectionStart = textarea.selectionEnd = start + indent.length;
      }, 0);
    }
  };

  const handleResetToTemplate = () => {
    setCode(getTemplate());
  };

  const handleLoadOptimized = () => {
    if (selectedLanguage === 'python' && challenge.referenceSolutions.python) {
      setCode(challenge.referenceSolutions.python);
    } else if (selectedLanguage === 'javascript' && challenge.referenceSolutions.javascript) {
      setCode(challenge.referenceSolutions.javascript);
    } else {
      setCode(getTemplate());
    }
  };

  const handleCopy = async (target: 'code' | 'terminal' | 'actual-output', text: string) => {
    try {
      if (!navigator.clipboard?.writeText) {
        throw new Error('Clipboard access is unavailable in this browser context.');
      }
      await navigator.clipboard.writeText(text);
      setCopyFeedback({ target, message: 'Copied', isError: false });
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Clipboard copy failed.';
      setCopyFeedback({ target, message: `Copy failed: ${message}`, isError: true });
    }
  };

  const copyButtonText = (target: 'code' | 'terminal' | 'actual-output', defaultText: string) =>
    copyFeedback?.target === target ? copyFeedback.message : defaultText;

  return (
    <div className="flex flex-col h-full rounded-xl border border-slate-800 bg-slate-900/90 backdrop-blur-sm overflow-hidden">
      {/* Challenge Header */}
      <div className="px-5 py-4 border-b border-slate-800 bg-slate-900 flex flex-col gap-2">
        <div className="flex items-center justify-between gap-4">
          <div className="flex flex-col">
            <h2 className="text-base font-semibold text-slate-100 font-display tracking-tight">
              {challenge.title}
            </h2>
            <div className="flex items-center gap-2 text-xs text-slate-400 mt-0.5">
              <span>{challenge.subtitle}</span>
              <span aria-hidden="true">·</span>
              <span className="text-emerald-400 font-mono">Target: {challenge.targetComplexity}</span>
              <span aria-hidden="true">·</span>
              <span className={`font-mono ${difficulty === 'nightmare' ? 'text-red-400 font-semibold' : difficulty === 'easy' ? 'text-cyan-400' : 'text-slate-300'}`}>
                Deadline: &lt; {Math.round(challenge.targetMs * (difficulty === 'nightmare' ? 1.25 : difficulty === 'easy' ? 4.0 : 2.5))}ms ({difficulty.toUpperCase()})
              </span>
            </div>
          </div>

          {/* Language Selector Controls */}
          <div className="flex flex-col gap-1">
            <label htmlFor="language-picker" className="text-[10px] font-mono uppercase tracking-wider text-slate-500">
              Language
            </label>
            <select
              id="language-picker"
              value={selectedLanguage}
              onChange={(event) => {
                if (isLanguageId(event.target.value)) onLanguageChange(event.target.value);
              }}
              className="min-w-40 rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-xs font-mono text-slate-100 outline-none transition-colors focus:border-emerald-500"
            >
              <optgroup label="Runnable in this sandbox">
                {LANGUAGES.filter((language) => language.runnable).map((language) => (
                  <option key={language.id} value={language.id}>{language.label}</option>
                ))}
              </optgroup>
              <optgroup label="Editor only — runner not configured">
                {LANGUAGES.filter((language) => !language.runnable).map((language) => (
                  <option key={language.id} value={language.id}>{language.label}</option>
                ))}
              </optgroup>
            </select>
          </div>
        </div>

        <p className="text-xs text-slate-300 leading-relaxed">
          {challenge.description}
        </p>

        {/* Bottleneck Callout */}
        <div className="p-2.5 rounded-lg bg-amber-950/30 border border-amber-900/50 text-xs text-amber-300 flex items-start gap-2">
          <AlertTriangle className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
          <div>
            <span className="font-medium text-amber-200">System Bottleneck: </span>
            {challenge.bottleneckReason}
          </div>
        </div>
        {!LANGUAGES.find((language) => language.id === selectedLanguage)?.runnable && (
          <div className="rounded-lg border border-cyan-900/60 bg-cyan-950/30 px-3 py-2 text-xs text-cyan-200">
            {getLanguageLabel(selectedLanguage)} is available in the editor, but sandbox execution is not configured for this language yet. Choose Python 3, JavaScript, or C++ to run tests.
          </div>
        )}
      </div>

      {/* Editor & Diagnostic Mode Tabs */}
      <div className="flex items-center justify-between px-4 py-2 border-b border-slate-800 bg-slate-950/60 text-xs">
        <div className="flex items-center gap-1">
          <button
            onClick={() => setActiveTab('editor')}
            className={`px-3 py-1 font-mono rounded transition-colors ${
              activeTab === 'editor'
                ? 'bg-slate-800 text-slate-100 font-semibold'
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            Editor
          </button>
          <button
            onClick={() => setActiveTab('tests')}
            className={`px-3 py-1 font-mono rounded transition-colors ${
              activeTab === 'tests'
                ? 'bg-slate-800 text-slate-100 font-semibold'
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            Test Harness ({challenge.testCases.length})
          </button>
          <button
            onClick={() => setActiveTab('benchmark')}
            className={`px-3 py-1 font-mono rounded transition-colors ${
              activeTab === 'benchmark'
                ? 'bg-slate-800 text-slate-100 font-semibold'
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            Big-O Profiler
          </button>
        </div>

        <div className="flex items-center gap-2">
          <button
            onClick={handleResetToTemplate}
            title="Reset code to original challenge skeleton"
            className="px-2 py-1 text-slate-400 hover:text-slate-200 transition-colors flex items-center gap-1 text-xs"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>Reset</span>
          </button>
          <button
            onClick={() => void handleCopy('code', code)}
            title="Copy editor code"
            className={`px-2 py-1 transition-colors flex items-center gap-1 text-xs ${
              copyFeedback?.target === 'code' && copyFeedback.isError
                ? 'text-red-400 hover:text-red-300'
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            {copyFeedback?.target === 'code' && !copyFeedback.isError
              ? <Check className="w-3.5 h-3.5" />
              : <Copy className="w-3.5 h-3.5" />}
            <span>{copyButtonText('code', 'Copy Code')}</span>
          </button>
          <button
            onClick={handleLoadOptimized}
            title="Load reference optimized algorithm"
            className="px-2 py-1 text-emerald-400 hover:text-emerald-300 transition-colors flex items-center gap-1 text-xs"
          >
            <Sparkles className="w-3.5 h-3.5" />
            <span>Quick Patch</span>
          </button>
        </div>
      </div>

      {/* Tab Content 1: Code Editor View */}
      {activeTab === 'editor' && (
        <div className="relative flex-1 min-h-[220px] flex flex-col bg-slate-950">
          <textarea
            value={code}
            onChange={(e) => setCode(e.target.value)}
            onKeyDown={handleKeyDown}
            spellCheck={false}
            className="w-full flex-1 p-4 font-mono text-xs text-slate-100 bg-transparent resize-none focus:outline-none selection:bg-emerald-500/20 leading-relaxed"
            placeholder="Write your optimized algorithm solution here..."
          />
        </div>
      )}

      {/* Tab Content 2: Test Harness Inspector */}
      {activeTab === 'tests' && (
        <div className="p-4 flex-1 overflow-y-auto flex flex-col gap-3 bg-slate-950 text-xs font-mono">
          <div className="flex items-center gap-2">
            {challenge.testCases.map((tc, idx) => (
              <button
                key={idx}
                onClick={() => setSelectedTestCaseId(idx + 1)}
                className={`px-2.5 py-1.5 rounded border transition-colors ${
                  selectedTestCaseId === idx + 1
                    ? 'border-emerald-500 bg-emerald-950/40 text-emerald-300'
                    : 'border-slate-800 bg-slate-900 text-slate-400 hover:border-slate-700'
                }`}
              >
                Case #{idx + 1}
              </button>
            ))}
          </div>

          {(() => {
            const currentTc = challenge.testCases[selectedTestCaseId - 1] || challenge.testCases[0];
            const testDetail = lastResult?.testDetails?.find((td) => td.id === selectedTestCaseId);
            return (
              <div className="flex flex-col gap-3 p-3 rounded-lg bg-slate-900 border border-slate-800">
                <div className="flex items-center justify-between text-slate-300">
                  <span className="font-semibold text-slate-100">{currentTc.description}</span>
                  {testDetail && (
                    <span className={testDetail.passed ? 'text-emerald-400' : 'text-red-400'}>
                      {testDetail.passed ? 'PASSED' : 'FAILED'} ({testDetail.durationMs}ms)
                    </span>
                  )}
                </div>

                <div>
                  <div className="text-slate-400 mb-1">Standard Input (stdin):</div>
                  <pre className="p-2 rounded bg-slate-950 border border-slate-800 text-slate-200 overflow-x-auto whitespace-pre">
                    {currentTc.input}
                  </pre>
                </div>

                <div>
                  <div className="text-slate-400 mb-1">Expected Output (stdout):</div>
                  <pre className="p-2 rounded bg-slate-950 border border-slate-800 text-emerald-300 overflow-x-auto whitespace-pre">
                    {currentTc.expected}
                  </pre>
                </div>

                {testDetail && (
                  <div>
                    <div className="mb-1 flex items-center justify-between gap-2">
                      <span className={testDetail.passed ? 'text-emerald-400' : 'text-red-400'}>
                        Actual Output (stdout):
                      </span>
                      <button
                        type="button"
                        onClick={() => void handleCopy('actual-output', testDetail.got || '(No output)')}
                        className={`flex items-center gap-1 transition-colors ${
                          copyFeedback?.target === 'actual-output' && copyFeedback.isError
                            ? 'text-red-400 hover:text-red-300'
                            : 'text-slate-400 hover:text-slate-200'
                        }`}
                        title="Copy actual output"
                      >
                        {copyFeedback?.target === 'actual-output' && !copyFeedback.isError
                          ? <Check className="w-3 h-3" />
                          : <Copy className="w-3 h-3" />}
                        <span>{copyButtonText('actual-output', 'Copy Output')}</span>
                      </button>
                    </div>
                    <pre className={`p-2 rounded border overflow-x-auto whitespace-pre ${
                      testDetail.passed
                        ? 'bg-emerald-950/30 border-emerald-900 text-emerald-200'
                        : 'bg-red-950/40 border-red-900 text-red-200'
                    }`}>
                      {testDetail.got || '(No output)'}
                    </pre>
                  </div>
                )}
              </div>
            );
          })()}
        </div>
      )}

      {/* Tab Content 3: Big-O Profiler */}
      {activeTab === 'benchmark' && (
        <div className="p-4 flex-1 overflow-y-auto flex flex-col gap-3 bg-slate-950 text-xs font-mono">
          <div className="flex items-center justify-between">
            <span className="text-slate-300">Empirical Asymptotic Complexity Analysis</span>
            <button
              onClick={() => onRunBenchmark(code, selectedLanguage)}
              disabled={isCompiling}
              className="px-3 py-1 bg-cyan-900/60 border border-cyan-700 text-cyan-200 rounded hover:bg-cyan-800 transition-colors flex items-center gap-1.5"
            >
              <Gauge className="w-3.5 h-3.5" />
              <span>Run Scale Benchmark</span>
            </button>
          </div>

          <p className="text-slate-400 leading-relaxed font-sans text-xs">
            Measures latency growth rate as input size N scales from 50 to 5,000 items. An algorithm operating at{' '}
            <span className="text-emerald-400 font-mono font-medium">{challenge.targetComplexity}</span> scales sub-linearly,
            whereas an unoptimized algorithm takes quadratic time and stalls the game arena.
          </p>

          {benchmarkData ? (
            <div className="flex flex-col gap-2 mt-2">
              <div className="grid grid-cols-3 gap-2">
                {benchmarkData.map((b, idx) => (
                  <div key={idx} className="p-3 rounded-lg bg-slate-900 border border-slate-800 flex flex-col">
                    <span className="text-slate-400 text-xs">{b.size} (N = {b.count.toLocaleString()})</span>
                    <span className="text-base font-bold text-slate-100 mt-1 tabular-nums">
                      {b.durationMs >= 0 ? `${b.durationMs} ms` : 'TLE / Error'}
                    </span>
                    <span className="text-[10px] text-slate-500 mt-0.5">
                      {b.durationMs < 10 ? 'Optimal Range' : b.durationMs < 50 ? 'Acceptable' : 'High Bottleneck'}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          ) : (
            <div className="p-6 rounded-lg bg-slate-900/40 border border-slate-800 text-center text-slate-500 font-sans">
              Click &quot;Run Scale Benchmark&quot; to test your current solution against small, medium, and stress workloads.
            </div>
          )}
        </div>
      )}

      {/* Execution Actions Toolbar */}
      <div className="p-3 border-t border-slate-800 bg-slate-900 flex items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <button
            onClick={() => {
              setActiveTab('tests');
              onRunTestOnly(code, selectedLanguage);
            }}
            disabled={isCompiling}
            className="px-3 py-2 text-xs font-medium text-slate-300 bg-slate-800 hover:bg-slate-700 disabled:opacity-50 rounded-lg transition-colors flex items-center gap-1.5 whitespace-nowrap shrink-0 border border-slate-700"
          >
            <Cpu className="w-3.5 h-3.5 text-cyan-400" />
            <span>Test Sandbox</span>
          </button>
        </div>

        <button
          onClick={() => onDeployPatch(code, selectedLanguage)}
          disabled={isCompiling || isDeployBlocked}
          title={isDeployBlocked ? 'Resume the manually paused arena before deploying.' : undefined}
          className="px-4 py-2 text-xs font-semibold text-white bg-emerald-600 hover:bg-emerald-500 active:scale-[0.98] disabled:opacity-50 rounded-lg transition-all flex items-center gap-2 whitespace-nowrap shrink-0 shadow-lg shadow-emerald-950/50"
        >
          {isCompiling ? (
            <>
              <div className="w-3.5 h-3.5 border-2 border-white/30 border-t-white rounded-full animate-spin" />
              <span>Compiling Sandbox...</span>
            </>
          ) : (
            <>
              <Play className="w-3.5 h-3.5 fill-white" />
              <span>{isDeployBlocked ? 'Resume Arena to Deploy' : 'Compile & Deploy Patch'}</span>
            </>
          )}
        </button>
      </div>

      {/* Real-time Diagnostic Terminal */}
      <div className="border-t border-slate-800 bg-slate-950 p-3 font-mono text-xs flex flex-col gap-2 max-h-[160px] overflow-y-auto">
        <div className="flex items-center justify-between text-slate-400 text-[11px] pb-1 border-b border-slate-800/80">
          <div className="flex items-center gap-1.5">
            <TerminalIcon className="w-3 h-3 text-slate-400" />
            <span>TERMINAL OUTPUT</span>
          </div>

          <div className="flex items-center gap-3">
            {lastResult && (
              <div className="flex items-center gap-2">
                <span className="text-slate-400">
                  Tests: <span className="text-slate-200 tabular-nums">{lastResult.passedCount} / {lastResult.totalCount}</span>
                </span>
                <span aria-hidden="true">·</span>
                <span className="text-slate-400">
                  Avg: <span className="text-emerald-400 tabular-nums">{lastResult.avg_time_ms}ms</span>
                </span>
                <span aria-hidden="true">·</span>
                <span className="text-cyan-400">{lastResult.complexity_tier}</span>
              </div>
            )}
            <button
              type="button"
              onClick={() => void handleCopy('terminal', terminalLogs || '> Ready to receive patch submission...')}
              className={`flex items-center gap-1 transition-colors ${
                copyFeedback?.target === 'terminal' && copyFeedback.isError
                  ? 'text-red-400 hover:text-red-300'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
              title="Copy terminal output"
            >
              {copyFeedback?.target === 'terminal' && !copyFeedback.isError
                ? <Check className="w-3 h-3" />
                : <Copy className="w-3 h-3" />}
              <span>{copyButtonText('terminal', 'Copy Output')}</span>
            </button>
          </div>
        </div>

        <pre className="text-slate-300 whitespace-pre-wrap leading-relaxed text-[11px] font-mono">
          {terminalLogs || '> Ready to receive patch submission...'}
        </pre>
      </div>
    </div>
  );
};
