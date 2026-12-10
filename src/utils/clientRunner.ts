// =============================================================================
// Runtime Survivor: Sandboxed Algorithmic Gladiator Arena
// Authors: Mahdi Islam Chowdhury (241-115-150) and Syed Arfat Mahi (241-115-140)
// Metropolitan University, Department of Computer Science and Engineering
// File: src/utils/clientRunner.ts
// =============================================================================
// Client-side fallback runner for instant resilience
import { Challenge } from '../data/challenges.ts';

export interface ClientRunResult {
  status: 'Success' | 'Inefficient' | 'Compilation Error' | 'Runtime Error' | 'Wrong Answer' | 'Time Limit Exceeded (TLE)';
  error?: string;
  avg_time_ms: number;
  complexity_tier: string;
  passedCount: number;
  totalCount: number;
  testDetails: Array<{
    id: number;
    description: string;
    passed: boolean;
    durationMs: number;
    got?: string;
    expected?: string;
  }>;
}

export function runClientJsCode(
  challenge: Challenge,
  sourceCode: string,
  difficulty: 'easy' | 'normal' | 'nightmare' = 'normal'
): ClientRunResult {
  const timeoutMult = difficulty === 'nightmare' ? 1.25 : difficulty === 'easy' ? 4.0 : 2.5;
  const maxAllowedMs = challenge.targetMs * timeoutMult;
  const testDetails = [];
  let totalDuration = 0;

  for (let i = 0; i < challenge.testCases.length; i++) {
    const tc = challenge.testCases[i];
    let stdoutBuffer = '';

    const customConsole = {
      log: (...args: unknown[]) => {
        stdoutBuffer += args.map(a => String(a)).join(' ') + '\n';
      },
      error: (...args: unknown[]) => {
        stdoutBuffer += args.map(a => String(a)).join(' ') + '\n';
      }
    };

    const customFs = {
      readFileSync: () => tc.input
    };

    const customRequire = (mod: string) => {
      if (mod === 'fs') return customFs;
      return {};
    };

    const startTime = performance.now();
    try {
      // Create isolated wrapper function
      const wrapped = new Function('console', 'require', 'fs', 'process', sourceCode);
      const customProcess = {
        stdin: { read: () => tc.input },
        hrtime: { bigint: () => BigInt(Math.floor(performance.now() * 1000000)) }
      };

      wrapped(customConsole, customRequire, customFs, customProcess);
    } catch (err: unknown) {
      const errorMsg = err instanceof Error ? err.message : String(err);
      return {
        status: 'Runtime Error',
        error: errorMsg,
        avg_time_ms: 0,
        complexity_tier: 'N/A',
        passedCount: i,
        totalCount: challenge.testCases.length,
        testDetails
      };
    }

    const duration = performance.now() - startTime;
    totalDuration += duration;

    // Check for strict timeout breaches (especially in Nightmare mode)
    if (duration > maxAllowedMs) {
      return {
        status: 'Time Limit Exceeded (TLE)',
        error: difficulty === 'nightmare'
          ? `[NIGHTMARE CONSTRAINT FAILED] Test ${i + 1} took ${Math.round(duration)}ms, exceeding the strict ${Math.round(maxAllowedMs)}ms Nightmare limit!`
          : `Test case ${i + 1} timed out (> ${Math.round(maxAllowedMs)}ms). Probable infinite loop or unoptimized exponential loop.`,
        avg_time_ms: Math.round(duration * 100) / 100,
        complexity_tier: challenge.unacceptableComplexity,
        passedCount: i,
        totalCount: challenge.testCases.length,
        testDetails
      };
    }

    const got = stdoutBuffer.trim().replace(/\r\n/g, '\n');
    const expected = tc.expected.trim().replace(/\r\n/g, '\n');
    const passed = got === expected;

    testDetails.push({
      id: i + 1,
      description: tc.description || `Test Case ${i + 1}`,
      passed,
      durationMs: Math.round(duration * 100) / 100,
      got,
      expected
    });

    if (!passed) {
      return {
        status: 'Wrong Answer',
        error: `Failed Test Case ${i + 1}. Expected '${tc.expected}', got '${got}'`,
        avg_time_ms: Math.round(totalDuration / (i + 1) * 100) / 100,
        complexity_tier: 'Unverified',
        passedCount: i,
        totalCount: challenge.testCases.length,
        testDetails
      };
    }
  }

  const avg = Math.round((totalDuration / challenge.testCases.length) * 100) / 100;
  return {
    status: 'Success',
    avg_time_ms: avg,
    complexity_tier: challenge.targetComplexity,
    passedCount: challenge.testCases.length,
    totalCount: challenge.testCases.length,
    testDetails
  };
}
