// =============================================================================
// Runtime Survivor: Sandboxed Algorithmic Gladiator Arena
// Authors: Mahdi Islam Chowdhury (241-115-150) and Syed Arfat Mahi (241-115-140)
// Metropolitan University, Department of Computer Science and Engineering
// File: src/data/languages.ts
// =============================================================================
export const LANGUAGES = [
  { id: 'python', label: 'Python 3', runnable: true },
  { id: 'javascript', label: 'JavaScript', runnable: true },
  { id: 'cpp', label: 'C++', runnable: true },
  { id: 'java', label: 'Java', runnable: true },
  { id: 'csharp', label: 'C#', runnable: false },
  { id: 'c', label: 'C', runnable: true },
  { id: 'rust', label: 'Rust', runnable: true },
  { id: 'go', label: 'Go', runnable: true },
  { id: 'swift', label: 'Swift', runnable: false },
  { id: 'kotlin', label: 'Kotlin', runnable: false },
  { id: 'typescript', label: 'TypeScript', runnable: true },
  { id: 'php', label: 'PHP', runnable: true },
  { id: 'ruby', label: 'Ruby', runnable: false },
  { id: 'sql', label: 'SQL', runnable: false },
  { id: 'r', label: 'R', runnable: false },
  { id: 'matlab', label: 'MATLAB', runnable: false },
  { id: 'scala', label: 'Scala', runnable: false },
  { id: 'haskell', label: 'Haskell', runnable: false },
  { id: 'lua', label: 'Lua', runnable: true },
  { id: 'perl', label: 'Perl', runnable: false },
  { id: 'elixir', label: 'Elixir', runnable: false },
  { id: 'clojure', label: 'Clojure', runnable: false },
  { id: 'dart', label: 'Dart', runnable: false },
  { id: 'fsharp', label: 'F#', runnable: false },
  { id: 'julia', label: 'Julia', runnable: false },
  { id: 'assembly', label: 'Assembly (NASM x64)', runnable: true },
  { id: 'erlang', label: 'Erlang', runnable: false },
  { id: 'groovy', label: 'Groovy', runnable: false },
  { id: 'fortran', label: 'Fortran', runnable: true },
  { id: 'cobol', label: 'COBOL', runnable: false },
  { id: 'objectivec', label: 'Objective-C', runnable: false },
  { id: 'zig', label: 'Zig', runnable: false },
  { id: 'nim', label: 'Nim', runnable: false }
] as const;

export type LanguageId = (typeof LANGUAGES)[number]['id'];

export function isRunnableLanguage(languageId: string): boolean {
  return LANGUAGES.some((language) => language.id === languageId && language.runnable) ||
    ['py', 'js', 'c++'].includes(languageId);
}

export function isLanguageId(value: string): value is LanguageId {
  return LANGUAGES.some((language) => language.id === value);
}

export function getLanguageLabel(languageId: string): string {
  return LANGUAGES.find((language) => language.id === languageId)?.label ?? languageId;
}

export function getStarterTemplate(languageId: LanguageId): string {
  const language = LANGUAGES.find((item) => item.id === languageId);
  if (language?.runnable) return '';

  const commentMarkers: Partial<Record<LanguageId, string>> = {
    r: '#',
    matlab: '%',
    ruby: '#',
    sql: '--',
    haskell: '--',
    lua: '--',
    perl: '#',
    elixir: '#',
    clojure: ';',
    julia: '#',
    assembly: ';',
    erlang: '%',
    fortran: '!',
    cobol: '*>',
    nim: '#'
  };
  const comment = commentMarkers[languageId] ?? '//';
  const starterByLanguage: Partial<Record<LanguageId, string>> = {
    c: '#include <stdio.h>\n\nint main(void) {\n    // Read input, solve the challenge, and print the result.\n    return 0;\n}',
    java: 'import java.util.*;\n\npublic class Main {\n    public static void main(String[] args) {\n        // Read input, solve the challenge, and print the result.\n    }\n}',
    typescript: "import * as fs from 'node:fs';\n\nconst input = fs.readFileSync(0, 'utf8').trim();\n// Solve the challenge using input, then print the result.\nconsole.log(input);",
    fortran: 'program main\n  implicit none\n  ! Read input, solve the challenge, and print the result.\nend program main',
    assembly: '; NASM x64 entry point: implement the challenge and write output to stdout.\n; The runner links this object with the local GCC toolchain.'
  };
  const starter = starterByLanguage[languageId];
  if (starter) return starter;

  return [
    `${comment} ${getLanguageLabel(languageId)} solution for:`,
    `${comment} CHALLENGE_TITLE`,
    `${comment} Implement the challenge algorithm and read input from standard input.`,
    `${comment} This language is available in the editor; its execution runner is not configured yet.`
  ].join('\n');
}
